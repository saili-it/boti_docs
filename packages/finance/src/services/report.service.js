import { prisma, round2, spreadOverLines } from '@boti/core';
import { INSCRIPTION_PARTY_SELECT, inscriptionSearchFilter, paidAtRange } from './party.js';
import { expenseService } from './expense.service.js';
import { recouvrementService } from './recouvrement.service.js';

/**
 * Rapports financiers — read-only, nothing here writes.
 *
 * BASE CAISSE. Every figure is money actually received, dated by `paidAt`. A
 * parent who prepays the whole année lands entirely in the month they paid, not
 * spread over the year they bought. That is what a comptable wants and what a
 * bank statement will agree with; the accrual view (droits constatés) is a
 * separate report, `facturation` below, and the screen says which is which.
 *
 * The two money streams are read through ONE function, `collectedRows`, which
 * the payments journal and the receipts list also use. Three copies of "what
 * came in" would disagree within a release or two, and a report that disagrees
 * with the journal is worse than no report.
 */

/** A month key, UTC-pinned so a behind-UTC timezone cannot shift it. */
const monthKey = (d) => {
  const x = new Date(d);
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`;
};

/**
 * Everything received in the range, from both streams, with the lines each
 * payment settled so it can be attributed to services.
 *
 * A Payment settles a FACTURE (its lines are the services + prepaid months); an
 * EcheanceAllocation settles a MONTH (its lines are the scolarité + the monthly
 * services). Neither names a service on its own — see spreadOverLines.
 */
async function collectedRows(scope, { from, to, method, q } = {}) {
  const dateFilter = paidAtRange(from, to);
  const inscriptionFilter = inscriptionSearchFilter(q);
  const insSelect = {
    ...INSCRIPTION_PARTY_SELECT,
    levelId: true,
    level: { select: { labelFr: true } },
    academicYearId: true,
  };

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
      include: {
        facture: {
          select: {
            number: true,
            lines: { select: { serviceId: true, label: true, amount: true } },
            inscription: { select: insSelect },
          },
        },
      },
    }),
    prisma.encaissement.findMany({
      where: {
        schoolId: scope,
        ...(inscriptionFilter ? { inscription: inscriptionFilter } : {}),
        ...dateFilter,
        ...(method ? { method } : {}),
      },
      include: {
        inscription: { select: insSelect },
        allocations: {
          include: {
            echeance: {
              select: {
                label: true,
                period: true,
                lines: { select: { serviceId: true, label: true, amount: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  const rows = [];
  for (const p of payments) {
    const ins = p.facture?.inscription;
    rows.push({
      kind: 'facture',
      paidAt: p.paidAt,
      amount: Number(p.amount),
      method: p.method,
      level: ins?.level?.labelFr ?? '—',
      levelId: ins?.levelId ?? null,
      academicYearId: ins?.academicYearId ?? null,
      // A payment settles the facture as a whole: attribute it over its lines.
      parts: spreadOverLines(Number(p.amount), p.facture?.lines ?? []),
    });
  }
  for (const e of encaissements) {
    const ins = e.inscription;
    // An encaissement can straddle several months; each allocation is settled
    // against ITS month's lines, so the attribution stays honest per month.
    const parts = [];
    for (const a of e.allocations ?? []) {
      parts.push(...spreadOverLines(Number(a.amount), a.echeance?.lines ?? []));
    }
    rows.push({
      kind: 'scolarite',
      paidAt: e.paidAt,
      amount: Number(e.amount),
      method: e.method,
      level: ins?.level?.labelFr ?? '—',
      levelId: ins?.levelId ?? null,
      academicYearId: ins?.academicYearId ?? null,
      // An encaissement with no allocation (shouldn't happen, but the report
      // must not silently lose money) falls back to one unattributed bucket.
      parts: parts.length
        ? parts
        : [{ serviceId: null, label: 'Scolarité', amount: Number(e.amount) }],
    });
  }
  return rows;
}

export const reportService = {
  /**
   * Ce qui est entré, groupé par mois, par service ou par niveau.
   *
   * `groupBy=service` is the one that needs the attribution: the others read a
   * column off the row.
   */
  async revenue(scope, { from, to, method, groupBy = 'periode' } = {}) {
    const rows = await collectedRows(scope, { from, to, method });
    const total = round2(rows.reduce((s, r) => s + r.amount, 0));

    const buckets = new Map();
    const labels = new Map();
    const add = (key, amount, label) => {
      buckets.set(key, round2((buckets.get(key) ?? 0) + amount));
      if (label && !labels.has(key)) labels.set(key, label);
    };

    if (groupBy === 'service') {
      for (const r of rows) {
        for (const p of r.parts) {
          // Bucket on the SERVICE, not the line label. The scolarité of a
          // prepaid month is labelled "Scolarité — juillet 2026" on the
          // facture, so keying on the label split the schooling into one
          // bucket per month — which answers a question nobody asked. A line
          // with no serviceId IS the scolarité, whichever document it came from.
          add(p.serviceId ?? '__scolarite__', p.amount, p.serviceId ? p.label : 'Scolarité');
        }
      }
    } else if (groupBy === 'niveau') {
      for (const r of rows) add(r.level, r.amount, r.level);
    } else {
      for (const r of rows) add(monthKey(r.paidAt), r.amount, monthKey(r.paidAt));
    }

    const groups = [...buckets.entries()]
      .map(([key, amount]) => ({
        key: labels.get(key) ?? key,
        amount,
        share: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
      }))
      // Chronological for months; biggest first for the others, which is how
      // you read a breakdown.
      .sort((a, b) => (groupBy === 'periode' ? a.key.localeCompare(b.key) : b.amount - a.amount));

    // Per method too — it is the one breakdown a caisse is reconciled against.
    const byMethod = {};
    for (const r of rows) byMethod[r.method] = round2((byMethod[r.method] ?? 0) + r.amount);

    return {
      groupBy,
      basis: 'caisse',
      total,
      count: rows.length,
      groups,
      byMethod,
      byStream: {
        facture: round2(rows.filter((r) => r.kind === 'facture').reduce((s, r) => s + r.amount, 0)),
        scolarite: round2(rows.filter((r) => r.kind === 'scolarite').reduce((s, r) => s + r.amount, 0)),
      },
    };
  },

  /**
   * Droits constatés vs encaissé — the direction's report, as opposed to the
   * comptable's. What the école has BILLED for the année, what it has received
   * against it, and what is left.
   */
  async facturation(scope, { academicYearId } = {}) {
    const insWhere = {
      schoolId: scope,
      ...(academicYearId ? { academicYearId } : {}),
    };
    const [factures, echeances] = await Promise.all([
      prisma.facture.aggregate({
        where: { schoolId: scope, inscription: insWhere },
        _sum: { totalAmount: true, paidAmount: true },
        _count: true,
      }),
      prisma.echeance.aggregate({
        where: { schoolId: scope, inscription: insWhere },
        _sum: { amount: true, paidAmount: true },
        _count: true,
      }),
    ]);

    const factureBilled = Number(factures._sum.totalAmount ?? 0);
    const facturePaid = Number(factures._sum.paidAmount ?? 0);
    const echeanceBilled = Number(echeances._sum.amount ?? 0);
    const echeancePaid = Number(echeances._sum.paidAmount ?? 0);

    return {
      facture: {
        billed: round2(factureBilled),
        paid: round2(facturePaid),
        rest: round2(factureBilled - facturePaid),
        count: factures._count,
      },
      echeancier: {
        billed: round2(echeanceBilled),
        paid: round2(echeancePaid),
        rest: round2(echeanceBilled - echeancePaid),
        count: echeances._count,
      },
      // NOT a grand total of the two: the months a facture prepaid are counted
      // on both documents, so adding them would overstate the année. Each
      // document is stated on its own — the same reason the encaissement screen
      // shows the échéancier alone.
      note: 'Les mois réglés d’avance figurent sur les deux documents ; ils ne s’additionnent pas.',
    };
  },

  /** Ce qui reste à recouvrer — le pendant agrégé de la worklist. */
  async impayes(scope, opts = {}) {
    return recouvrementService.summary(scope, opts);
  },

  /**
   * Recettes contre dépenses. Reuses expenseService.summary unchanged — the
   * dépenses side already had its own groupBy and there is no reason for a
   * second one.
   */
  async resultat(scope, { from, to } = {}) {
    const [rev, dep] = await Promise.all([
      this.revenue(scope, { from, to, groupBy: 'periode' }),
      expenseService.summary(scope, { from, to }),
    ]);
    // expenseService.summary hands back Prisma Decimals; the arithmetic and the
    // JSON both want numbers.
    const depenses = round2(Number(dep?.total ?? 0));
    const depensesParCategorie = Object.fromEntries(
      Object.entries(dep?.byCategory ?? {}).map(([k, v]) => [
        k,
        { total: round2(Number(v?.total ?? 0)), count: v?.count ?? 0 },
      ])
    );
    return {
      recettes: rev.total,
      depenses,
      solde: round2(rev.total - depenses),
      parMois: rev.groups,
      depensesParCategorie,
      basis: 'caisse',
    };
  },
};
