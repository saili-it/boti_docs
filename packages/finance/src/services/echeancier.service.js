import {
  prisma,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
  assertYearWritable,
  nextDocumentNumber,
  teachingRange,
  cycleOfLevel,
  round2,
  computeRemises,
  remiseBase,
  remiseLine,
  appliesToMonthly,
  TUITION_DISCOUNT_POLICY,
} from '@boti/core';
import { FACTURE_STATUS } from '../schemas/billing.schema.js';
import { syncReceipt } from './billing.service.js';
import { remiseService } from './remise.service.js';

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
 *
 * REMISES. A remise granted "monthly" (a fratrie, typically) comes back on every
 * month as its own negative line, exactly as it does on the facture — so the
 * échéance amount is already net and FIFO, balances and "reste dû" need no
 * special case. A remise only ever reaches months carrying no money yet: its
 * startPeriod is anchored to the first such month the moment it is applied, so
 * granting one in January cannot rewrite the months the parent already paid.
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

/**
 * What an échéance collects. The two are billed and settled independently: the
 * facture's "1er + dernier mois" covers SCOLARITÉ, while a monthly service is
 * billed once at inscription and then month by month.
 */
export const ECHEANCE_KIND = { SCOLARITE: 'scolarite', SERVICES: 'services' };

/** Which side of the month a template line belongs to. */
const partOf = (kind) => (line) =>
  kind === ECHEANCE_KIND.SCOLARITE ? line.serviceId === null : line.serviceId !== null;

export const ECHEANCE_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid',
  // Already settled up front on the inscription facture (the 1er/dernier mois).
  // Listed so the clerk sees the whole year, but never collected again here.
  FACTURE: 'facture',
};

/**
 * The statuses an encaissement is allowed to settle.
 *
 * Exported because the recouvrement worklist has to mean the same thing by
 * "encore dû" as the collection engine does. Notably it excludes FACTURE — a
 * month prepaid on the inscription facture is settled, and chasing a family for
 * one would be a bill they have already paid.
 */
export const SETTLEABLE = new Set([ECHEANCE_STATUS.PENDING, ECHEANCE_STATUS.PARTIAL]);

/**
 * The status of a month given how much of it is COVERED.
 *
 * Covered, not paid: since avoirs exist, a month can be settled by cash, by a
 * credit note, or by both. Every caller passes `paidAmount + creditAmount` —
 * the parameter is named `covered` to stop the next reader assuming it is cash.
 *
 * `fromFacture` marks the 1er/dernier mois settled up front on the inscription
 * facture — fully covered, they read "sur facture" rather than "payé", so the
 * clerk can tell prepaid months from ones collected here.
 */
function statusFor(covered, total, fromFacture = false) {
  const paid = covered;
  if (paid >= total - 0.001) {
    return fromFacture ? ECHEANCE_STATUS.FACTURE : ECHEANCE_STATUS.PAID;
  }
  return paid > 0 ? ECHEANCE_STATUS.PARTIAL : ECHEANCE_STATUS.PENDING;
}

// Oldest month first, and within a month the scolarité before the services —
// 'scolarite' sorts before 'services', so money fills the schooling first.
const ECHEANCE_ORDER = [{ period: 'asc' }, { kind: 'asc' }];
const ECHEANCE_INCLUDE = {
  lines: { orderBy: { amount: 'desc' } },
  // What actually settled this month, so a reçu can be shown for it: which
  // encaissement, when, by what means. A month covered by the inscription
  // facture has no allocation — that is how the two are told apart.
  allocations: {
    orderBy: { encaissement: { paidAt: 'asc' } },
    include: {
      encaissement: {
        select: { id: true, number: true, paidAt: true, method: true, reference: true },
      },
    },
  },
};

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

    const [echeances, school] = await Promise.all([
      prisma.echeance.findMany({
        where: { inscriptionId },
        orderBy: ECHEANCE_ORDER,
        include: ECHEANCE_INCLUDE,
      }),
      // La tolérance de l'école : un mois ne porte pas de date d'exigibilité, il
      // porte son 1er. C'est elle qui transforme « septembre 2026 » en une date
      // que le parent peut lire.
      prisma.school.findUnique({
        where: { id: scope },
        select: { paymentGraceDays: true },
      }),
    ]);

    // Every month of the année is listed, including those prepaid on the
    // facture — the clerk needs to see the whole year. Only the settleable ones
    // count towards what is still owed here.
    const due = echeances.filter((e) => SETTLEABLE.has(e.status));
    const total = round2(echeances.reduce((s, e) => s + Number(e.amount), 0));
    const paid = round2(echeances.reduce((s, e) => s + Number(e.paidAmount), 0));
    const credit = round2(echeances.reduce((s, e) => s + Number(e.creditAmount), 0));

    return {
      inscriptionId,
      echeances,
      // Jours de tolérance après le 1er du mois. Le dernier jour toléré est donc
      // le `paymentGraceDays` du mois ; la relance part le lendemain. Envoyé
      // avec le plan pour que l'écran affiche une date au lieu d'un mois.
      paymentGraceDays: school?.paymentGraceDays ?? 0,
      total,
      paid,
      credit,
      balance: round2(
        due.reduce((s, e) => s + (Number(e.amount) - Number(e.paidAmount) - Number(e.creditAmount)), 0)
      ),
      // The next month a payment would land on (FIFO).
      nextDue: due[0] ?? null,
      // Rows still to collect. A month carries up to TWO of them (its scolarité
      // and its services), so this is not a number of months — see below.
      unpaidCount: due.length,
      // Months still owing something. What "X mois dus" must be built from: the
      // row count read 17 for a 10-month année, because the scolarité and the
      // services of a month are two échéances.
      unpaidMonths: new Set(due.map((e) => e.period.getTime())).size,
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

    const plan = await buildPlan(scope, ins);
    if (!plan) return;
    const { template, remises, first, yearEnd, existing } = plan;

    // What the inscription facture already covered. It is a SCOLARITÉ
    // arrangement — the "1er + dernier mois" — so it credits the scolarité of
    // the months it named, and nothing on the services side except the single
    // instalment the facture bills, which belongs to the first month.
    //
    // Coverage is priced by monthParts, the same function that prices the months
    // themselves, so what is credited is exactly what was billed — net of the
    // monthly remises, which is what stops the parent paying the difference
    // twice.
    const prepaidMonths = prepaidPeriods(plan.facture?.lines, first, yearEnd);
    const isPrepaid = (m) => prepaidMonths.some((p) => sameMonth(p, m));

    // Only create what doesn't exist yet — never touch a month that may already
    // carry an allocation. Keyed by (month, nature), the two being independent.
    //
    // A month left MERGED by the kind migration counts as having both. That
    // migration deliberately skipped months already carrying money, so their
    // service lines are still sitting on the 'scolarite' row; keyed on
    // (period, kind) alone their 'services' row looks missing, and creating it
    // billed the transport of that month a second time — once inside the merged
    // row, once on the new one.
    const known = new Set();
    for (const e of existing) {
      known.add(`${e.period.getTime()}:${e.kind}`);
      if (e.kind === ECHEANCE_KIND.SCOLARITE && e.hasServiceLines) {
        known.add(`${e.period.getTime()}:${ECHEANCE_KIND.SERVICES}`);
      }
    }

    for (let m = first; m <= yearEnd; m = addMonths(m, 1)) {
      // Priced once for the whole month, then read side by side — a remise must
      // not be deducted again on the second échéance (see monthParts).
      const parts = monthParts(template, remises, m);

      for (const kind of [ECHEANCE_KIND.SCOLARITE, ECHEANCE_KIND.SERVICES]) {
        if (known.has(`${m.getTime()}:${kind}`)) continue;

        if (!template.some(partOf(kind))) continue;
        const { lines, total } = parts[kind];
        if (total <= 0 && !lines.length) continue;

        // The scolarité of a prepaid month is settled; the services of the FIRST
        // month are settled by the facture's single service instalment.
        const covered =
          kind === ECHEANCE_KIND.SCOLARITE
            ? isPrepaid(m)
              ? total
              : 0
            : sameMonth(m, first) && prepaidMonths.length
              ? total
              : 0;

        await prisma.echeance.create({
          data: {
            schoolId: scope,
            inscriptionId: ins.id,
            period: m,
            kind,
            label: monthLabel(m),
            amount: total,
            // The money for these did come in — via the facture — so counting it
            // as paid keeps the year's totals honest.
            paidAmount: round2(Math.min(covered, total)),
            status: statusFor(covered, total, covered > 0),
            lines: { create: lines },
          },
        });
      }
    }
  },

  /**
   * Re-price the dossier's months after its remises changed.
   *
   * Only months carrying NO money are rewritten. A month that is partly or
   * fully paid — including the 1er/dernier mois prepaid on the facture — keeps
   * the amount the parent was quoted: re-pricing it would silently move a
   * balance the clerk has already collected against.
   *
   * Call it after granting or removing a remise; `ensure` deliberately does not,
   * because it runs on every read and amounts must not shift under the clerk.
   */
  async applyDiscounts(scope, inscriptionId) {
    const ins = await assertInscription(scope, inscriptionId);
    await this.ensure(scope, ins);

    const plan = await buildPlan(scope, ins);
    if (!plan) return;
    const { template, remises } = plan;

    const untouched = await prisma.echeance.findMany({
      // creditAmount aussi : un mois soldé par un avoir a toujours paidAmount
      // à 0. Sans cette condition il serait re-tarifé au prochain changement de
      // remise, déplaçant un solde que la comptabilité a déjà passé en perte.
      where: { inscriptionId, paidAmount: 0, creditAmount: 0 },
      select: { id: true, period: true, kind: true },
    });

    for (const e of untouched) {
      // Priced over the whole month, then read for the side this row collects —
      // the remise is deducted once for the month, not once per échéance.
      const { lines, total } = monthParts(template, remises, e.period)[e.kind];
      await prisma.$transaction([
        prisma.echeanceLine.deleteMany({ where: { echeanceId: e.id } }),
        prisma.echeance.update({
          where: { id: e.id },
          data: {
            amount: total,
            status: statusFor(0, total),
            lines: { create: lines },
          },
        }),
      ]);
    }
  },

  /* ------------------------------------------------------- encaissements --- */

  /*
   * createEncaissement / createFamilyEncaissement stood here.
   *
   * Both settled MONTHS only, leaving the inscription facture to a separate
   * call. collect() below replaced them: it takes one amount and writes
   * whichever documents it reaches — a Payment per facture, an Encaissement
   * per child — in a single transaction, which is what a parent handing over
   * one sum actually means. No caller had used either since.
   */

  /**
   * Collect ONE payment against everything a family owes — the inscription
   * facture AND the months of the échéancier.
   *
   * The two are different documents on purpose: the facture carries the SERVICES
   * (frais d'inscription, transport, the months paid up front) and is settled by
   * Payments; the échéancier carries the year and is settled by Encaissements.
   * The parent at the desk does not make that distinction, so this takes one
   * amount and writes whichever documents it reaches — a Payment per facture, an
   * Encaissement per child — inside a single transaction, so a collection can
   * never land half on the facture and vanish for the months.
   *
   * Order: the inscription facture comes before the year it opens, then months
   * oldest first, ties broken by the order the dossiers were given. `factureIds`
   * and `echeanceIds` narrow that to what the clerk ticked; omitted, everything
   * outstanding is fair game and the amount simply flows oldest-debt-first.
   */
  async collect(scope, opts) {
    const {
      inscriptionIds, factureIds, echeanceIds,
      amount, method, reference, paidAt, note,
    } = opts;

    const ids = [...new Set(inscriptionIds ?? [])];
    if (!ids.length) throw new BadRequestError('Aucun dossier à encaisser');

    for (const id of ids) {
      const ins = await assertInscription(scope, id);
      await assertYearWritable(ins.academicYearId, scope);
      await this.ensure(scope, ins);
    }

    const value = round2(amount);
    if (!(value > 0)) throw new BadRequestError('Montant invalide');

    // The order the dossiers were listed on screen — the tie-break that keeps
    // the split previewed there identical to the one written here.
    const rank = new Map(ids.map((id, i) => [id, i]));

    // --- the factures still owing something (services + prepaid months) ------
    const factures = await prisma.facture.findMany({
      where: { schoolId: scope, inscriptionId: { in: ids } },
    });
    let factureTargets = factures
      .map((f) => ({
        kind: 'facture',
        id: f.id,
        inscriptionId: f.inscriptionId,
        rest: round2(Number(f.totalAmount) - Number(f.paidAmount) - Number(f.creditAmount)),
        row: f,
      }))
      .filter((t) => t.rest > 0.001)
      .sort((a, b) => rank.get(a.inscriptionId) - rank.get(b.inscriptionId));
    if (factureIds) {
      const wanted = new Set(factureIds);
      factureTargets = factureTargets.filter((t) => wanted.has(t.id));
    }

    // --- the months still collectable ---------------------------------------
    const settleable = await prisma.echeance.findMany({
      where: { inscriptionId: { in: ids }, status: { in: [...SETTLEABLE] } },
      orderBy: ECHEANCE_ORDER,
    });
    settleable.sort(
      (a, b) =>
        new Date(a.period) - new Date(b.period) ||
        rank.get(a.inscriptionId) - rank.get(b.inscriptionId)
    );
    let monthTargets = settleable
      .map((e) => ({
        kind: 'mois',
        id: e.id,
        inscriptionId: e.inscriptionId,
        rest: round2(Number(e.amount) - Number(e.paidAmount) - Number(e.creditAmount)),
        row: e,
      }))
      .filter((t) => t.rest > 0.001);
    if (echeanceIds) {
      const wanted = new Set(echeanceIds);
      monthTargets = monthTargets.filter((t) => wanted.has(t.id));
    }

    const targets = [...factureTargets, ...monthTargets];
    if (!targets.length) {
      throw new ConflictError("Rien à régler pour cette sélection");
    }

    const balance = round2(targets.reduce((s, t) => s + t.rest, 0));
    if (value > balance + 0.001) {
      throw new BadRequestError(`Montant supérieur au reste dû (${balance} DH)`);
    }

    let left = value;
    const allocated = [];
    for (const t of targets) {
      if (left <= 0.001) break;
      const put = round2(Math.min(t.rest, left));
      left = round2(left - put);
      allocated.push({ ...t, put });
    }

    const factureShare = allocated.filter((a) => a.kind === 'facture');
    const perChild = new Map();
    for (const m of allocated.filter((a) => a.kind === 'mois')) {
      if (!perChild.has(m.inscriptionId)) perChild.set(m.inscriptionId, []);
      perChild.get(m.inscriptionId).push(m);
    }

    return prisma.$transaction(async (tx) => {
      // Re-read inside the transaction before writing. The balances above were
      // read outside it, so two clerks collecting at once could each have seen
      // the same "reste dû" and both been allowed through — the money would
      // land twice and overpay. Re-checking here makes the second one fail.
      await assertStillOwed(tx, allocated);

      const payments = [];
      for (const f of factureShare) {
        await tx.payment.create({
          data: {
            factureId: f.id,
            amount: f.put,
            method: method ?? 'cash',
            reference: reference ?? null,
            paidAt: paidAt ?? new Date(),
            note: note ?? null,
          },
        });
        const paidAmount = round2(Number(f.row.paidAmount) + f.put);
        // Ce qui SOLDE la facture = argent reçu + crédit imputé. Le statut suit
        // le solde ; syncReceipt, lui, ne reçoit que paidAmount — le reçu ne
        // doit jamais annoncer un encaissement qui n'a pas eu lieu.
        const covered = round2(paidAmount + Number(f.row.creditAmount ?? 0));
        // 'signed' is terminal — a late payment must not demote a facture whose
        // élève already exists (see billing.addPayment).
        const status =
          f.row.status === FACTURE_STATUS.SIGNED
            ? FACTURE_STATUS.SIGNED
            : covered >= round2(Number(f.row.totalAmount))
              ? FACTURE_STATUS.PAID
              : covered > 0
                ? FACTURE_STATUS.PARTIAL
                : FACTURE_STATUS.UNPAID;
        await tx.facture.update({ where: { id: f.id }, data: { paidAmount, status } });
        // The reçu states what has actually been received (see syncReceipt).
        await syncReceipt(tx, f.id, paidAmount);
        payments.push({ factureId: f.id, number: f.row.number, amount: f.put });
      }

      // Several children settled at once stay tied by one reference.
      const familyRef = perChild.size > 1 ? await nextFamilyRef(tx, scope) : null;
      const encaissements = [];
      for (const [inscriptionId, parts] of perChild) {
        const share = round2(parts.reduce((s, p) => s + p.put, 0));
        const number = await nextEncaissementNumber(tx, scope);
        const enc = await tx.encaissement.create({
          data: {
            schoolId: scope,
            inscriptionId,
            number,
            familyRef,
            amount: share,
            method: method ?? 'cash',
            reference: reference ?? null,
            paidAt: paidAt ?? new Date(),
            note: note ?? null,
          },
        });
        for (const p of parts) {
          await tx.echeanceAllocation.create({
            data: { encaissementId: enc.id, echeanceId: p.id, amount: p.put },
          });
          const newPaid = round2(Number(p.row.paidAmount) + p.put);
          await tx.echeance.update({
            where: { id: p.id },
            data: {
              paidAmount: newPaid,
              status: statusFor(newPaid + Number(p.row.creditAmount), Number(p.row.amount)),
            },
          });
        }
        encaissements.push(
          await tx.encaissement.findUnique({
            where: { id: enc.id },
            include: ENCAISSEMENT_INCLUDE,
          })
        );
      }

      return { amount: value, familyRef, payments, encaissements };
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
    // Deleting money out of an archived année would rewrite a closed book.
    const ins = await prisma.inscription.findUnique({
      where: { id: enc.inscriptionId },
      select: { academicYearId: true },
    });
    await assertYearWritable(ins?.academicYearId, scope);

    await prisma.$transaction(async (tx) => {
      for (const a of enc.allocations) {
        const e = await tx.echeance.findUnique({ where: { id: a.echeanceId } });
        if (!e) continue;
        const newPaid = round2(Math.max(0, Number(e.paidAmount) - Number(a.amount)));
        await tx.echeance.update({
          where: { id: e.id },
          data: {
            paidAmount: newPaid,
            status: statusFor(newPaid + Number(e.creditAmount), Number(e.amount)),
          },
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

/**
 * Everything needed to price a month of this dossier: the recurring template,
 * the remises that come back every month, and the month range.
 *
 * Returns null when there is nothing recurring to bill (no scolarité, no monthly
 * service) or the année has no dates.
 */
async function buildPlan(scope, ins) {
  const [tuition, year, facture, chosen, existing, granted] = await Promise.all([
    prisma.levelTuition.findUnique({
      where: { schoolId_levelId: { schoolId: scope, levelId: ins.levelId } },
      select: { amount: true },
    }),
    // The months the élève is TAUGHT in, read from the périodes of their cycle
    // — not the année's administrative window. An année opening in juillet for
    // classes that start in septembre would otherwise bill two months of
    // scolarité before the élève ever attends.
    cycleOfLevel(ins.levelId).then((cycle) => teachingRange(ins.academicYearId, cycle)),
    prisma.facture.findUnique({
      where: { inscriptionId: ins.id },
      // `period` names the month each scolarité line prepaid — see prepaidPeriods.
      select: { lines: { select: { label: true, serviceId: true, period: true } } },
    }),
    // The services this dossier actually chose, with their frequency + price.
    // discountPolicy travels with each line: it decides which remises may
    // reduce it, exactly as on the facture.
    prisma.inscriptionService.findMany({
      where: { inscriptionId: ins.id },
      select: {
        serviceId: true,
        service: { select: { name: true, frequency: true, discountPolicy: true } },
      },
    }),
    prisma.echeance.findMany({
      where: { inscriptionId: ins.id },
      // `kind` too: a month exists once per nature, and ensure() fills the
      // missing ones independently. The service-line probe tells a MERGED
      // legacy month (scolarité + services on one row, left alone by the kind
      // migration because it already carried money) from a genuinely missing
      // services row — see the `known` set in ensure().
      select: {
        period: true,
        kind: true,
        paidAmount: true,
        lines: { where: { serviceId: { not: null } }, select: { id: true }, take: 1 },
      },
      orderBy: ECHEANCE_ORDER,
    }),
    // `service` travels along so a targeted remise names its service on the
    // negative line of every month (see remiseService.toComputation).
    prisma.inscriptionDiscount.findMany({
      where: { inscriptionId: ins.id },
      include: { service: { select: { id: true, name: true } } },
    }),
  ]);

  // No teaching calendar and no année dates — nothing to spread months over.
  if (!year?.start || !year?.end) return null;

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
      discountPolicy: c.service?.discountPolicy ?? 'standard',
    }))
    .filter((l) => l.amount > 0);

  // Every line of a month carries monthlyScope: this IS a month, so a "monthly"
  // remise reduces all of it (see touches() in @boti/core).
  const template = [
    ...(monthlyTuition > 0
      ? [{
          serviceId: null,
          label: 'Scolarité',
          amount: monthlyTuition,
          discountPolicy: TUITION_DISCOUNT_POLICY,
        }]
      : []),
    ...monthlyServices,
  ].map((l) => ({ ...l, monthlyScope: true }));
  // Nothing recurring to bill for this dossier.
  if (!template.length) return null;

  // The teaching calendar (périodes), not the année's administrative window.
  const yearStart = monthStart(new Date(year.start));
  const yearEnd = monthStart(new Date(year.end));
  const entry = ins.entryDate ? monthStart(new Date(ins.entryDate)) : yearStart;
  // A student entering mid-year starts their échéancier at their entry month.
  const first = entry > yearStart ? entry : yearStart;
  if (first > yearEnd) return null;

  const remises = await anchorRemises(
    ins.id,
    remiseService.toComputation(granted).filter((r) => appliesToMonthly(r.recurrence)),
    existing,
    first
  );

  return {
    template,
    monthlyTuition,
    remises,
    first,
    yearEnd,
    // The line probe becomes a flag: callers ask "does this row already hold the
    // month's services?", not "how did we find out?".
    existing: existing.map(({ lines, ...e }) => ({ ...e, hasServiceLines: lines.length > 0 })),
    facture,
  };
}

/**
 * Give every recurring remise a startPeriod, once and for good.
 *
 * The anchor is the earliest month carrying no money — which is what keeps a
 * remise granted in January off the months already settled. Persisting it makes
 * the choice stable: without it the anchor would slide forward every time the
 * parent pays, quietly retracting the remise month by month.
 */
async function anchorRemises(inscriptionId, remises, existing, first) {
  const unpaid = existing.find(
    (e) => Number(e.paidAmount) === 0 && Number(e.creditAmount ?? 0) === 0
  );
  const anchor = unpaid ? monthStart(new Date(unpaid.period)) : first;

  const pending = remises.filter((r) => !r.startPeriod);
  if (pending.length) {
    await prisma.inscriptionDiscount.updateMany({
      where: {
        inscriptionId,
        startPeriod: null,
        OR: [{ recurrence: 'monthly' }, { recurrence: 'both' }],
      },
      data: { startPeriod: anchor },
    });
  }
  return remises.map((r) => ({ ...r, startPeriod: r.startPeriod ?? anchor }));
}

/**
 * Guard against a concurrent collection having taken the same money.
 *
 * The balances a collection is planned from are read before the transaction
 * opens. Between that read and the write, another clerk can settle the same
 * facture or the same month; without this re-check both writes succeed and the
 * document ends up over-paid. Re-reading the rows INSIDE the transaction and
 * confirming each still owes what we intend to put on it closes that window —
 * the loser gets a clear error instead of silently corrupting a balance.
 *
 * Since avoirs exist, an AVOIR imputed between the two reads takes money off
 * the document just as a payment would. `creditAmount` is therefore part of
 * what is still owed — without it, a payment and a credit note landing at the
 * same moment would together exceed the document.
 *
 * @param {Array<{kind:string,id:string,put:number}>} allocated
 */
async function assertStillOwed(tx, allocated) {
  for (const a of allocated) {
    const row =
      a.kind === 'facture'
        ? await tx.facture.findUnique({
            where: { id: a.id },
            select: { number: true, totalAmount: true, paidAmount: true, creditAmount: true },
          })
        : await tx.echeance.findUnique({
            where: { id: a.id },
            select: { label: true, amount: true, paidAmount: true, creditAmount: true },
          });
    if (!row) {
      throw new ConflictError('Un élément à régler a disparu — recommencez.');
    }
    const stillOwed = round2(
      Number(row.totalAmount ?? row.amount) - Number(row.paidAmount) - Number(row.creditAmount ?? 0)
    );
    if (a.put > stillOwed + 0.001) {
      throw new ConflictError(
        `« ${row.number ?? row.label} » a été réglé entre-temps (il ne reste que ${stillOwed} DH). ` +
          `Rechargez et recommencez.`
      );
    }
  }
}

/**
 * Which months of the échéancier the inscription facture already settled.
 *
 * Read straight off the scolarité lines' `period`, so any set of months finance
 * chose to collect up front is honoured — one month, a trimestre, the whole
 * année. Months outside the dossier's range are ignored (the année's dates can
 * be edited after a facture is raised) and duplicates collapse.
 *
 * Factures raised before `period` existed carry none, so they fall back to the
 * convention they were built with: one scolarité line meant the entry month, two
 * meant the entry month and the année's end. That keeps every existing dossier
 * valuing its months exactly as it did.
 */
function prepaidPeriods(lines, first, yearEnd) {
  // Only the SCOLARITÉ lines name a prepaid month: services are billed on their
  // own and are not part of the "1er + dernier mois" arrangement.
  const scolarite = (lines ?? []).filter(
    (l) => l.serviceId === null && l.label.startsWith('Scolarité')
  );
  const dated = scolarite.filter((l) => l.period);
  if (dated.length) {
    const seen = new Set();
    const out = [];
    for (const l of dated) {
      const m = monthStart(new Date(l.period));
      const t = m.getTime();
      if (t < first.getTime() || t > yearEnd.getTime() || seen.has(t)) continue;
      seen.add(t);
      out.push(m);
    }
    return out;
  }

  // Factures raised before `period` existed carry no month on any line, so they
  // fall back to the convention they were built with: one scolarité line meant
  // the entry month, two meant the entry month and the année's end.
  const legacy = [];
  if (scolarite.length >= 1) legacy.push(first);
  if (scolarite.length >= 2) legacy.push(yearEnd);
  return legacy;
}

/** Is `period` inside a remise's [startPeriod, endPeriod] window? */
function inWindow(remise, period) {
  const t = period.getTime();
  if (remise.startPeriod && monthStart(new Date(remise.startPeriod)).getTime() > t) return false;
  if (remise.endPeriod && monthStart(new Date(remise.endPeriod)).getTime() < t) return false;
  return true;
}

/**
 * One month, priced as a WHOLE and then split between its two échéances.
 *
 * The remises have to be computed on the complete month, not on each side of it:
 * a fixed "200 DH par mois" run separately over the scolarité rows and over the
 * services rows is deducted twice — 200 off each — so a 200 DH remise famille
 * quietly became 400 as soon as the dossier carried a monthly service.
 *
 * Each deduction then follows the side it actually reduced; one reaching both
 * (an untargeted "facture + chaque mois") is split in proportion to what it took
 * from each, the second side taking the rounding remainder so the two shares add
 * up to exactly what was granted.
 *
 * discountPolicy is a routing hint for the calculation, not an EcheanceLine
 * column — it is dropped before the lines are persisted, exactly as on the
 * facture.
 */
function monthParts(template, remises, period) {
  const active = remises.filter((r) => inWindow(r, period));
  const { remises: applied } = computeRemises(template, active);

  const sides = {
    [ECHEANCE_KIND.SCOLARITE]: template.filter(partOf(ECHEANCE_KIND.SCOLARITE)),
    [ECHEANCE_KIND.SERVICES]: template.filter(partOf(ECHEANCE_KIND.SERVICES)),
  };
  const shares = applied.map((r) => ({ remise: r, ...splitRemise(r, sides) }));

  const out = {};
  for (const kind of [ECHEANCE_KIND.SCOLARITE, ECHEANCE_KIND.SERVICES]) {
    const own = sides[kind];
    const cuts = shares.filter((s) => s[kind] > 0);
    out[kind] = {
      lines: [
        ...own.map(({ discountPolicy, monthlyScope, ...l }) => l),
        ...cuts.map((s) => remiseLine({ ...s.remise, amount: s[kind] })),
      ],
      total: round2(
        own.reduce((sum, l) => sum + l.amount, 0) - cuts.reduce((sum, s) => sum + s[kind], 0)
      ),
    };
  }
  return out;
}

/**
 * How much of ONE computed remise landed on each side of the month, split in
 * proportion to the base it reached there.
 */
function splitRemise(remise, sides) {
  const scolarite = remiseBase(sides[ECHEANCE_KIND.SCOLARITE], remise);
  const services = remiseBase(sides[ECHEANCE_KIND.SERVICES], remise);
  if (scolarite <= 0 && services <= 0) {
    return { [ECHEANCE_KIND.SCOLARITE]: 0, [ECHEANCE_KIND.SERVICES]: 0 };
  }
  if (services <= 0) {
    return { [ECHEANCE_KIND.SCOLARITE]: remise.amount, [ECHEANCE_KIND.SERVICES]: 0 };
  }
  if (scolarite <= 0) {
    return { [ECHEANCE_KIND.SCOLARITE]: 0, [ECHEANCE_KIND.SERVICES]: remise.amount };
  }
  const part = round2((remise.amount * scolarite) / (scolarite + services));
  return {
    [ECHEANCE_KIND.SCOLARITE]: part,
    // The remainder, so the two shares are exactly the amount granted.
    [ECHEANCE_KIND.SERVICES]: round2(remise.amount - part),
  };
}

async function assertInscription(scope, inscriptionId) {
  const ins = await prisma.inscription.findUnique({ where: { id: inscriptionId } });
  if (!ins) throw new NotFoundError('Inscription introuvable');
  if (ins.schoolId !== scope) {
    throw new ForbiddenError('Inscription appartient à un autre établissement');
  }
  return ins;
}

/**
 * "ENC-2026-0001" / "FAM-2026-0001", drawn from the atomic per-(école, kind,
 * year) counters in @boti/core.
 *
 * Both used to be derived by counting rows. Deleting an encaissement rewound
 * that count, so the next one was handed a number already on file and the
 * unique index rejected the write — with a delete button on the journal, that
 * was reachable in one click.
 */
const nextEncaissementNumber = (tx, schoolId) =>
  nextDocumentNumber(tx, schoolId, 'ENCAISSEMENT');

const nextFamilyRef = (tx, schoolId) => nextDocumentNumber(tx, schoolId, 'FAMILY');
