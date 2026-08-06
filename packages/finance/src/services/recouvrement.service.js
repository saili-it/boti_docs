import { prisma, NotFoundError, ForbiddenError, BadRequestError, round2 } from '@boti/core';
import { INSCRIPTION_PARTY_SELECT, party, inscriptionSearchFilter } from './party.js';
import { SETTLEABLE } from './echeancier.service.js';

/**
 * Recouvrement — qui doit encore, et ce qu'on a fait pour l'obtenir.
 *
 * The worklist is COMPUTED on every call, never stored. Two sources per
 * dossier: what the inscription facture still owes, and the échéances still
 * settleable whose month has come. A stored "en recouvrement" flag would be a
 * second source of truth about money that every payment, every re-pricing and
 * every avoir would have to keep in sync — the thing the échéancier is careful
 * not to create.
 *
 * The log, on the other hand, is real data: what a human did, when, and how it
 * went. Nothing derives it.
 */

/**
 * The first day of the month `asOf` falls in, UTC-pinned.
 *
 * The cut-off matters more than it looks: `echeancierService.ensure` generates
 * EVERY month of the année up front, so without it the entire école is in
 * arrears from the first day of September for the whole year to come.
 */
function monthStart(d) {
  const x = new Date(d);
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1));
}

/** A month is late once its own month has started, plus an optional grace. */
function dueBefore({ asOf, graceDays = 0 } = {}) {
  const base = asOf ? new Date(asOf) : new Date();
  // The grace is applied to TODAY, not to the month: "5 days into the month"
  // means we only start chasing on the 6th.
  base.setDate(base.getDate() - Number(graceDays || 0));
  return monthStart(base);
}

export const recouvrementService = {
  /**
   * Who owes, oldest debt first.
   *
   * Three queries then a join in JS — the same shape billingService.listPayments
   * uses. Paginated from the first day: this is the only finance screen that
   * scans the whole école.
   */
  async arrears(scope, { q, levelId, academicYearId, asOf, graceDays = 0, minAmount, take = 50, skip = 0 } = {}) {
    const cutoff = dueBefore({ asOf, graceDays });
    const inscriptionFilter = inscriptionSearchFilter(q);
    const insWhere = {
      schoolId: scope,
      ...(levelId ? { levelId } : {}),
      ...(academicYearId ? { academicYearId } : {}),
      ...(inscriptionFilter ?? {}),
    };

    const [factures, echeances] = await Promise.all([
      // The inscription commande. No status filter: a Facture only exists once
      // generateFacture has run, so every row is already a real claim — there
      // is no draft state to exclude (FACTURE_STATUS is unpaid|partial|paid|
      // signed). A signed one can still owe money: signing stopped requiring
      // full payment.
      prisma.facture.findMany({
        where: { schoolId: scope, inscription: insWhere },
        select: { inscriptionId: true, totalAmount: true, paidAmount: true, number: true },
      }),
      // The months. `SETTLEABLE` excludes those prepaid on the facture — chasing
      // one would bill a family for something they have already paid.
      prisma.echeance.findMany({
        where: {
          schoolId: scope,
          status: { in: [...SETTLEABLE] },
          period: { lte: cutoff },
          inscription: insWhere,
        },
        select: { inscriptionId: true, period: true, amount: true, paidAmount: true },
        orderBy: { period: 'asc' },
      }),
    ]);

    const byDossier = new Map();
    const touch = (id) => {
      if (!byDossier.has(id)) {
        byDossier.set(id, {
          inscriptionId: id,
          factureRest: 0,
          echeanceRest: 0,
          oldestDuePeriod: null,
          latePeriods: new Set(),
        });
      }
      return byDossier.get(id);
    };

    for (const f of factures) {
      const rest = round2(Number(f.totalAmount) - Number(f.paidAmount));
      if (rest <= 0.01) continue;
      const row = touch(f.inscriptionId);
      row.factureRest = round2(row.factureRest + rest);
      row.factureNumber = f.number;
    }
    for (const e of echeances) {
      const rest = round2(Number(e.amount) - Number(e.paidAmount));
      if (rest <= 0.01) continue;
      const row = touch(e.inscriptionId);
      row.echeanceRest = round2(row.echeanceRest + rest);
      row.latePeriods.add(new Date(e.period).getTime());
      if (!row.oldestDuePeriod || new Date(e.period) < new Date(row.oldestDuePeriod)) {
        row.oldestDuePeriod = e.period;
      }
    }

    let rows = [...byDossier.values()].map((r) => ({
      ...r,
      // Distinct MONTHS, not rows: scolarité and services of the same month are
      // two échéances, so counting rows would say "6 mois de retard" for three.
      monthsLate: r.latePeriods.size,
      totalRest: round2(r.factureRest + r.echeanceRest),
      latePeriods: undefined,
    }));
    if (minAmount) rows = rows.filter((r) => r.totalRest >= Number(minAmount));

    // Oldest debt first, then biggest — the order a clerk would work it.
    rows.sort(
      (a, b) =>
        new Date(a.oldestDuePeriod ?? 0) - new Date(b.oldestDuePeriod ?? 0) ||
        b.totalRest - a.totalRest
    );

    const count = rows.length;
    const totalDue = round2(rows.reduce((s, r) => s + r.totalRest, 0));
    const page = rows.slice(Number(skip), Number(skip) + Number(take));
    const ids = page.map((r) => r.inscriptionId);

    // Who they are, and what was last done about them — only for the page.
    const [dossiers, actions] = await Promise.all([
      prisma.inscription.findMany({
        where: { id: { in: ids } },
        select: {
          ...INSCRIPTION_PARTY_SELECT,
          matricule: true,
          level: { select: { labelFr: true } },
          academicYear: { select: { label: true } },
        },
      }),
      prisma.recouvrementAction.findMany({
        where: { inscriptionId: { in: ids } },
        orderBy: { actedAt: 'desc' },
      }),
    ]);
    const byId = new Map(dossiers.map((d) => [d.id, d]));
    // Prisma has no DISTINCT ON; the rows are already newest-first, so the
    // first one seen per dossier is the latest.
    const lastAction = new Map();
    const actionCount = new Map();
    for (const a of actions) {
      if (!lastAction.has(a.inscriptionId)) lastAction.set(a.inscriptionId, a);
      actionCount.set(a.inscriptionId, (actionCount.get(a.inscriptionId) ?? 0) + 1);
    }

    return {
      arrears: page.map((r) => {
        const d = byId.get(r.inscriptionId);
        const last = lastAction.get(r.inscriptionId) ?? null;
        return {
          ...r,
          ...party(d),
          matricule: d?.matricule ?? null,
          level: d?.level?.labelFr ?? null,
          academicYear: d?.academicYear?.label ?? null,
          lastAction: last && {
            action: last.action,
            result: last.result,
            state: last.state,
            actedAt: last.actedAt,
            collaboratorLabel: last.collaboratorLabel,
            nextActionAt: last.nextActionAt,
          },
          actionsCount: actionCount.get(r.inscriptionId) ?? 0,
        };
      }),
      count,
      totalDue,
      asOf: cutoff,
    };
  },

  /** What one dossier still owes — the figure a relance snapshots. */
  async restFor(scope, inscriptionId, opts = {}) {
    const one = await this.arrears(scope, { ...opts, take: 1000 });
    return one.arrears.find((a) => a.inscriptionId === inscriptionId) ?? null;
  },

  /** The journal, most recent first. */
  async listActions(scope, { q, action, result, state, from, to, inscriptionId, take = 100, skip = 0 } = {}) {
    const actedAt = {};
    if (from) actedAt.gte = from;
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      actedAt.lte = end;
    }
    const inscriptionFilter = inscriptionSearchFilter(q);

    const where = {
      schoolId: scope,
      ...(action ? { action } : {}),
      ...(result ? { result } : {}),
      ...(state ? { state } : {}),
      ...(inscriptionId ? { inscriptionId } : {}),
      ...(Object.keys(actedAt).length ? { actedAt } : {}),
      ...(inscriptionFilter && !inscriptionId ? { inscription: inscriptionFilter } : {}),
    };

    const [rows, count] = await Promise.all([
      prisma.recouvrementAction.findMany({
        where,
        orderBy: { actedAt: 'desc' },
        take: Number(take),
        skip: Number(skip),
        include: {
          inscription: {
            select: { ...INSCRIPTION_PARTY_SELECT, level: { select: { labelFr: true } } },
          },
        },
      }),
      prisma.recouvrementAction.count({ where }),
    ]);

    return {
      actions: rows.map((a) => ({
        ...a,
        amountDue: a.amountDue == null ? null : Number(a.amountDue),
        promisedAmount: a.promisedAmount == null ? null : Number(a.promisedAmount),
        // The snapshot wins: it is what was true when the call was made. The
        // live join is only a fallback for rows written before it existed.
        studentLabel: a.studentLabel ?? party(a.inscription).student,
        parentLabel: a.parentLabel ?? party(a.inscription).parentName,
        level: a.inscription?.level?.labelFr ?? null,
        inscription: undefined,
      })),
      count,
    };
  },

  /**
   * Record a relance.
   *
   * `amountDue` is computed server-side, never taken from the client: it is the
   * figure the log will be read against months later, and a stale number sent
   * from a screen someone left open would quietly falsify it.
   */
  async logAction(scope, inscriptionId, data, actor = {}) {
    const ins = await prisma.inscription.findUnique({
      where: { id: inscriptionId },
      select: { ...INSCRIPTION_PARTY_SELECT, schoolId: true },
    });
    if (!ins) throw new NotFoundError('Dossier introuvable');
    if (ins.schoolId !== scope) {
      throw new ForbiddenError('Dossier appartient à un autre établissement');
    }
    // Deliberately NO assertYearWritable: chasing an arrear from an archived
    // année is legitimate — the debt outlives the year that created it.

    const who = party(ins);
    const rest = await this.restFor(scope, inscriptionId);

    return prisma.recouvrementAction.create({
      data: {
        schoolId: scope,
        inscriptionId,
        action: data.action,
        result: data.result ?? 'injoignable',
        state: data.state ?? 'open',
        period: data.period ?? null,
        amountDue: rest?.totalRest ?? null,
        actedAt: data.actedAt ?? new Date(),
        remark: data.remark ?? null,
        promisedAt: data.promisedAt ?? null,
        promisedAmount: data.promisedAmount ?? null,
        nextActionAt: data.nextActionAt ?? null,
        studentLabel: who.student,
        parentLabel: who.parentName,
        parentPhone: who.parentPhone,
        userId: actor.userId ?? null,
        employeeId: data.employeeId ?? null,
        collaboratorLabel: data.collaboratorLabel ?? actor.label ?? null,
      },
    });
  },

  async updateAction(scope, id, patch) {
    const row = await prisma.recouvrementAction.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Relance introuvable');
    if (row.schoolId !== scope) throw new ForbiddenError('Relance appartient à un autre établissement');
    if (patch.amountDue !== undefined) {
      throw new BadRequestError("Le montant dû est calculé, il ne se modifie pas");
    }
    return prisma.recouvrementAction.update({ where: { id }, data: patch });
  },

  async removeAction(scope, id) {
    const row = await prisma.recouvrementAction.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Relance introuvable');
    if (row.schoolId !== scope) throw new ForbiddenError('Relance appartient à un autre établissement');
    await prisma.recouvrementAction.delete({ where: { id } });
  },

  /** Head-of-screen figures: how much is late, how many dossiers, how stale. */
  async summary(scope, opts = {}) {
    const { arrears, count, totalDue, asOf } = await this.arrears(scope, { ...opts, take: 10000 });
    const openActions = await prisma.recouvrementAction.count({
      where: { schoolId: scope, state: 'open' },
    });
    const neverChased = arrears.filter((a) => a.actionsCount === 0).length;
    const byLevel = {};
    for (const a of arrears) {
      const k = a.level ?? '—';
      byLevel[k] = round2((byLevel[k] ?? 0) + a.totalRest);
    }
    return { count, totalDue, openActions, neverChased, byLevel, asOf };
  },
};
