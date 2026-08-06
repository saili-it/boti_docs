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

const KIND = { FACTURE: 'facture', SCOLARITE: 'scolarite' };

/** Le règlement et le dossier auquel il appartient, quel que soit son type. */
async function loadReglement(scope, kind, id) {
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

/** Recalculer tout ce que ce règlement touchait. */
async function refreshTargets(tx, kind, row) {
  if (kind === KIND.FACTURE) {
    await refreshFactureCaches(tx, row.factureId);
    return;
  }
  for (const a of row.allocations ?? []) await refreshEcheanceCaches(tx, a.echeanceId);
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
      ...encaissements.map((e) => ({
        id: e.id,
        kind: KIND.SCOLARITE,
        number: e.number,
        amount: Number(e.amount),
        method: e.method,
        reference: e.reference,
        paidAt: e.paidAt,
        recordedAt: e.createdAt,
        recordedByLabel: e.recordedByLabel,
        detail:
          (e.allocations ?? []).map((a) => a.echeance?.label).filter(Boolean).join(' · ')
          || 'Scolarité',
        ...party(e.inscription),
      })),
    ].sort((a, b) => new Date(a.paidAt) - new Date(b.paidAt));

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
    const { row, academicYearId, label } = await loadReglement(scope, kind, id);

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
      const data = {
        status: REGLEMENT_STATUS.VALIDATED,
        validatedAt: new Date(),
        validatedById: actor.userId ?? null,
        validatedByLabel: actor.label ?? null,
      };
      if (kind === KIND.FACTURE) await tx.payment.update({ where: { id }, data });
      else await tx.encaissement.update({ where: { id }, data });

      await refreshTargets(tx, kind, row);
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

    const { row, academicYearId, label } = await loadReglement(scope, kind, id);
    if (row.status === REGLEMENT_STATUS.CANCELLED) {
      throw new ConflictError(`« ${label} » est déjà annulé`);
    }
    await assertYearWritable(academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      const data = {
        status: REGLEMENT_STATUS.CANCELLED,
        cancelledAt: new Date(),
        cancelledById: actor.userId ?? null,
        cancelledByLabel: actor.label ?? null,
        cancelReason: motif,
      };
      if (kind === KIND.FACTURE) await tx.payment.update({ where: { id }, data });
      else await tx.encaissement.update({ where: { id }, data });

      await refreshTargets(tx, kind, row);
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
