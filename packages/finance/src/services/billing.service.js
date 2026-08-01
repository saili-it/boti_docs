import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  assertYearWritable,
  nextDocumentNumber,
  teachingRange,
  cycleOfLevel,
  round2,
  computeRemises,
  remiseLine,
  TUITION_DISCOUNT_POLICY,
} from '@boti/core';
import { FACTURE_STATUS } from '../schemas/billing.schema.js';
import { remiseService } from './remise.service.js';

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
  async grilleServices(scope, levelId, academicYearId) {
    if (!levelId) return { services: [], monthlyTuition: 0, teaching: null };
    const [tarifs, tuition] = await Promise.all([
      prisma.grilleTarif.findMany({
        where: { schoolId: scope, levelId },
        include: {
          service: { select: { id: true, name: true, discountPolicy: true, frequency: true } },
        },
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
        // "mensuel" services are billed once per month collected up front, so
        // the screen must price them per prepaid month like the server does.
        frequency: t.service?.frequency ?? 'mensuel',
      })),
      monthlyTuition: tuition?.amount ?? 0,
      // When the schooling actually runs for this niveau's cycle, so the facture
      // screen offers the months the élève is taught in rather than the année's
      // administrative window. Null when the caller sent no année.
      teaching: academicYearId
        ? await teachingRange(academicYearId, await cycleOfLevel(levelId))
        : null,
    };
  },

  /**
   * Generate the facture for a PENDING inscription (the finance step). Builds the
   * lines from the chosen optionnel services (obligatoires auto-added from the
   * grille) + the mandatory scolarité (1er [+ dernier] mois) + the remises (one
   * negative line each), then moves the inscription to "validated" and assigns a
   * matricule. This is the reception→finance handoff: services are chosen HERE.
   *
   * Remises come from the picker on this screen (`discounts`, re-read from the
   * catalogue) or, when it sends nothing, from what reception already granted on
   * the dossier. Only those whose recurrence reaches the facture are billed
   * here — a "monthly" one is left entirely to the échéancier.
   *
   * Idempotent guard: refuses if a facture exists.
   */
  async generateFacture(scope, inscriptionId, opts = {}) {
    const {
      serviceIds = [],
      tuitionMonths = 2,
      tuitionPeriods,
      discounts,
      canDiscountAdmin = false,
    } = opts;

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
    // discountPolicy travels with each line — it decides which remises are
    // allowed to reduce it (see computeRemises).
    const tarifs = await prisma.grilleTarif.findMany({
      where: { schoolId: scope, levelId: ins.levelId },
      include: {
        // `frequency` decides whether a service is a one-off of the inscription
        // or part of every month — see the two loops below.
        service: { select: { id: true, name: true, discountPolicy: true, frequency: true } },
      },
    });
    const chosen = new Set(serviceIds);
    const retained = tarifs
      .filter((t) => t.obligatoire || chosen.has(t.serviceId))
      .map((t) => ({
        serviceId: t.serviceId,
        obligatoire: t.obligatoire,
        name: t.service?.name ?? 'Service',
        price: t.price ?? 0,
        frequency: t.service?.frequency ?? 'mensuel',
        discountPolicy: t.service?.discountPolicy ?? 'standard',
      }));

    // The months collected up front — the 1er + dernier mois by default, or
    // whatever finance ticked.
    const tuitionLines = await buildTuitionLines(
      scope,
      ins.levelId,
      ins.academicYearId,
      { periods: tuitionPeriods, tuitionMonths },
      ins.entryDate
    );
    const lines = [];

    // One-off services (frais d'inscription, an "annuel" service): billed once,
    // they belong to the inscription rather than to a month.
    for (const r of retained.filter((s) => s.frequency !== 'mensuel')) {
      lines.push({
        serviceId: r.serviceId,
        label: r.name,
        amount: r.price,
        obligatoire: r.obligatoire,
        discountPolicy: r.discountPolicy,
      });
    }

    // Monthly services (transport, cantine): billed ONCE, as the first month's
    // instalment.
    //
    // They are deliberately NOT folded into the months collected up front: the
    // facture's "1er + dernier mois" is a scolarité arrangement, and a service
    // stays its own thing so the clerk can always see what was paid for the
    // schooling and what was paid for the services.
    for (const r of retained.filter((s) => s.frequency === 'mensuel')) {
      lines.push({
        serviceId: r.serviceId,
        label: r.name,
        amount: r.price,
        obligatoire: r.obligatoire,
        discountPolicy: r.discountPolicy,
      });
    }

    // Mandatory scolarité of each prepaid month, at the niveau's monthly tuition.
    // Not a Service, so it carries no policy of its own — it behaves as standard.
    lines.push(
      ...tuitionLines.map((l) => ({
        ...l,
        discountPolicy: TUITION_DISCOUNT_POLICY,
        monthlyScope: true,
      }))
    );

    const servicesTotal = lines.reduce((sum, l) => sum + (l.amount || 0), 0);

    // The remises picked on this screen replace whatever the dossier carried;
    // sending nothing keeps what reception already granted, so a remise agreed
    // with the parent cannot silently vanish at facture time. Either way the
    // values are re-read from the catalogue — never trusted from the client.
    const granted = discounts
      ? await remiseService.set(scope, inscriptionId, discounts, { canDiscountAdmin })
      : await remiseService.list(inscriptionId);

    // Each remise → its own NEGATIVE line (traçabilité), computed on the
    // original base so the order they were granted in never changes the total.
    // Every granted remise is passed in: a remise only reaches the lines its tier
    // is allowed to touch, and — when it targets a service or recurs monthly —
    // only the lines matching that. A "monthly" one lands on the 1er/dernier mois
    // and nothing else. The finance screen grants them SERVICE BY SERVICE, so the
    // ordinary case is one targeted remise per line rather than one on the total;
    // the negative line names its service (see remiseLine).
    const { remises } = computeRemises(lines, remiseService.toComputation(granted));
    for (const r of remises) lines.push({ ...remiseLine(r), obligatoire: false });
    const totalAmount = round2(servicesTotal - remises.reduce((s, r) => s + r.amount, 0));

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
          lines: { create: lines.map(({ discountPolicy, monthlyScope, ...l }) => l) },
        },
        include: FACTURE_INCLUDE,
      });

      // Attach the billed services to the dossier.
      //
      // Services are chosen HERE, on the finance screen, but the échéancier
      // reads them off the dossier to know what a month is made of — a
      // "mensuel" service (transport, cantine) is billed once on this facture as
      // the first month's instalment and then every month afterwards. Without
      // this write the dossier looked serviceless: the échéancier billed bare
      // scolarité, and the encaissement screen never showed the services the
      // parent is actually paying for.
      //
      // A set operation, not a merge: what is billed is what the dossier has.
      await tx.inscriptionService.deleteMany({ where: { inscriptionId } });
      if (retained.length) {
        await tx.inscriptionService.createMany({
          // Only the columns InscriptionService has — `retained` also carries the
          // price/frequency used to build the lines above.
          data: retained.map((r) => ({
            inscriptionId,
            serviceId: r.serviceId,
            obligatoire: r.obligatoire,
          })),
        });
      }

      // Assign a matricule now that the dossier is confirmed (idempotent).
      const matricule = ins.matricule || (await nextMatricule(tx, scope));
      await tx.inscription.update({
        where: { id: inscriptionId },
        // 'validated' — carries the dossier to the payable stage. What was
        // actually billed is snapshotted on the InscriptionDiscount rows, so
        // editing the catalogue later never rewrites this dossier's history.
        data: { status: 'validated', matricule },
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
      // Re-read inside the transaction: the balance above was read outside it,
      // so two payments racing would each see the same solde and both pass.
      const fresh = await tx.facture.findUnique({
        where: { id: factureId },
        select: { totalAmount: true, paidAmount: true },
      });
      const freshBalance = round2(Number(fresh.totalAmount) - Number(fresh.paidAmount));
      if (amount > freshBalance + 0.001) {
        throw new ConflictError(
          `La facture a été réglée entre-temps (il ne reste que ${freshBalance} DH). Rechargez.`
        );
      }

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

      const paidAmount = round2(Number(fresh.paidAmount) + amount);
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

      await syncReceipt(tx, factureId, paidAmount);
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
    // A signed facture used to refuse any payment correction. That rule dates
    // from when signing REQUIRED full payment; today the élève is created
    // whatever has been paid and the balance keeps being collected afterwards,
    // so post-signature payments are the normal case — and a mis-keyed one had
    // no correction path at all short of editing the database by hand. The
    // deletion is allowed; what stays protected is the signature itself, which
    // never reverts (see the status below).
    const insc = await prisma.inscription.findUnique({
      where: { id: payment.facture.inscriptionId },
      select: { academicYearId: true },
    });
    await assertYearWritable(insc?.academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id: paymentId } });
      const paidAmount = round2(Number(payment.facture.paidAmount) - Number(payment.amount));
      await syncReceipt(tx, payment.factureId, paidAmount);
      // 'signed' is terminal in both directions: removing money never un-signs a
      // facture whose élève already exists.
      const status =
        payment.facture.status === FACTURE_STATUS.SIGNED
          ? FACTURE_STATUS.SIGNED
          : paidAmount >= round2(Number(payment.facture.totalAmount))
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

/**
 * Keep the reçu in step with what the école has actually received.
 *
 * The reçu is issued at signature for the amount received SO FAR. Since signing
 * no longer waits for full payment, that was routinely 0,00 DH — and the
 * document then never moved, so a facture paid in full still carried a reçu
 * claiming nothing had been collected. A reçu must state the truth, so every
 * payment that changes the facture's total re-states it.
 *
 * updateMany, not update: a facture that has not been signed has no reçu yet,
 * and that is not an error.
 */
export async function syncReceipt(tx, factureId, paidAmount) {
  await tx.receipt.updateMany({ where: { factureId }, data: { amount: round2(paidAmount) } });
}

/**
 * The scolarité months collected up front on the facture, one line each.
 *
 * Which months is finance's call: the 1er + dernier by default (what every
 * facture did before), but a parent settling a trimestre or the whole année is
 * an ordinary request. `tuitionPeriods` carries that choice — any month of the
 * dossier's année, from the élève's entry month to the année's end. Anything
 * outside that window is dropped rather than trusted, and duplicates collapse.
 *
 * Each line names its month ("Scolarité — septembre 2025") and carries it in
 * `period`, which is what tells the échéancier the month is already settled.
 */
async function buildTuitionLines(scope, levelId, academicYearId, opts, entryDate) {
  const { periods, tuitionMonths = 2 } = opts ?? {};
  const [levelTuition, cycle] = await Promise.all([
    prisma.levelTuition.findUnique({
      where: { schoolId_levelId: { schoolId: scope, levelId } },
      select: { amount: true },
    }),
    cycleOfLevel(levelId),
  ]);
  const tuition = levelTuition?.amount ?? 0;
  if (tuition <= 0) return [];

  // The months the élève is TAUGHT in, from the périodes — not the année's
  // administrative window, which may open in juillet for a year whose classes
  // start in septembre.
  const year = await teachingRange(academicYearId, cycle);

  const line = (period) => ({
    serviceId: null,
    label: `Scolarité — ${monthLabel(period)}`,
    amount: tuition,
    obligatoire: true,
    period,
  });

  // The months this dossier could possibly be billed for.
  const billable = monthRange(year, entryDate);

  // An explicit selection is honoured as given, empty included: "aucun mois
  // réglé d'avance" is a real choice — the whole scolarité then rides on the
  // échéancier. Only an ABSENT selection falls back to the default below, which
  // is what keeps callers that never knew about months billing as they always did.
  if (periods) {
    const wanted = new Set(periods.map((p) => monthStart(p).getTime()));
    return billable.filter((m) => wanted.has(m.getTime())).map(line);
  }

  // Default: the 1er mois, and the dernier mois of the année.
  if (!billable.length) return [];
  const lines = [line(billable[0])];
  if (tuitionMonths >= 2 && billable.length > 1) {
    lines.push(line(billable[billable.length - 1]));
  }
  return lines;
}

/** The 1st of a date's month, in UTC — the canonical `period` key. */
function monthStart(d) {
  const x = new Date(d);
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1));
}

/**
 * Every month a dossier can be billed for: its entry month (or the teaching
 * calendar's start, whichever is later) through the teaching calendar's end.
 * Same range the échéancier generates, so the two always agree on which months
 * exist.
 *
 * `range` is a { start, end } from teachingRange — the périodes, falling back to
 * the année's dates when a cycle has none configured.
 */
function monthRange(range, entryDate) {
  if (!range?.start || !range?.end) return [];
  const start = monthStart(range.start);
  const end = monthStart(range.end);
  const entry = entryDate ? monthStart(entryDate) : start;
  let m = entry > start ? entry : start;
  const out = [];
  while (m <= end) {
    out.push(m);
    m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1));
  }
  return out;
}

function monthLabel(date) {
  // UTC-pinned: `period` is a month start at 00:00 UTC, and reading it in a
  // behind-UTC timezone would name the previous month.
  return new Date(date).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// Human-facing document numbers, drawn from the atomic per-(école, kind, year)
// counters in @boti/core. They used to be derived by counting rows, which handed
// out a number already on file as soon as a document was deleted.
const nextFactureNumber = (tx, schoolId) => nextDocumentNumber(tx, schoolId, 'FACTURE');
const nextMatricule = (tx, schoolId) => nextDocumentNumber(tx, schoolId, 'MATRICULE');
