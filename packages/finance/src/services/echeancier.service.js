import {
  prisma,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
  round2,
} from '@boti/core';

/**
 * Échéancier — the MONTHLY scolarité of a dossier, and the encaissements that
 * settle it.
 *
 * Two independent money streams live on an inscription:
 *   - the FACTURE: the inscription "commande" (services + the 1er/dernier mois
 *     of scolarité paid up front). Signing it creates the élève.
 *   - the ÉCHÉANCIER (here): one Echeance per remaining month of the année.
 *
 * They are deliberately separate. A parent paying month by month still gets
 * their child enrolled — an unpaid échéance never blocks the signature.
 *
 * Money is always allocated FIFO: an encaissement fills the oldest unpaid month
 * first, spills into the next, and so on. That is what makes "je paie 3 mois"
 * and "je paie 4500 DH" the same operation — the month presets in the UI just
 * pre-compute the amount.
 */

const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

const monthLabel = (d) => `${MONTHS_FR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
/** The 1st of a date's month, in UTC — the canonical `period` key. */
const monthStart = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
const addMonths = (d, n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
const sameMonth = (a, b) => a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth();

export const ECHEANCE_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid',
  // Already settled up front on the inscription facture (the 1er/dernier mois).
  // Listed so the clerk sees the whole year, but never collected again here.
  FACTURE: 'facture',
};

/** The statuses an encaissement is allowed to settle. */
const SETTLEABLE = new Set([ECHEANCE_STATUS.PENDING, ECHEANCE_STATUS.PARTIAL]);

/**
 * The status of a month given how much of it is covered.
 * `fromFacture` marks the 1er/dernier mois settled up front on the inscription
 * facture — fully covered, they read "sur facture" rather than "payé", so the
 * clerk can tell prepaid months from ones collected here.
 */
function statusFor(paid, total, fromFacture = false) {
  if (paid >= total - 0.001) {
    return fromFacture ? ECHEANCE_STATUS.FACTURE : ECHEANCE_STATUS.PAID;
  }
  return paid > 0 ? ECHEANCE_STATUS.PARTIAL : ECHEANCE_STATUS.PENDING;
}

const ECHEANCE_ORDER = { period: 'asc' };
const ECHEANCE_INCLUDE = { lines: { orderBy: { amount: 'desc' } } };

export const echeancierService = {
  /**
   * The dossier's échéancier, generating it on first read (idempotent).
   *
   * Lazy generation on read rather than at facture time: it also back-fills
   * dossiers created before the échéancier existed, and picks up a scolarité
   * configured after the fact.
   */
  async get(scope, inscriptionId) {
    const ins = await assertInscription(scope, inscriptionId);
    await this.ensure(scope, ins);

    const echeances = await prisma.echeance.findMany({
      where: { inscriptionId },
      orderBy: ECHEANCE_ORDER,
      include: ECHEANCE_INCLUDE,
    });

    // Every month of the année is listed, including those prepaid on the
    // facture — the clerk needs to see the whole year. Only the settleable ones
    // count towards what is still owed here.
    const due = echeances.filter((e) => SETTLEABLE.has(e.status));
    const total = round2(echeances.reduce((s, e) => s + Number(e.amount), 0));
    const paid = round2(echeances.reduce((s, e) => s + Number(e.paidAmount), 0));

    return {
      inscriptionId,
      echeances,
      total,
      paid,
      balance: round2(due.reduce((s, e) => s + (Number(e.amount) - Number(e.paidAmount)), 0)),
      // The next month a payment would land on (FIFO).
      nextDue: due[0] ?? null,
      unpaidCount: due.length,
    };
  },

  /**
   * Create the missing Echeance rows for a dossier. Idempotent — the
   * (inscriptionId, period) unique means re-running only fills gaps, so it is
   * safe to call on every read.
   *
   * The month range runs from the élève's entry month (or the année's start) to
   * the année's end. Months already billed on the facture are skipped, otherwise
   * the 1er/dernier mois would be charged twice.
   */
  async ensure(scope, inscription) {
    const ins = typeof inscription === 'string'
      ? await assertInscription(scope, inscription)
      : inscription;

    const [tuition, year, facture, chosen, existing] = await Promise.all([
      prisma.levelTuition.findUnique({
        where: { schoolId_levelId: { schoolId: scope, levelId: ins.levelId } },
        select: { amount: true },
      }),
      prisma.academicYear.findUnique({
        where: { id: ins.academicYearId },
        select: { startDate: true, endDate: true },
      }),
      prisma.facture.findUnique({
        where: { inscriptionId: ins.id },
        select: { lines: { select: { label: true, serviceId: true } } },
      }),
      // The services this dossier actually chose, with their frequency + price.
      prisma.inscriptionService.findMany({
        where: { inscriptionId: ins.id },
        select: { serviceId: true, service: { select: { name: true, frequency: true } } },
      }),
      prisma.echeance.findMany({
        where: { inscriptionId: ins.id },
        select: { period: true },
      }),
    ]);

    if (!year?.startDate || !year?.endDate) return;

    // A month costs the scolarité plus every CHOSEN service billed monthly
    // (transport, cantine…). "unique" and "annuel" services are one-offs and
    // stay on the inscription facture.
    const monthlyTuition = Number(tuition?.amount ?? 0);
    const grille = await prisma.grilleTarif.findMany({
      where: { schoolId: scope, levelId: ins.levelId },
      select: { serviceId: true, price: true },
    });
    const priceById = new Map(grille.map((g) => [g.serviceId, Number(g.price)]));

    const monthlyServices = chosen
      .filter((c) => c.service?.frequency === 'mensuel')
      .map((c) => ({
        serviceId: c.serviceId,
        label: c.service?.name ?? 'Service',
        amount: priceById.get(c.serviceId) ?? 0,
      }))
      .filter((l) => l.amount > 0);

    const template = [
      ...(monthlyTuition > 0
        ? [{ serviceId: null, label: 'Scolarité', amount: monthlyTuition }]
        : []),
      ...monthlyServices,
    ];
    // Nothing recurring to bill for this dossier.
    if (!template.length) return;
    const monthTotal = round2(template.reduce((s, l) => s + l.amount, 0));

    const yearStart = monthStart(new Date(year.startDate));
    const yearEnd = monthStart(new Date(year.endDate));
    const entry = ins.entryDate ? monthStart(new Date(ins.entryDate)) : yearStart;
    // A student entering mid-year starts their échéancier at their entry month.
    const first = entry > yearStart ? entry : yearStart;
    if (first > yearEnd) return;

    // What the inscription facture already covered, month by month. Those months
    // are still LISTED (the clerk needs the whole year) but not charged twice.
    //
    // buildTuitionLines emits the 1er mois (entry month) and, when 2 months were
    // billed, the dernier mois (année end) — identified by the "Scolarité — …"
    // label. The amounts differ between the two:
    //   1er mois    → the facture also billed each chosen service ONCE, which is
    //                 that month's service instalment ⇒ the whole month is covered.
    //   dernier mois → only the scolarité was billed ⇒ that month's monthly
    //                 services are still due.
    const prepaidLines = (facture?.lines ?? []).filter(
      (l) => l.serviceId === null && l.label.startsWith('Scolarité')
    );
    const prepaidByMonth = [];
    if (prepaidLines.length >= 1) prepaidByMonth.push({ month: first, covered: monthTotal });
    if (prepaidLines.length >= 2) prepaidByMonth.push({ month: yearEnd, covered: monthlyTuition });

    // Only create months that don't exist yet — never touch a month that may
    // already carry an allocation.
    const known = new Set(existing.map((e) => e.period.getTime()));

    for (let m = first; m <= yearEnd; m = addMonths(m, 1)) {
      if (known.has(m.getTime())) continue;
      const prepaid = prepaidByMonth.find((p) => sameMonth(p.month, m));
      const covered = round2(Math.min(prepaid?.covered ?? 0, monthTotal));
      await prisma.echeance.create({
        data: {
          schoolId: scope,
          inscriptionId: ins.id,
          period: m,
          label: monthLabel(m),
          amount: monthTotal,
          // The money for these did come in — via the facture — so counting it
          // as paid keeps the year's totals honest.
          paidAmount: covered,
          status: statusFor(covered, monthTotal, Boolean(prepaid)),
          lines: { create: template.map((l) => ({ ...l })) },
        },
      });
    }
  },

  /* ------------------------------------------------------- encaissements --- */

  /**
   * Record an encaissement and spread it over the unpaid months, oldest first.
   *
   * The caller sends an AMOUNT, never a month list: "3 mois" is just
   * 3 × the monthly scolarité computed by the UI. Overpaying beyond the total
   * balance is refused rather than left dangling as unallocated cash.
   */
  async createEncaissement(scope, inscriptionId, data) {
    const ins = await assertInscription(scope, inscriptionId);
    await this.ensure(scope, ins);

    const amount = round2(data.amount);
    if (!(amount > 0)) throw new BadRequestError('Montant invalide');

    // Months prepaid on the facture are excluded — they are not collectable here.
    const echeances = await prisma.echeance.findMany({
      where: { inscriptionId, status: { in: [...SETTLEABLE] } },
      orderBy: ECHEANCE_ORDER,
    });
    if (!echeances.length) {
      throw new ConflictError('Aucune échéance à régler pour ce dossier');
    }

    const balance = round2(
      echeances.reduce((s, e) => s + (Number(e.amount) - Number(e.paidAmount)), 0)
    );
    if (amount > balance) {
      throw new BadRequestError(
        `Montant supérieur au reste dû (${balance} DH)`
      );
    }

    return prisma.$transaction(async (tx) => {
      const number = await nextEncaissementNumber(tx, scope);
      const encaissement = await tx.encaissement.create({
        data: {
          schoolId: scope,
          inscriptionId,
          number,
          amount,
          method: data.method ?? 'cash',
          reference: data.reference ?? null,
          paidAt: data.paidAt ?? new Date(),
          note: data.note ?? null,
        },
      });

      // FIFO: fill the oldest unpaid month, spill into the next.
      let left = amount;
      for (const e of echeances) {
        if (left <= 0) break;
        const due = round2(Number(e.amount) - Number(e.paidAmount));
        if (due <= 0) continue;
        const put = round2(Math.min(due, left));
        left = round2(left - put);

        await tx.echeanceAllocation.create({
          data: { encaissementId: encaissement.id, echeanceId: e.id, amount: put },
        });
        const newPaid = round2(Number(e.paidAmount) + put);
        await tx.echeance.update({
          where: { id: e.id },
          data: { paidAmount: newPaid, status: statusFor(newPaid, Number(e.amount)) },
        });
      }

      return tx.encaissement.findUnique({
        where: { id: encaissement.id },
        include: ENCAISSEMENT_INCLUDE,
      });
    });
  },

  /**
   * Delete an encaissement (correction) and give its money back to the months it
   * had settled, restoring each one's status.
   */
  async removeEncaissement(scope, id) {
    const enc = await prisma.encaissement.findUnique({
      where: { id },
      include: { allocations: true },
    });
    if (!enc) throw new NotFoundError('Encaissement introuvable');
    if (enc.schoolId !== scope) {
      throw new ForbiddenError('Encaissement appartient à un autre établissement');
    }

    await prisma.$transaction(async (tx) => {
      for (const a of enc.allocations) {
        const e = await tx.echeance.findUnique({ where: { id: a.echeanceId } });
        if (!e) continue;
        const newPaid = round2(Math.max(0, Number(e.paidAmount) - Number(a.amount)));
        await tx.echeance.update({
          where: { id: e.id },
          data: { paidAmount: newPaid, status: statusFor(newPaid, Number(e.amount)) },
        });
      }
      // Allocations cascade with the encaissement.
      await tx.encaissement.delete({ where: { id } });
    });
  },

  /** The encaissements journal for the école (most recent first). */
  async listEncaissements(scope, { from, to, method, inscriptionId, q } = {}) {
    const rows = await prisma.encaissement.findMany({
      where: {
        schoolId: scope,
        ...(inscriptionId ? { inscriptionId } : {}),
        ...(method ? { method } : {}),
        ...(from || to
          ? { paidAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
        ...(q
          ? {
              inscription: {
                OR: [
                  { firstName: { contains: q, mode: 'insensitive' } },
                  { lastName: { contains: q, mode: 'insensitive' } },
                  { contactName: { contains: q, mode: 'insensitive' } },
                  { contactPhone: { contains: q, mode: 'insensitive' } },
                ],
              },
            }
          : {}),
      },
      orderBy: { paidAt: 'desc' },
      include: ENCAISSEMENT_INCLUDE,
    });

    const total = round2(rows.reduce((s, r) => s + Number(r.amount), 0));
    const byMethod = {};
    for (const r of rows) byMethod[r.method] = round2((byMethod[r.method] ?? 0) + Number(r.amount));

    return { encaissements: rows, total, count: rows.length, byMethod };
  },
};

const ENCAISSEMENT_INCLUDE = {
  inscription: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      matricule: true,
      level: { select: { id: true, labelFr: true } },
    },
  },
  allocations: {
    include: { echeance: { select: { id: true, label: true, period: true } } },
  },
};

async function assertInscription(scope, inscriptionId) {
  const ins = await prisma.inscription.findUnique({ where: { id: inscriptionId } });
  if (!ins) throw new NotFoundError('Inscription introuvable');
  if (ins.schoolId !== scope) {
    throw new ForbiddenError('Inscription appartient à un autre établissement');
  }
  return ins;
}

/** "ENC-2026-0001", sequenced per école (see the facture/reçu numbering). */
async function nextEncaissementNumber(tx, schoolId) {
  const year = new Date().getFullYear();
  const count = await tx.encaissement.count({ where: { schoolId } });
  return `ENC-${year}-${String(count + 1).padStart(4, '0')}`;
}
