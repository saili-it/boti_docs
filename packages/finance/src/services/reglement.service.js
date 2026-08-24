import {
  prisma,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
  assertYearWritable,
  round2,
} from '@boti/core';
import { INSCRIPTION_PARTY_SELECT, party, inscriptionSearchFilter } from './party.js';
import { refreshFactureCaches, refreshEcheanceCaches } from './caches.js';
import { REGLEMENT_STATUS, needsValidation } from '../constants/reglement.js';

/**
 * Le cycle de vie d'un règlement : enregistré → validé, ou → annulé.
 *
 * Deux tables portent de l'argent reçu — `Payment` pour la facture
 * d'inscription, `Encaissement` pour l'échéancier — et elles ont exactement les
 * mêmes deux transitions. Le service travaille donc sur un couple
 * (kind, id) plutôt que d'exister en double.
 *
 * CE QUI EST DÉLIBÉRÉMENT ABSENT : la suppression. Un règlement annulé garde sa
 * ligne, sa date, son auteur et son motif. Effacer une ligne d'argent d'un
 * journal comptable, c'est faire disparaître un mouvement que quelqu'un
 * cherchera six mois plus tard — et « erreur de date de paiement » ou « chèque
 * sans provision » est précisément ce qu'il viendra y lire.
 */

/**
 * Ce sur quoi on agit.
 *
 * `famille` n'est pas une troisième table : c'est le `familyRef` qui relie les
 * encaissements d'un même geste de comptoir. Un parent a tendu UN chèque pour
 * ses trois enfants ; le valider enfant par enfant laisserait la moitié d'un
 * chèque encaissée, ce qui ne veut rien dire. Un geste, une transaction.
 */
const KIND = { FACTURE: 'facture', SCOLARITE: 'scolarite', FAMILLE: 'famille' };

/** Le règlement et le dossier auquel il appartient, quel que soit son type. */
async function loadReglement(scope, kind, id) {
  if (kind === KIND.FAMILLE) {
    const geste = (familyRef) =>
      prisma.encaissement.findMany({
        where: { schoolId: scope, familyRef },
        include: {
          allocations: { select: { echeanceId: true } },
          inscription: { select: { id: true, academicYearId: true, ...INSCRIPTION_PARTY_SELECT } },
        },
        orderBy: { number: 'asc' },
      });

    /*
     * ON DÉSIGNE UN GESTE FAMILLE PAR SON `familyRef` — MAIS TOUS LES ÉCRANS NE
     * TIENNENT PAS LE MÊME BOUT.
     *
     * « En attente de banque » envoie le familyRef ; le Journal des paiements
     * envoie l'encaissement de la ligne qu'il affiche. Les deux désignent le
     * MÊME chèque : le parent en a tendu un seul, réparti entre ses enfants.
     * N'accepter que le premier ne protégeait rien et rendait « Valider »
     * inopérant depuis le journal — un 404 « Paiement famille introuvable »
     * devant une ligne parfaitement visible à l'écran.
     *
     * Les deux formes ne peuvent pas se confondre (`FAM-2026-0001` contre un
     * cuid), et l'on essaie le familyRef d'abord : c'est l'identifiant du geste,
     * la seconde lecture n'est qu'un rattrapage.
     */
    let rows = await geste(id);

    if (!rows.length) {
      const un = await prisma.encaissement.findUnique({
        where: { id },
        select: { schoolId: true, familyRef: true },
      });
      if (un && un.schoolId !== scope) {
        throw new ForbiddenError('Encaissement appartient à un autre établissement');
      }
      if (un?.familyRef) rows = await geste(un.familyRef);
    }

    if (!rows.length) throw new NotFoundError('Paiement famille introuvable');
    return {
      kind,
      rows,
      // Le statut du geste : homogène par construction, puisque valider et
      // annuler passent tous deux par ici et traitent l'ensemble.
      row: rows[0],
      academicYearId: rows[0].inscription?.academicYearId,
      // Le libellé du journal, c'est le numéro famille — pas ce que l'appelant
      // nous a tendu, qui peut être l'un des encaissements.
      label: rows[0].familyRef ?? id,
      inscription: rows[0].inscription,
    };
  }

  if (kind === KIND.FACTURE) {
    const row = await prisma.payment.findUnique({
      where: { id },
      include: {
        facture: {
          select: {
            id: true, schoolId: true, number: true,
            inscription: { select: { id: true, academicYearId: true, ...INSCRIPTION_PARTY_SELECT } },
          },
        },
      },
    });
    if (!row) throw new NotFoundError('Règlement introuvable');
    if (row.facture?.schoolId !== scope) {
      throw new ForbiddenError('Règlement appartient à un autre établissement');
    }
    return {
      kind,
      row,
      academicYearId: row.facture.inscription?.academicYearId,
      label: row.facture.number,
      inscription: row.facture.inscription,
    };
  }

  const row = await prisma.encaissement.findUnique({
    where: { id },
    include: {
      allocations: { select: { echeanceId: true } },
      inscription: { select: { id: true, academicYearId: true, ...INSCRIPTION_PARTY_SELECT } },
    },
  });
  if (!row) throw new NotFoundError('Encaissement introuvable');
  if (row.schoolId !== scope) {
    throw new ForbiddenError('Encaissement appartient à un autre établissement');
  }
  return {
    kind,
    row,
    academicYearId: row.inscription?.academicYearId,
    label: row.number,
    inscription: row.inscription,
  };
}

/**
 * Les encaissements d'un même geste, ensemble.
 *
 * Ici pas de garde-fou sur l'homogénéité des statuts, contrairement au journal :
 * cette liste ne contient QUE des règlements en attente, donc ils partagent
 * déjà leur état.
 */
function groupByFamily(encaissements) {
  const out = [];
  const byRef = new Map();
  for (const e of encaissements) {
    if (!e.familyRef) { out.push([e]); continue; }
    if (!byRef.has(e.familyRef)) { const g = []; byRef.set(e.familyRef, g); out.push(g); }
    byRef.get(e.familyRef).push(e);
  }
  return out;
}

/** Recalculer tout ce que ce règlement touchait. */
async function refreshTargets(tx, kind, loaded) {
  if (kind === KIND.FACTURE) {
    await refreshFactureCaches(tx, loaded.row.factureId);
    return;
  }
  const rows = loaded.rows ?? [loaded.row];
  const touched = new Set(rows.flatMap((r) => (r.allocations ?? []).map((a) => a.echeanceId)));
  for (const echeanceId of touched) await refreshEcheanceCaches(tx, echeanceId);
}

/** Appliquer un changement d'état à tout ce que le geste recouvre. */
async function writeStatus(tx, kind, loaded, data) {
  if (kind === KIND.FACTURE) {
    await tx.payment.update({ where: { id: loaded.row.id }, data });
    return;
  }
  const ids = (loaded.rows ?? [loaded.row]).map((r) => r.id);
  await tx.encaissement.updateMany({ where: { id: { in: ids } }, data });
}

export const reglementService = {
  /**
   * Les règlements qui attendent d'être constatés en banque.
   *
   * Les deux flux d'argent en une liste, les plus anciens d'abord : un chèque
   * oublié au fond d'un tiroir est le cas que cet écran existe pour empêcher.
   */
  async listPending(scope, { q, method, take = 100, skip = 0 } = {}) {
    const inscriptionFilter = inscriptionSearchFilter(q);
    const where = {
      status: REGLEMENT_STATUS.PENDING,
      ...(method ? { method } : {}),
    };

    const [payments, encaissements] = await Promise.all([
      prisma.payment.findMany({
        where: {
          ...where,
          facture: {
            schoolId: scope,
            ...(inscriptionFilter ? { inscription: inscriptionFilter } : {}),
          },
        },
        orderBy: { paidAt: 'asc' },
        include: {
          facture: { select: { number: true, inscription: { select: INSCRIPTION_PARTY_SELECT } } },
        },
      }),
      prisma.encaissement.findMany({
        where: {
          ...where,
          schoolId: scope,
          ...(inscriptionFilter ? { inscription: inscriptionFilter } : {}),
        },
        orderBy: { paidAt: 'asc' },
        include: {
          inscription: { select: INSCRIPTION_PARTY_SELECT },
          allocations: { include: { echeance: { select: { label: true } } } },
        },
      }),
    ]);

    const rows = [
      ...payments.map((p) => ({
        id: p.id,
        kind: KIND.FACTURE,
        number: p.facture?.number ?? null,
        amount: Number(p.amount),
        method: p.method,
        reference: p.reference,
        paidAt: p.paidAt,
        recordedAt: p.createdAt,
        recordedByLabel: p.recordedByLabel,
        detail: "Frais d'inscription",
        ...party(p.facture?.inscription),
      })),
      // Un paiement famille se présente comme il a été fait : une ligne, un
      // chèque, un montant. Valider enfant par enfant laisserait la moitié d'un
      // chèque encaissée, ce qui ne veut rien dire.
      ...groupByFamily(encaissements).map((g) => {
        const e = g[0];
        const many = g.length > 1;
        const months = [
          ...new Set(g.flatMap((r) => (r.allocations ?? []).map((a) => a.echeance?.label)).filter(Boolean)),
        ];
        return {
          id: many ? e.familyRef : e.id,
          kind: many ? KIND.FAMILLE : KIND.SCOLARITE,
          number: many ? e.familyRef : e.number,
          childCount: g.length,
          amount: round2(g.reduce((s, r) => s + Number(r.amount), 0)),
          method: e.method,
          reference: e.reference,
          paidAt: e.paidAt,
          recordedAt: e.createdAt,
          recordedByLabel: e.recordedByLabel,
          detail: months.join(' · ') || 'Scolarité',
          ...party(e.inscription),
          student: g.map((r) => party(r.inscription).student).filter(Boolean).join(', '),
        };
      }),
    ].sort(
      (a, b) => new Date(a.paidAt) - new Date(b.paidAt) || String(a.id).localeCompare(String(b.id))
    );

    const total = round2(rows.reduce((s, r) => s + r.amount, 0));
    return {
      pending: rows.slice(Number(skip), Number(skip) + Number(take)),
      count: rows.length,
      total,
    };
  },

  /**
   * Constater l'encaissement : le chèque est passé, l'argent est à l'école.
   *
   * C'est ici seulement que la somme rejoint `paidAmount` et réduit le solde de
   * la famille.
   */
  async validate(scope, kind, id, actor = {}) {
    const loaded = await loadReglement(scope, kind, id);
    const { row, academicYearId, label } = loaded;

    if (row.status === REGLEMENT_STATUS.VALIDATED) {
      throw new ConflictError(`« ${label} » est déjà validé`);
    }
    if (row.status === REGLEMENT_STATUS.CANCELLED) {
      // Ressusciter un règlement annulé effacerait le motif de son annulation.
      // La bonne marche est d'en saisir un nouveau.
      throw new ConflictError(
        `« ${label} » a été annulé — saisissez un nouveau règlement plutôt que de le réactiver`
      );
    }
    await assertYearWritable(academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      await writeStatus(tx, kind, loaded, {
        status: REGLEMENT_STATUS.VALIDATED,
        validatedAt: new Date(),
        validatedById: actor.userId ?? null,
        validatedByLabel: actor.label ?? null,
      });
      await refreshTargets(tx, kind, loaded);
      return { id, kind, status: REGLEMENT_STATUS.VALIDATED };
    });
  },

  /**
   * Annuler un règlement, avec son motif.
   *
   * Vaut pour les deux états : un chèque en attente qui revient impayé, et un
   * encaissement validé saisi par erreur. Dans les deux cas la ligne reste, et
   * les caches se recalculent — l'argent retourne au solde de la famille.
   */
  async cancel(scope, kind, id, { reason }, actor = {}) {
    const motif = String(reason ?? '').trim();
    if (!motif) {
      // Un journal d'annulations sans motifs ne répond à aucune des questions
      // pour lesquelles on vient le consulter.
      throw new BadRequestError("Le motif d'annulation est obligatoire");
    }

    const loaded = await loadReglement(scope, kind, id);
    const { row, academicYearId, label } = loaded;
    if (row.status === REGLEMENT_STATUS.CANCELLED) {
      throw new ConflictError(`« ${label} » est déjà annulé`);
    }
    await assertYearWritable(academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      await writeStatus(tx, kind, loaded, {
        status: REGLEMENT_STATUS.CANCELLED,
        cancelledAt: new Date(),
        cancelledById: actor.userId ?? null,
        cancelledByLabel: actor.label ?? null,
        cancelReason: motif,
      });
      await refreshTargets(tx, kind, loaded);
      return { id, kind, status: REGLEMENT_STATUS.CANCELLED, cancelReason: motif };
    });
  },

  /** Combien de règlements attendent — pour la pastille du menu. */
  async pendingCount(scope) {
    const [payments, encaissements] = await Promise.all([
      prisma.payment.count({
        where: { status: REGLEMENT_STATUS.PENDING, facture: { schoolId: scope } },
      }),
      prisma.encaissement.count({
        where: { status: REGLEMENT_STATUS.PENDING, schoolId: scope },
      }),
    ]);
    return { count: payments + encaissements };
  },
};

export { KIND as REGLEMENT_KIND, needsValidation };
