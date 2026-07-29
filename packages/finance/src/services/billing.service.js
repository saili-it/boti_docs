import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  assertYearWritable,
  round2,
  computeRemise,
  discountableBase,
  TUITION_DISCOUNT_POLICY,
} from '@boti/core';
import { FACTURE_STATUS } from '../schemas/billing.schema.js';
import { discountService } from './tarification.service.js';

export const FACTURE_INCLUDE = {
  lines: true,
  payments: { orderBy: { paidAt: 'asc' } },
  receipt: true,
  inscription: {
    select: { id: true, firstName: true, lastName: true, levelId: true, academicYearId: true },
  },
};

export const billingService = {
  /** Fetch a facture (scoped) with its lines, payments and receipt. */
  async getFacture(scope, id) {
    const f = await prisma.facture.findUnique({ where: { id }, include: FACTURE_INCLUDE });
    if (!f) throw new NotFoundError('Facture introuvable');
    if (f.schoolId !== scope) throw new ForbiddenError('Facture appartient à un autre établissement');
    return f;
  },

  /**
   * Payments journal — every payment recorded across the école, most recent
   * first, with the facture number + the élève/candidat it belongs to. Optional
   * date-range and method filters. Also returns totals (global + per method).
   */
  async listPayments(scope, { from, to, method, q } = {}) {
    const paidAt = {};
    if (from) paidAt.gte = from;
    if (to) {
      // Make `to` inclusive of the whole day.
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      paidAt.lte = end;
    }

    // Search by student (inscription name) OR parent (contact snapshot or the
    // linked prospect's name/phone).
    const search = q?.trim();
    const inscriptionFilter = search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { contactName: { contains: search, mode: 'insensitive' } },
            { contactPhone: { contains: search, mode: 'insensitive' } },
            { prospect: { firstName: { contains: search, mode: 'insensitive' } } },
            { prospect: { lastName: { contains: search, mode: 'insensitive' } } },
            { prospect: { phone: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : undefined;

    // The journal answers "what money came in?", so it covers BOTH streams:
    // facture instalments (the inscription commande) and scolarité encaissements
    // (the échéancier). They are separate tables, merged here so the filters,
    // the total and the per-method breakdown all cover everything.
    const INSCRIPTION_SELECT = {
      id: true,
      firstName: true,
      lastName: true,
      contactName: true,
      contactPhone: true,
      prospect: { select: { id: true, firstName: true, lastName: true, phone: true } },
    };
    const dateFilter = Object.keys(paidAt).length ? { paidAt } : {};

    const [payments, encaissements] = await Promise.all([
      prisma.payment.findMany({
        where: {
          facture: {
            schoolId: scope,
            ...(inscriptionFilter ? { inscription: inscriptionFilter } : {}),
          },
          ...dateFilter,
          ...(method ? { method } : {}),
        },
        orderBy: { paidAt: 'desc' },
        include: {
          facture: { select: { number: true, inscription: { select: INSCRIPTION_SELECT } } },
        },
      }),
      prisma.encaissement.findMany({
        where: {
          schoolId: scope,
          ...(inscriptionFilter ? { inscription: inscriptionFilter } : {}),
          ...dateFilter,
          ...(method ? { method } : {}),
        },
        orderBy: { paidAt: 'desc' },
        include: {
          inscription: { select: INSCRIPTION_SELECT },
          allocations: { include: { echeance: { select: { label: true } } } },
        },
      }),
    ]);

    /** Parent = the prospect when linked, else the contact snapshot. */
    const party = (ins) => {
      const pr = ins?.prospect;
      return {
        inscriptionId: ins?.id ?? null,
        student: ins ? `${ins.lastName} ${ins.firstName}`.trim() : null,
        parentId: pr?.id ?? null,
        parentName: pr ? `${pr.lastName} ${pr.firstName}`.trim() : ins?.contactName || null,
        parentPhone: pr?.phone ?? ins?.contactPhone ?? null,
      };
    };

    const rows = [
      ...payments.map((p) => ({
        id: p.id,
        kind: 'facture',
        paidAt: p.paidAt,
        amount: Number(p.amount),
        method: p.method,
        reference: p.reference,
        note: p.note,
        // What this settled: the inscription commande.
        factureNumber: p.facture?.number ?? null,
        label: p.facture?.number ?? 'Facture',
        detail: "Frais d'inscription",
        ...party(p.facture?.inscription),
      })),
      ...encaissements.map((e) => ({
        id: e.id,
        kind: 'scolarite',
        paidAt: e.paidAt,
        amount: Number(e.amount),
        method: e.method,
        reference: e.reference,
        note: e.note,
        factureNumber: null,
        label: e.number,
        // The months this encaissement settled.
        detail: (e.allocations ?? [])
          .map((a) => a.echeance?.label)
          .filter(Boolean)
          .join(' · ') || 'Scolarité',
        ...party(e.inscription),
      })),
    ].sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));

    const total = round2(rows.reduce((s, r) => s + r.amount, 0));
    const byMethod = {};
    for (const r of rows) byMethod[r.method] = round2((byMethod[r.method] ?? 0) + r.amount);

    return { payments: rows, total, count: rows.length, byMethod };
  },

  /** Fetch the facture for an inscription (the dossier's commande). */
  async getFactureForInscription(scope, inscriptionId) {
    const f = await prisma.facture.findUnique({
      where: { inscriptionId },
      include: FACTURE_INCLUDE,
    });
    if (!f) throw new NotFoundError('Aucune facture pour cette inscription');
    if (f.schoolId !== scope) throw new ForbiddenError('Facture appartient à un autre établissement');
    return f;
  },

  /**
   * Available services for a niveau (from the grille), for the finance picker.
   *
   * Also returns the niveau's monthlyTuition: the facture screen needs it to
   * preview the same total the server will compute (the scolarité lines are
   * added server-side, and a percentage remise applies to them too).
   */
  async grilleServices(scope, levelId) {
    if (!levelId) return { services: [], monthlyTuition: 0 };
    const [tarifs, tuition] = await Promise.all([
      prisma.grilleTarif.findMany({
        where: { schoolId: scope, levelId },
        include: { service: { select: { id: true, name: true, discountPolicy: true } } },
        orderBy: { obligatoire: 'desc' },
      }),
      prisma.levelTuition.findUnique({
        where: { schoolId_levelId: { schoolId: scope, levelId } },
        select: { amount: true },
      }),
    ]);
    return {
      services: tarifs.map((t) => ({
        serviceId: t.serviceId,
        name: t.service?.name ?? 'Service',
        price: t.price ?? 0,
        obligatoire: t.obligatoire,
        // Which remise tier may reduce this line — drives the preview's base.
        discountPolicy: t.service?.discountPolicy ?? 'standard',
      })),
      monthlyTuition: tuition?.amount ?? 0,
    };
  },

  /**
   * Generate the facture for a PENDING inscription (the finance step). Builds the
   * lines from the chosen optionnel services (obligatoires auto-added from the
   * grille) + the mandatory scolarité (1er [+ dernier] mois) + an optional remise
   * (negative line), then moves the inscription to "validated" and assigns a
   * matricule. This is the reception→finance handoff: services are chosen HERE.
   * The remise is either a catalogue one picked here (`discountId`, re-read from
   * the DB) or, failing that, the remise négociée already stored on the dossier
   * by reception. Idempotent guard: refuses if a facture exists.
   */
  async generateFacture(scope, inscriptionId, opts = {}) {
    const { serviceIds = [], tuitionMonths = 2, discountId, canDiscountAdmin = false } = opts;

    const ins = await prisma.inscription.findUnique({ where: { id: inscriptionId } });
    if (!ins) throw new NotFoundError('Inscription introuvable');
    if (ins.schoolId !== scope) throw new ForbiddenError('Inscription appartient à un autre établissement');
    // 'pending_validation' is the only state a facture can be generated from.
    if (ins.status !== 'pending_validation') {
      throw new ConflictError(`Inscription est déjà ${ins.status}`);
    }
    const existing = await prisma.facture.findUnique({ where: { inscriptionId } });
    if (existing) throw new ConflictError('Une facture existe déjà pour cette inscription');
    await assertYearWritable(ins.academicYearId, scope);

    // Services: obligatoires (auto) + chosen optionnels, priced from the grille.
    // discountPolicy travels with each line — it decides whether the remise is
    // allowed to reduce it (see discountableBase).
    const tarifs = await prisma.grilleTarif.findMany({
      where: { schoolId: scope, levelId: ins.levelId },
      include: { service: { select: { id: true, name: true, discountPolicy: true } } },
    });
    const chosen = new Set(serviceIds);
    const lines = [];
    for (const t of tarifs) {
      if (t.obligatoire || chosen.has(t.serviceId)) {
        lines.push({
          serviceId: t.serviceId,
          label: t.service?.name ?? 'Service',
          amount: t.price ?? 0,
          obligatoire: t.obligatoire,
          discountPolicy: t.service?.discountPolicy ?? 'standard',
        });
      }
    }

    // Mandatory scolarité (1er [+ dernier] mois) at the niveau's monthly tuition.
    // Not a Service, so it carries no policy of its own — it behaves as standard.
    lines.push(
      ...(await buildTuitionLines(scope, ins.levelId, ins.academicYearId, tuitionMonths, ins.entryDate)).map(
        (l) => ({ ...l, discountPolicy: TUITION_DISCOUNT_POLICY })
      )
    );

    const servicesTotal = lines.reduce((sum, l) => sum + (l.amount || 0), 0);

    // Which remise applies? A catalogue remise picked on this screen wins and is
    // re-read from the database (never trust a client-supplied percentage).
    // Otherwise fall back to the remise négociée already stored on the dossier by
    // reception — before, that value was ignored here AND then overwritten, so a
    // remise agreed with the parent silently vanished at facture time.
    const { tier = 'standard', ...snapshot } = discountId
      ? await discountService.resolveForApply(scope, discountId, { canDiscountAdmin })
      : {
          discountId: null,
          discountValue: ins.discountValue ?? null,
          discountType: ins.discountType ?? null,
          discountReason: ins.discountReason ?? null,
          // A remise négociée typed by hand is a standard one; granting it at the
          // admin tier would let finance:write bypass the admin-only services.
          tier: 'standard',
        };

    // Remise → a NEGATIVE line (traçabilité). It only reduces the lines whose
    // service accepts this tier — services marked "aucune remise" (and, for a
    // standard remise, those marked "remise admin") are excluded from the base
    // AND protected from a fixed remise, which is clamped to that same base.
    const base = discountableBase(lines, tier);
    const remise = computeRemise(base, snapshot.discountValue, snapshot.discountType);
    if (remise > 0) {
      const motif = snapshot.discountReason ? ` — ${snapshot.discountReason}` : '';
      lines.push({ serviceId: null, label: `Remise${motif}`, amount: -remise, obligatoire: false });
    }
    const totalAmount = round2(servicesTotal - remise);

    return prisma.$transaction(async (tx) => {
      const number = await nextFactureNumber(tx, scope);
      const facture = await tx.facture.create({
        data: {
          schoolId: scope,
          inscriptionId,
          number,
          totalAmount,
          paidAmount: 0,
          status: FACTURE_STATUS.UNPAID,
          // discountPolicy is a routing hint for the calculation above, not a
          // FactureLine column — drop it before persisting.
          lines: { create: lines.map(({ discountPolicy, ...l }) => l) },
        },
        include: FACTURE_INCLUDE,
      });

      // Assign a matricule now that the dossier is confirmed (idempotent).
      const matricule = ins.matricule || (await nextMatricule(tx, scope));
      await tx.inscription.update({
        where: { id: inscriptionId },
        data: {
          // Snapshot what was actually billed, so editing the catalogue later
          // never rewrites this dossier's history.
          ...snapshot,
          // 'validated' — carries the dossier to the payable stage.
          status: 'validated',
          matricule,
        },
      });
      return facture;
    });
  },

  /**
   * Record one installment against a facture. Recomputes paidAmount and the
   * status (unpaid -> partial -> paid). Cannot pay a signed facture or overpay.
   */
  async addPayment(scope, factureId, data) {
    const facture = await this.getFacture(scope, factureId);
    // A signed facture may still receive payments: signing no longer requires
    // full payment (the élève is created whatever the parent has paid), so the
    // remaining balance has to stay collectable afterwards. Only overpaying is
    // refused, below.
    await assertYearWritable(facture.inscription?.academicYearId, scope);
    const amount = round2(data.amount);
    if (amount <= 0) throw new BadRequestError('Le montant du paiement doit être positif');

    const balance = round2(facture.totalAmount - facture.paidAmount);
    if (amount > balance + 0.001) {
      throw new BadRequestError(
        `Le paiement ${amount} dépasse le solde restant ${balance}`
      );
    }

    return prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          factureId,
          amount,
          method: data.method ?? 'cash',
          reference: data.reference ?? null,
          paidAt: data.paidAt ?? new Date(),
          note: data.note ?? null,
        },
      });

      const paidAmount = round2(facture.paidAmount + amount);
      // 'signed' is terminal — a late payment on a signed facture must not
      // demote it back to paid/partial (the élève already exists).
      let status = facture.status;
      if (status !== FACTURE_STATUS.SIGNED) {
        status =
          paidAmount >= round2(facture.totalAmount)
            ? FACTURE_STATUS.PAID
            : paidAmount > 0
              ? FACTURE_STATUS.PARTIAL
              : FACTURE_STATUS.UNPAID;
      }

      return tx.facture.update({
        where: { id: factureId },
        data: { paidAmount, status },
        include: FACTURE_INCLUDE,
      });
    });
  },

  /** Remove a payment (correction). Recomputes the facture totals/status. */
  async removePayment(scope, paymentId) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { facture: true },
    });
    if (!payment) throw new NotFoundError('Paiement introuvable');
    if (payment.facture.schoolId !== scope) {
      throw new ForbiddenError('Paiement appartient à un autre établissement');
    }
    if (payment.facture.status === FACTURE_STATUS.SIGNED) {
      throw new ConflictError("Impossible de modifier les paiements d'une facture signée");
    }
    const insc = await prisma.inscription.findUnique({
      where: { id: payment.facture.inscriptionId },
      select: { academicYearId: true },
    });
    await assertYearWritable(insc?.academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id: paymentId } });
      const paidAmount = round2(payment.facture.paidAmount - payment.amount);
      const status =
        paidAmount >= round2(payment.facture.totalAmount)
          ? FACTURE_STATUS.PAID
          : paidAmount > 0
            ? FACTURE_STATUS.PARTIAL
            : FACTURE_STATUS.UNPAID;
      return tx.facture.update({
        where: { id: payment.factureId },
        data: { paidAmount, status },
        include: FACTURE_INCLUDE,
      });
    });
  },

};

/** Mandatory scolarité lines: 1er (+ dernier) month at the niveau's tuition. */
async function buildTuitionLines(scope, levelId, academicYearId, tuitionMonths, entryDate) {
  const [levelTuition, year] = await Promise.all([
    prisma.levelTuition.findUnique({
      where: { schoolId_levelId: { schoolId: scope, levelId } },
      select: { amount: true },
    }),
    prisma.academicYear.findUnique({ where: { id: academicYearId }, select: { startDate: true, endDate: true } }),
  ]);
  const tuition = levelTuition?.amount ?? 0;
  if (tuition <= 0) return [];

  const firstDate = entryDate ?? year?.startDate ?? null;
  const firstLabel = firstDate ? `Scolarité — 1er mois (${monthLabel(firstDate)})` : 'Scolarité — 1er mois';
  const lines = [{ serviceId: null, label: firstLabel, amount: tuition, obligatoire: true }];

  if (tuitionMonths >= 2) {
    const lastLabel = year?.endDate
      ? `Scolarité — dernier mois (${monthLabel(year.endDate)})`
      : 'Scolarité — dernier mois';
    lines.push({ serviceId: null, label: lastLabel, amount: tuition, obligatoire: true });
  }
  return lines;
}

function monthLabel(date) {
  return new Date(date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

// Human-facing document numbers, derived by counting existing rows in the same
// transaction (the per-école unique index on `number` is the final backstop).
async function nextFactureNumber(tx, schoolId) {
  const year = new Date().getFullYear();
  const count = await tx.facture.count({ where: { schoolId } });
  return `FAC-${year}-${String(count + 1).padStart(4, '0')}`;
}

async function nextMatricule(tx, schoolId) {
  const year = new Date().getFullYear();
  const count = await tx.inscription.count({ where: { schoolId, matricule: { not: null } } });
  return `MAT-${year}-${String(count + 1).padStart(4, '0')}`;
}
