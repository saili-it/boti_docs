import {
  prisma, NotFoundError, ForbiddenError, BadRequestError, round2, dueBefore,
} from '@boti/core';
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
 * La tolérance de l'école, en jours.
 *
 * `graceDays` reste acceptée en paramètre pour qu'un clerc puisse regarder « et
 * sans tolérance, ça donne quoi ? », mais l'absence de paramètre ne veut plus
 * dire zéro : elle veut dire « la politique de l'établissement ». Sans cela le
 * chiffre d'impayés dépendait de ce que chacun avait laissé dans un menu
 * déroulant, et aucun rapport n'était reproductible d'un poste à l'autre.
 */
async function resolveGrace(scope, graceDays) {
  if (graceDays !== undefined && graceDays !== null && graceDays !== '') {
    return Number(graceDays) || 0;
  }
  const school = await prisma.school.findUnique({
    where: { id: scope },
    select: { paymentGraceDays: true },
  });
  return school?.paymentGraceDays ?? 0;
}

/**
 * Ce que doivent, à l'instant, quelques dossiers nommés.
 *
 * Même arithmétique que `arrears` — reste facture plus mois échus, avoirs
 * déduits — mais ciblée sur une poignée d'identifiants. `arrears` balaie
 * l'école entière ; s'en servir pour un dossier (ce que faisait `restFor`)
 * revenait à lire toute la base pour une ligne.
 */
async function restByInscription(scope, ids) {
  const out = new Map();
  if (!ids.length) return out;
  const cutoff = dueBefore({ graceDays: await resolveGrace(scope) });

  const [factures, echeances] = await Promise.all([
    prisma.facture.findMany({
      where: { schoolId: scope, inscriptionId: { in: ids } },
      select: { inscriptionId: true, totalAmount: true, paidAmount: true, creditAmount: true },
    }),
    prisma.echeance.findMany({
      where: {
        schoolId: scope,
        inscriptionId: { in: ids },
        status: { in: [...SETTLEABLE] },
        period: { lte: cutoff },
      },
      select: { inscriptionId: true, amount: true, paidAmount: true, creditAmount: true },
    }),
  ]);

  const add = (id, n) => {
    if (n > 0.01) out.set(id, round2((out.get(id) ?? 0) + n));
  };
  for (const f of factures) {
    add(f.inscriptionId, round2(Number(f.totalAmount) - Number(f.paidAmount) - Number(f.creditAmount ?? 0)));
  }
  for (const e of echeances) {
    add(e.inscriptionId, round2(Number(e.amount) - Number(e.paidAmount) - Number(e.creditAmount ?? 0)));
  }
  return out;
}

/** Le début et la fin du jour considéré — l'agenda raisonne en journées. */
function dayBounds(asOf) {
  const d = asOf ? new Date(asOf) : new Date();
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  const end = new Date(d);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export const recouvrementService = {
  /** La politique de relance de l'établissement. */
  async getSettings(scope) {
    const school = await prisma.school.findUnique({
      where: { id: scope },
      select: { paymentGraceDays: true },
    });
    if (!school) throw new NotFoundError('Établissement introuvable');
    return { paymentGraceDays: school.paymentGraceDays ?? 0 };
  },

  async updateSettings(scope, { paymentGraceDays }) {
    const school = await prisma.school.update({
      where: { id: scope },
      data: { paymentGraceDays },
      select: { paymentGraceDays: true },
    });
    return { paymentGraceDays: school.paymentGraceDays };
  },

  /**
   * Who owes, oldest debt first.
   *
   * Three queries then a join in JS — the same shape billingService.listPayments
   * uses. Paginated from the first day: this is the only finance screen that
   * scans the whole école.
   */
  async arrears(scope, { q, levelId, academicYearId, asOf, graceDays, minAmount, take = 50, skip = 0 } = {}) {
    const grace = await resolveGrace(scope, graceDays);
    const cutoff = dueBefore({ asOf, graceDays: grace });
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
        select: {
          inscriptionId: true,
          totalAmount: true,
          paidAmount: true,
          // Un avoir efface une créance sans encaissement. Sans lui, une famille
          // exonérée restait dans la liste et se faisait relancer pour une somme
          // que l'école a elle-même annulée.
          creditAmount: true,
          number: true,
        },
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
        select: {
          inscriptionId: true,
          period: true,
          amount: true,
          paidAmount: true,
          creditAmount: true,
        },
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

    // Ce qui reste dû = total − encaissé − crédité. Même échelle que
    // billing.service : un avoir n'est pas un paiement, mais il éteint la
    // créance tout autant.
    for (const f of factures) {
      const rest = round2(
        Number(f.totalAmount) - Number(f.paidAmount) - Number(f.creditAmount ?? 0)
      );
      if (rest <= 0.01) continue;
      const row = touch(f.inscriptionId);
      row.factureRest = round2(row.factureRest + rest);
      row.factureNumber = f.number;
    }
    for (const e of echeances) {
      const rest = round2(
        Number(e.amount) - Number(e.paidAmount) - Number(e.creditAmount ?? 0)
      );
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
        b.totalRest - a.totalRest ||
        // Départage stable : deux dossiers de même ancienneté et de même montant
        // doivent tomber toujours dans le même ordre, sinon la page 2 peut
        // répéter une ligne de la page 1.
        a.inscriptionId.localeCompare(b.inscriptionId)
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
      // La tolérance réellement appliquée, pour que l'écran dise sur quelle
      // règle il compte plutôt que de laisser deviner.
      graceDays: grace,
    };
  },

  /** What one dossier still owes — the figure a relance snapshots. */
  async restFor(scope, inscriptionId) {
    const map = await restByInscription(scope, [inscriptionId]);
    return map.get(inscriptionId) ?? 0;
  },

  /**
   * L'agenda du jour : ce qu'on s'est engagé à faire, et ce qu'on nous avait
   * promis.
   *
   * `nextActionAt` et `promisedAt` étaient écrits par le clerc à chaque appel et
   * relus par personne — le 12, aucun écran ne rappelait « tu devais rappeler
   * les Bennani aujourd'hui ». Deux listes suffisent à les rendre vivants :
   *
   *   - À RAPPELER : les relances ouvertes dont la date de rappel est arrivée.
   *     Y compris celles d'hier et d'avant : une relance oubliée ne doit pas
   *     disparaître le lendemain, sinon l'agenda ment par omission.
   *   - PROMESSES NON TENUES : la date promise est passée et le dossier doit
   *     toujours quelque chose.
   *
   * Chaque ligne porte le reste dû AUJOURD'HUI, pas le montant snapshoté à
   * l'appel : une famille qui a payé entre-temps s'affiche « réglé », et le
   * geste offert devient « clôturer », pas « relancer ».
   */
  async agenda(scope, { asOf, take = 200 } = {}) {
    const { start, end } = dayBounds(asOf);
    const include = {
      inscription: {
        select: { ...INSCRIPTION_PARTY_SELECT, level: { select: { labelFr: true } } },
      },
    };

    const scheduledWhere = {
      schoolId: scope, state: 'open', nextActionAt: { not: null, lte: end },
    };
    const promisedWhere = {
      schoolId: scope,
      state: 'open',
      result: 'promesse',
      // Strictement avant aujourd'hui : une promesse pour ce soir n'est pas
      // encore rompue.
      promisedAt: { not: null, lt: start },
    };

    // Les totaux accompagnent les lignes. Un agenda tronqué en silence est pire
    // qu'un agenda vide : il donne le sentiment d'avoir fini.
    const [scheduled, promised, scheduledTotal, promisedTotal] = await Promise.all([
      prisma.recouvrementAction.findMany({
        where: scheduledWhere,
        orderBy: [{ nextActionAt: 'asc' }, { id: 'asc' }],
        take: Number(take),
        include,
      }),
      prisma.recouvrementAction.findMany({
        where: promisedWhere,
        orderBy: [{ promisedAt: 'asc' }, { id: 'asc' }],
        take: Number(take),
        include,
      }),
      prisma.recouvrementAction.count({ where: scheduledWhere }),
      prisma.recouvrementAction.count({ where: promisedWhere }),
    ]);

    // Le reste dû maintenant, pour les dossiers concernés seulement.
    const ids = [...new Set([...scheduled, ...promised].map((a) => a.inscriptionId))];
    const restById = await restByInscription(scope, ids);

    const decorate = (a) => ({
      ...a,
      amountDue: a.amountDue == null ? null : Number(a.amountDue),
      promisedAmount: a.promisedAmount == null ? null : Number(a.promisedAmount),
      studentLabel: a.studentLabel ?? party(a.inscription).student,
      parentLabel: a.parentLabel ?? party(a.inscription).parentName,
      parentPhone: a.parentPhone ?? party(a.inscription).parentPhone,
      level: a.inscription?.level?.labelFr ?? null,
      // Ce qui reste dû à l'instant, 0 si la famille a réglé depuis.
      totalRest: restById.get(a.inscriptionId) ?? 0,
      inscription: undefined,
    });

    // Une promesse tenue n'est pas une promesse rompue : la famille a payé.
    const broken = promised.map(decorate).filter((a) => a.totalRest > 0.01);

    // Une promesse rompue est plus urgente qu'un rappel programmé, et une même
    // relance porte souvent les deux dates : elle n'apparaît qu'une fois, du
    // côté urgent. Le dédoublonnage se fait sur les promesses RETENUES — sinon
    // une promesse tenue disparaissait des deux listes à la fois, emportant
    // avec elle le rappel que le clerc s'était fixé et qu'il reste à clôturer.
    const brokenIds = new Set(broken.map((a) => a.id));
    const rest = scheduled.filter((a) => !brokenIds.has(a.id)).map(decorate);
    return {
      scheduled: rest,
      broken,
      // Ce que la page ne montre pas. `promisedTotal` compte AVANT le filtre des
      // promesses tenues, donc il majore : l'écran ne s'en sert que pour dire
      // « et d'autres au-delà », jamais pour afficher un nombre exact.
      hiddenScheduled: Math.max(0, scheduledTotal - scheduled.length),
      hiddenBroken: Math.max(0, promisedTotal - promised.length),
      asOf: start,
    };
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
        // Départage par `id` : sans lui, deux relances de la même seconde
        // sortent dans un ordre arbitraire, différent d'une requête à l'autre.
        // Paginer sur un tri non déterministe fait apparaître des lignes deux
        // fois et en escamote d'autres — 120 relances rendaient 70 lignes
        // distinctes sur trois pages.
        orderBy: [{ actedAt: 'desc' }, { id: 'desc' }],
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
        amountDue: rest,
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
