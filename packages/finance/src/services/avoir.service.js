import {
  prisma,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
  assertYearWritable,
  nextDocumentNumber,
  round2,
} from '@boti/core';
import { INSCRIPTION_PARTY_SELECT, party, inscriptionSearchFilter } from './party.js';
import { SETTLEABLE, ECHEANCE_STATUS } from './echeancier.service.js';
import { FACTURE_STATUS } from '../schemas/billing.schema.js';

/**
 * Avoirs — effacer une créance sans encaisser.
 *
 * Un avoir n'est PAS un paiement. Il vit dans `creditAmount`, en regard de
 * `paidAmount` qui reste de l'argent réellement reçu — c'est ce que le reçu
 * imprime, et ce que les rapports comptent comme recette. Le solde d'un
 * document est `total − payé − crédit`.
 *
 * Le trop-perçu n'est pas un motif : collect() et addPayment refusent tout
 * montant supérieur au reste dû, il ne peut donc pas se produire. Restent
 * l'annulation, l'exonération d'un mois, l'erreur de facturation et la remise
 * accordée après une facture déjà réglée.
 *
 * L'imputation reprend la discipline de collect() : les cibles sont calculées
 * HORS transaction puis revérifiées DEDANS, sinon deux clercs voyant le même
 * reste dû feraient chacun passer le document en négatif.
 */

const AVOIR_STATUS = { ISSUED: 'issued', PARTIAL: 'partial', CONSUMED: 'consumed', CANCELLED: 'cancelled' };

export const AVOIR_MOTIFS = [
  { code: 'annulation', label: 'Annulation (service ou scolarité)' },
  { code: 'absence', label: 'Mois exonéré (absence, fermeture)' },
  { code: 'erreur', label: 'Erreur de facturation' },
  { code: 'geste', label: 'Geste commercial' },
  { code: 'remise_retroactive', label: 'Remise accordée après facturation' },
];
export const AVOIR_MOTIF_CODES = AVOIR_MOTIFS.map((m) => m.code);

const AVOIR_INCLUDE = {
  allocations: {
    include: {
      facture: { select: { id: true, number: true } },
      echeance: { select: { id: true, label: true, kind: true, period: true } },
    },
  },
  inscription: {
    select: { ...INSCRIPTION_PARTY_SELECT, level: { select: { labelFr: true } } },
  },
};

const shape = (a) => ({
  ...a,
  amount: Number(a.amount),
  usedAmount: Number(a.usedAmount),
  remaining: round2(Number(a.amount) - Number(a.usedAmount)),
  ...party(a.inscription),
  level: a.inscription?.level?.labelFr ?? null,
  allocations: (a.allocations ?? []).map((al) => ({
    id: al.id,
    kind: al.kind,
    amount: Number(al.amount),
    target: al.kind === 'facture' ? al.facture?.number : al.echeance?.label,
    factureId: al.factureId,
    echeanceId: al.echeanceId,
  })),
  inscription: undefined,
});

export const avoirService = {
  async list(scope, { q, inscriptionId, status, from, to } = {}) {
    const issuedAt = {};
    if (from) issuedAt.gte = from;
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      issuedAt.lte = end;
    }
    const inscriptionFilter = inscriptionSearchFilter(q);
    const rows = await prisma.avoir.findMany({
      where: {
        schoolId: scope,
        ...(status ? { status } : {}),
        ...(inscriptionId ? { inscriptionId } : {}),
        ...(Object.keys(issuedAt).length ? { issuedAt } : {}),
        ...(q && !inscriptionId
          ? {
              OR: [
                { number: { contains: q, mode: 'insensitive' } },
                ...(inscriptionFilter ? [{ inscription: inscriptionFilter }] : []),
              ],
            }
          : {}),
      },
      orderBy: { issuedAt: 'desc' },
      include: AVOIR_INCLUDE,
    });
    const shaped = rows.map(shape);
    return {
      avoirs: shaped,
      count: shaped.length,
      total: round2(shaped.reduce((s, a) => s + a.amount, 0)),
      // Ce qui a réellement effacé une créance, par opposition au crédit émis
      // mais pas encore imputé.
      used: round2(shaped.reduce((s, a) => s + a.usedAmount, 0)),
    };
  },

  async getById(scope, id) {
    const a = await prisma.avoir.findUnique({ where: { id }, include: AVOIR_INCLUDE });
    if (!a) throw new NotFoundError('Avoir introuvable');
    if (a.schoolId !== scope) throw new ForbiddenError('Avoir appartient à un autre établissement');
    return shape(a);
  },

  /**
   * Ce qu'un avoir peut effacer sur ce dossier, du plus ancien au plus récent —
   * l'ordre dans lequel il s'impute, le même que celui d'un encaissement.
   */
  async targets(scope, inscriptionId) {
    const [facture, echeances] = await Promise.all([
      prisma.facture.findUnique({
        where: { inscriptionId },
        select: { id: true, number: true, totalAmount: true, paidAmount: true, creditAmount: true, schoolId: true },
      }),
      prisma.echeance.findMany({
        where: { inscriptionId, status: { in: [...SETTLEABLE] } },
        orderBy: [{ period: 'asc' }, { kind: 'asc' }],
        select: {
          id: true, label: true, kind: true, period: true,
          amount: true, paidAmount: true, creditAmount: true,
        },
      }),
    ]);
    if (facture && facture.schoolId !== scope) {
      throw new ForbiddenError('Dossier appartient à un autre établissement');
    }

    const out = [];
    if (facture) {
      const rest = round2(
        Number(facture.totalAmount) - Number(facture.paidAmount) - Number(facture.creditAmount)
      );
      if (rest > 0.01) {
        out.push({ kind: 'facture', id: facture.id, label: `Frais & services — ${facture.number}`, rest });
      }
    }
    for (const e of echeances) {
      const rest = round2(Number(e.amount) - Number(e.paidAmount) - Number(e.creditAmount));
      if (rest > 0.01) {
        out.push({
          kind: 'echeance',
          id: e.id,
          label: e.kind === 'services' ? `${e.label} — services` : e.label,
          period: e.period,
          rest,
        });
      }
    }
    return out;
  },

  /**
   * Émettre un avoir, et l'imputer.
   *
   * `targetIds` limite l'imputation à des documents précis — « exonérer mars »
   * est exactement ça. Sans eux, le crédit remplit du plus ancien au plus
   * récent, comme un versement.
   */
  async create(scope, inscriptionId, data, actor = {}) {
    const ins = await prisma.inscription.findUnique({
      where: { id: inscriptionId },
      select: { id: true, schoolId: true, academicYearId: true },
    });
    if (!ins) throw new NotFoundError('Dossier introuvable');
    if (ins.schoolId !== scope) throw new ForbiddenError('Dossier appartient à un autre établissement');
    await assertYearWritable(ins.academicYearId, scope);

    const amount = round2(data.amount);
    if (!(amount > 0)) throw new BadRequestError('Montant invalide');

    const all = await this.targets(scope, inscriptionId);
    const targets = data.targetIds?.length
      ? all.filter((t) => data.targetIds.includes(t.id))
      : all;
    if (!targets.length) {
      throw new ConflictError("Rien à créditer sur ce dossier — tout est déjà soldé.");
    }

    const ceiling = round2(targets.reduce((s, t) => s + t.rest, 0));
    if (amount > ceiling + 0.001) {
      throw new BadRequestError(
        `Le crédit dépasse ce qui reste dû sur la sélection (${ceiling} DH)`
      );
    }

    // Ce que le crédit va effacer, calculé hors transaction puis revérifié
    // dedans — même discipline que collect().
    const planned = [];
    let left = amount;
    for (const t of targets) {
      if (left <= 0.001) break;
      const put = round2(Math.min(t.rest, left));
      left = round2(left - put);
      planned.push({ ...t, put });
    }

    return prisma.$transaction(async (tx) => {
      const number = await nextDocumentNumber(tx, scope, 'AVOIR');
      const avoir = await tx.avoir.create({
        data: {
          schoolId: scope,
          inscriptionId,
          number,
          motif: data.motif ?? 'annulation',
          note: data.note ?? null,
          amount,
          usedAmount: 0,
          status: AVOIR_STATUS.ISSUED,
          issuedAt: data.issuedAt ?? new Date(),
          createdByUserId: actor.userId ?? null,
          createdByLabel: actor.label ?? null,
        },
      });

      const used = await applyPlanned(tx, avoir.id, planned);

      await tx.avoir.update({
        where: { id: avoir.id },
        data: {
          usedAmount: used,
          status: used >= amount - 0.001 ? AVOIR_STATUS.CONSUMED : AVOIR_STATUS.PARTIAL,
        },
      });

      return tx.avoir.findUnique({ where: { id: avoir.id }, include: AVOIR_INCLUDE }).then(shape);
    });
  },

  /**
   * Annuler un avoir : le crédit est repris sur chaque document, les statuts
   * recalculés. L'avoir reste, marqué `cancelled` — une créance effacée puis
   * rétablie est une trace qu'on ne supprime pas.
   */
  async cancel(scope, id) {
    const avoir = await prisma.avoir.findUnique({
      where: { id },
      include: { allocations: true, inscription: { select: { academicYearId: true } } },
    });
    if (!avoir) throw new NotFoundError('Avoir introuvable');
    if (avoir.schoolId !== scope) throw new ForbiddenError('Avoir appartient à un autre établissement');
    if (avoir.status === AVOIR_STATUS.CANCELLED) {
      throw new ConflictError('Cet avoir est déjà annulé');
    }
    await assertYearWritable(avoir.inscription?.academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      for (const al of avoir.allocations) {
        if (al.kind === 'facture') {
          const f = await tx.facture.findUnique({
            where: { id: al.factureId },
            select: { totalAmount: true, paidAmount: true, creditAmount: true, status: true },
          });
          if (!f) continue;
          const credit = round2(Math.max(0, Number(f.creditAmount) - Number(al.amount)));
          const covered = round2(Number(f.paidAmount) + credit);
          await tx.facture.update({
            where: { id: al.factureId },
            data: {
              creditAmount: credit,
              // 'signed' reste terminal : reprendre un crédit ne dé-signe pas
              // une facture dont l'élève existe déjà.
              status:
                f.status === FACTURE_STATUS.SIGNED
                  ? FACTURE_STATUS.SIGNED
                  : covered >= round2(Number(f.totalAmount))
                    ? FACTURE_STATUS.PAID
                    : covered > 0
                      ? FACTURE_STATUS.PARTIAL
                      : FACTURE_STATUS.UNPAID,
            },
          });
        } else {
          const e = await tx.echeance.findUnique({
            where: { id: al.echeanceId },
            select: { amount: true, paidAmount: true, creditAmount: true },
          });
          if (!e) continue;
          const credit = round2(Math.max(0, Number(e.creditAmount) - Number(al.amount)));
          const covered = round2(Number(e.paidAmount) + credit);
          await tx.echeance.update({
            where: { id: al.echeanceId },
            data: {
              creditAmount: credit,
              status:
                covered >= Number(e.amount) - 0.001
                  ? ECHEANCE_STATUS.PAID
                  : covered > 0
                    ? ECHEANCE_STATUS.PARTIAL
                    : ECHEANCE_STATUS.PENDING,
            },
          });
        }
      }
      await tx.avoirAllocation.deleteMany({ where: { avoirId: id } });
      return tx.avoir
        .update({
          where: { id },
          data: { usedAmount: 0, status: AVOIR_STATUS.CANCELLED },
          include: AVOIR_INCLUDE,
        })
        .then(shape);
    });
  },
};

/**
 * Poser le crédit sur les documents, en revérifiant DANS la transaction que
 * chacun doit encore ce qu'on s'apprête à effacer.
 *
 * Sans cette relecture, un encaissement arrivé entre le calcul et l'écriture
 * ferait passer le document en négatif — c'est exactement la fenêtre que
 * assertStillOwed ferme pour les encaissements.
 */
async function applyPlanned(tx, avoirId, planned) {
  let used = 0;
  for (const p of planned) {
    if (p.kind === 'facture') {
      const f = await tx.facture.findUnique({
        where: { id: p.id },
        select: { number: true, totalAmount: true, paidAmount: true, creditAmount: true, status: true },
      });
      if (!f) throw new ConflictError('Un document à créditer a disparu — recommencez.');
      const stillOwed = round2(
        Number(f.totalAmount) - Number(f.paidAmount) - Number(f.creditAmount)
      );
      if (p.put > stillOwed + 0.001) {
        throw new ConflictError(
          `La facture ${f.number} ne doit plus que ${stillOwed} DH — recommencez.`
        );
      }
      const credit = round2(Number(f.creditAmount) + p.put);
      const covered = round2(Number(f.paidAmount) + credit);
      await tx.avoirAllocation.create({
        data: { avoirId, kind: 'facture', factureId: p.id, amount: p.put },
      });
      await tx.facture.update({
        where: { id: p.id },
        data: {
          creditAmount: credit,
          status:
            f.status === FACTURE_STATUS.SIGNED
              ? FACTURE_STATUS.SIGNED
              : covered >= round2(Number(f.totalAmount))
                ? FACTURE_STATUS.PAID
                : covered > 0
                  ? FACTURE_STATUS.PARTIAL
                  : FACTURE_STATUS.UNPAID,
        },
      });
    } else {
      const e = await tx.echeance.findUnique({
        where: { id: p.id },
        select: { label: true, amount: true, paidAmount: true, creditAmount: true },
      });
      if (!e) throw new ConflictError('Un mois à créditer a disparu — recommencez.');
      const stillOwed = round2(Number(e.amount) - Number(e.paidAmount) - Number(e.creditAmount));
      if (p.put > stillOwed + 0.001) {
        throw new ConflictError(`${e.label} ne doit plus que ${stillOwed} DH — recommencez.`);
      }
      const credit = round2(Number(e.creditAmount) + p.put);
      const covered = round2(Number(e.paidAmount) + credit);
      await tx.avoirAllocation.create({
        data: { avoirId, kind: 'echeance', echeanceId: p.id, amount: p.put },
      });
      await tx.echeance.update({
        where: { id: p.id },
        data: {
          creditAmount: credit,
          status:
            covered >= Number(e.amount) - 0.001
              ? ECHEANCE_STATUS.PAID
              : covered > 0
                ? ECHEANCE_STATUS.PARTIAL
                : ECHEANCE_STATUS.PENDING,
        },
      });
    }
    used = round2(used + p.put);
  }
  // Le reçu n'est JAMAIS touché ici : syncReceipt n'annonce que de l'argent reçu.
  return used;
}

export { AVOIR_STATUS };
