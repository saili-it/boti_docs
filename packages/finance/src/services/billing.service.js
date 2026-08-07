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
import { INSCRIPTION_PARTY_SELECT, party, inscriptionSearchFilter, paidAtRange } from './party.js';
import { refreshFactureCaches, syncReceipt, stillOwed } from './caches.js';
import { REGLEMENT_STATUS, initialStatus } from '../constants/reglement.js';

// syncReceipt a déménagé dans caches.js, avec le reste de l'arithmétique de
// solde. Ré-exporté ici : c'est par ce chemin que l'échéancier l'importait.
export { syncReceipt };

/**
 * The lines a facture is made of, and what it comes to.
 *
 * Shared by generateFacture (first issue) and repriceFacture (a remise granted
 * afterwards). Two copies of this would be two prices for the same dossier —
 * the composition is exactly what a remise changes, so it has to be computed
 * one way.
 *
 * `granted` is the dossier's remises, already resolved and persisted; this
 * function never grants anything.
 */
async function composeFactureLines(scope, ins, { serviceIds = [], tuitionPeriods, tuitionMonths = 2, granted = [] }) {
  const tarifs = await prisma.grilleTarif.findMany({
    where: { schoolId: scope, levelId: ins.levelId },
    include: {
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

  const tuitionLines = await buildTuitionLines(
    scope,
    ins.levelId,
    ins.academicYearId,
    { periods: tuitionPeriods, tuitionMonths },
    ins.entryDate
  );

  const lines = [];
  // One-off services first, then the monthly ones billed as the first month's
  // instalment, then the scolarité of each prepaid month — the order the
  // facture reads in.
  for (const r of retained.filter((s) => s.frequency !== 'mensuel')) {
    lines.push({
      serviceId: r.serviceId,
      label: r.name,
      amount: r.price,
      obligatoire: r.obligatoire,
      discountPolicy: r.discountPolicy,
    });
  }
  for (const r of retained.filter((s) => s.frequency === 'mensuel')) {
    lines.push({
      serviceId: r.serviceId,
      label: r.name,
      amount: r.price,
      obligatoire: r.obligatoire,
      discountPolicy: r.discountPolicy,
    });
  }
  lines.push(
    ...tuitionLines.map((l) => ({
      ...l,
      discountPolicy: TUITION_DISCOUNT_POLICY,
      monthlyScope: true,
    }))
  );

  const servicesTotal = lines.reduce((sum, l) => sum + (l.amount || 0), 0);
  const { remises } = computeRemises(lines, remiseService.toComputation(granted));
  for (const r of remises) lines.push({ ...remiseLine(r), obligatoire: false });

  return {
    lines,
    retained,
    totalAmount: round2(servicesTotal - remises.reduce((s, r) => s + r.amount, 0)),
  };
}

/**
 * Un paiement famille, regroupé — parce que c'est UN geste.
 *
 * Le parent tend un chèque au comptoir ; la base en fait un Encaissement PAR
 * ENFANT, parce qu'une échéance appartient à un dossier et que chaque solde
 * doit rester juste. C'est une contrainte de stockage, pas ce qui s'est passé :
 * le journal montrait quatre lignes de 1 700, 1 530, 180 et 1 200 là où le
 * comptable cherchait un chèque de 4 610, et aucune des quatre ne portait le
 * numéro inscrit sur le reçu remis au parent.
 *
 * Le regroupement est donc la vérité, et `familyRef` est ce qui le permet.
 *
 * SAUF si les parts ont divergé. Une seule ligne ne peut pas dire honnêtement
 * « validé » et « annulé » à la fois, et un total qui mélange les deux serait
 * faux. Dans ce cas — rare, il faudrait avoir agi part par part — les lignes
 * restent séparées : mieux vaut quatre lignes exactes qu'une ligne commode.
 */
function groupFamilies(encaissements) {
  const groups = [];
  const byRef = new Map();

  for (const e of encaissements) {
    if (!e.familyRef) {
      groups.push({ familyRef: null, rows: [e] });
      continue;
    }
    if (!byRef.has(e.familyRef)) {
      const g = { familyRef: e.familyRef, rows: [] };
      byRef.set(e.familyRef, g);
      groups.push(g);
    }
    byRef.get(e.familyRef).rows.push(e);
  }

  return groups.flatMap((g) => {
    if (g.rows.length < 2) return [g];
    const states = new Set(g.rows.map((r) => r.status));
    return states.size === 1 ? [g] : g.rows.map((r) => ({ familyRef: null, rows: [r] }));
  });
}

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
  async listPayments(scope, { from, to, method, q, status, levelId, academicYearId } = {}) {
    // Search by student (inscription name) OR parent (contact snapshot or the
    // linked prospect's name/phone).
    const inscriptionFilter = inscriptionSearchFilter(q);

    // The journal answers "what money came in?", so it covers BOTH streams:
    // facture instalments (the inscription commande) and scolarité encaissements
    // (the échéancier). They are separate tables, merged here so the filters,
    // the total and the per-method breakdown all cover everything.
    const INSCRIPTION_SELECT = {
      ...INSCRIPTION_PARTY_SELECT,
      matricule: true,
      // Pas de colonne « Massar » : le numéro national de l'élève n'existe nulle
      // part dans le modèle (seuls le niveau et la classe portent un libellé
      // Massar). Afficher une colonne vide serait pire que ne pas l'afficher.
      level: { select: { id: true, labelFr: true } },
      academicYear: { select: { id: true, label: true } },
    };
    const dateFilter = paidAtRange(from, to);
    // Le dossier : niveau et année, que l'écran propose en filtres.
    const insWhere = {
      ...(inscriptionFilter ?? {}),
      ...(levelId ? { levelId } : {}),
      ...(academicYearId ? { academicYearId } : {}),
    };
    const hasInsFilter = Object.keys(insWhere).length > 0;

    const [payments, encaissements] = await Promise.all([
      prisma.payment.findMany({
        where: {
          facture: {
            schoolId: scope,
            ...(hasInsFilter ? { inscription: insWhere } : {}),
          },
          ...dateFilter,
          ...(method ? { method } : {}),
          ...(status ? { status } : {}),
        },
        orderBy: { paidAt: 'desc' },
        include: {
          facture: { select: { number: true, inscription: { select: INSCRIPTION_SELECT } } },
        },
      }),
      prisma.encaissement.findMany({
        where: {
          schoolId: scope,
          ...(hasInsFilter ? { inscription: insWhere } : {}),
          ...dateFilter,
          ...(method ? { method } : {}),
          ...(status ? { status } : {}),
        },
        orderBy: { paidAt: 'desc' },
        include: {
          inscription: { select: INSCRIPTION_SELECT },
          allocations: { include: { echeance: { select: { label: true } } } },
        },
      }),
    ]);

    /** Ce qu'un dossier apporte à sa ligne de journal. */
    const dossier = (ins) => ({
      ...party(ins),
      matricule: ins?.matricule ?? null,
      level: ins?.level?.labelFr ?? null,
      promotion: ins?.academicYear?.label ?? null,
    });

    /** Ce que le cycle de vie d'un règlement ajoute à sa ligne. */
    const lifecycle = (r) => ({
      status: r.status,
      recordedAt: r.createdAt,
      recordedByLabel: r.recordedByLabel ?? null,
      validatedAt: r.validatedAt ?? null,
      validatedByLabel: r.validatedByLabel ?? null,
      cancelledAt: r.cancelledAt ?? null,
      cancelledByLabel: r.cancelledByLabel ?? null,
      cancelReason: r.cancelReason ?? null,
    });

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
        ...dossier(p.facture?.inscription),
        ...lifecycle(p),
      })),
      ...groupFamilies(encaissements).map((g) => {
        // Une famille réglée en une fois : une seule ligne, celle du geste.
        const e = g.rows[0];
        const many = g.rows.length > 1;
        const months = [
          ...new Set(
            g.rows.flatMap((r) => (r.allocations ?? []).map((a) => a.echeance?.label)).filter(Boolean)
          ),
        ];
        return {
          id: e.id,
          // 'famille' se valide et s'annule d'un seul geste, comme il a été saisi.
          kind: many ? 'famille' : 'scolarite',
          familyRef: g.familyRef,
          // Les identifiants sous-jacents, pour qui aurait besoin du détail.
          parts: g.rows.map((r) => ({ id: r.id, number: r.number, amount: Number(r.amount) })),
          childCount: g.rows.length,
          paidAt: e.paidAt,
          amount: round2(g.rows.reduce((s, r) => s + Number(r.amount), 0)),
          method: e.method,
          reference: e.reference,
          note: e.note,
          factureNumber: null,
          // Le numéro famille EST le numéro du reçu — c'est celui qui figure sur
          // le document remis au parent.
          label: many ? g.familyRef : e.number,
          detail: months.join(' · ') || 'Scolarité',
          ...dossier(e.inscription),
          // Les enfants concernés, tels qu'on les lit sur une ligne.
          student: g.rows
            .map((r) => party(r.inscription).student)
            .filter(Boolean)
            .join(', '),
          matricule: g.rows.map((r) => r.inscription?.matricule).filter(Boolean).join(', ') || null,
          ...lifecycle(e),
        };
      }),
      // `id` départage : plusieurs règlements portent la même date de paiement
      // (une journée de comptoir en produit des dizaines), et un tri instable
      // ferait sauter des lignes d'une page à l'autre.
    ].sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt) || String(a.id).localeCompare(String(b.id)));

    /**
     * Les totaux, ventilés par état.
     *
     * Un règlement annulé reste au journal — c'est le sujet même de l'écran —
     * mais il ne doit compter dans aucune recette. Il est donc porté en NÉGATIF
     * dans sa propre colonne, à côté de ce qui est réellement encaissé et de ce
     * qui attend encore d'être constaté en banque. Trois colonnes plutôt qu'un
     * total unique : « 427 750 » ne dit pas si les 35 600 de chèques annulés
     * sont dedans ou non, et c'est exactement la question qu'on pose au
     * comptable en fin de mois.
     */
    const empty = () => ({ regle: 0, attente: 0, annule: 0, total: 0 });
    const bucketOf = (r) =>
      r.status === REGLEMENT_STATUS.CANCELLED
        ? 'annule'
        : r.status === REGLEMENT_STATUS.PENDING
          ? 'attente'
          : 'regle';

    const byMethod = {};
    const totals = empty();
    for (const r of rows) {
      const bucket = bucketOf(r);
      // Une annulation est comptée en négatif : c'est ce que le récapitulatif
      // doit soustraire pour retomber sur l'argent réellement entré.
      const signed = bucket === 'annule' ? -r.amount : r.amount;
      byMethod[r.method] ??= empty();
      byMethod[r.method][bucket] = round2(byMethod[r.method][bucket] + signed);
      totals[bucket] = round2(totals[bucket] + signed);
    }
    // Le total d'une ligne = ce qui est acquis, annulations déduites. Les
    // règlements en attente n'y figurent pas : ce n'est pas encore de l'argent.
    for (const m of Object.values(byMethod)) m.total = round2(m.regle + m.annule);
    totals.total = round2(totals.regle + totals.annule);

    return {
      payments: rows,
      // `total` garde son sens historique — l'argent acquis — pour les écrans
      // qui l'affichent déjà.
      total: totals.total,
      count: rows.length,
      byMethod,
      totals,
    };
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

    // The remises picked on this screen replace whatever the dossier carried;
    // sending nothing keeps what reception already granted, so a remise agreed
    // with the parent cannot silently vanish at facture time. Either way the
    // values are re-read from the catalogue — never trusted from the client.
    const granted = discounts
      ? await remiseService.set(scope, inscriptionId, discounts, { canDiscountAdmin })
      : await remiseService.list(inscriptionId);

    // Services (obligatoires + chosen optionnels), the months collected up
    // front, and one NEGATIVE line per remise — see composeFactureLines, which
    // repriceFacture reuses so a re-priced facture cannot differ from the one
    // that would have been issued with the same remises.
    const { lines, retained, totalAmount } = await composeFactureLines(scope, ins, {
      serviceIds,
      tuitionPeriods,
      tuitionMonths,
      granted,
    });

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
   * Re-price an ISSUED facture from the dossier's current remises.
   *
   * Why this exists: `PUT /inscription/:id/remises` re-prices the ÉCHÉANCIER
   * (applyDiscounts) and nothing else, and `generateFacture` refuses to run
   * twice. So a remise scoped to the facture, granted after validation, used to
   * have NO effect at all — the clerk granted it, the screen listed it, and the
   * amount owed did not move. The interface asserted something the system did
   * not do, which on money is worse than a missing feature.
   *
   * Only an UNTOUCHED facture is re-priced: no payment received, no reçu issued,
   * not signed. Past that point the document has been handed to a parent and
   * partly settled, and rewriting it would move a balance finance has already
   * collected against — the same reasoning that confines applyDiscounts to
   * months carrying no money. That case needs an avoir, not a rewrite.
   *
   * @returns {{repriced: boolean, reason?: string, before?: number, after?: number}}
   */
  async repriceFacture(scope, inscriptionId) {
    const facture = await prisma.facture.findUnique({
      where: { inscriptionId },
      include: { lines: true, receipt: true, inscription: { select: { academicYearId: true, levelId: true, entryDate: true, schoolId: true } } },
    });
    if (!facture) return { repriced: false, reason: 'no_facture' };
    if (facture.schoolId !== scope) {
      throw new ForbiddenError('Facture appartient à un autre établissement');
    }
    if (Number(facture.paidAmount) > 0.001) return { repriced: false, reason: 'paid' };
    // Un avoir déjà imputé compte autant qu'un paiement : re-tarifer effacerait
    // une créance que la comptabilité a passée en perte sur l'ancien montant.
    if (Number(facture.creditAmount ?? 0) > 0.001) return { repriced: false, reason: 'credited' };
    if (facture.receipt || facture.status === FACTURE_STATUS.SIGNED) {
      return { repriced: false, reason: 'signed' };
    }
    await assertYearWritable(facture.inscription?.academicYearId, scope);

    const ins = facture.inscription;
    // What the dossier is billed for, as generateFacture attached it.
    const chosen = await prisma.inscriptionService.findMany({
      where: { inscriptionId },
      select: { serviceId: true },
    });
    // Which months this facture prepaid — read off the lines that name one, so
    // re-pricing never silently changes WHICH months were collected up front.
    const periods = facture.lines.map((l) => l.period).filter(Boolean);

    const { lines, totalAmount } = await composeFactureLines(scope, ins, {
      serviceIds: chosen.map((c) => c.serviceId),
      tuitionPeriods: periods.length ? periods : undefined,
      granted: await remiseService.list(inscriptionId),
    });

    const before = Number(facture.totalAmount);
    if (Math.abs(before - totalAmount) < 0.001) {
      return { repriced: false, reason: 'unchanged', before, after: totalAmount };
    }

    await prisma.$transaction([
      prisma.factureLine.deleteMany({ where: { factureId: facture.id } }),
      prisma.facture.update({
        where: { id: facture.id },
        data: {
          totalAmount,
          // Nothing has been received, so the status returns to its opening
          // state rather than being derived from a paidAmount of zero.
          status: FACTURE_STATUS.UNPAID,
          lines: { create: lines.map(({ discountPolicy, monthlyScope, ...l }) => l) },
        },
      }),
    ]);

    return { repriced: true, before, after: totalAmount };
  },

  /**
   * Record one installment against a facture. Recomputes paidAmount and the
   * status (unpaid -> partial -> paid). Cannot pay a signed facture or overpay.
   */
  async addPayment(scope, factureId, data, actor = {}) {
    const facture = await this.getFacture(scope, factureId);
    // A signed facture may still receive payments: signing no longer requires
    // full payment (the élève is created whatever the parent has paid), so the
    // remaining balance has to stay collectable afterwards. Only overpaying is
    // refused, below.
    await assertYearWritable(facture.inscription?.academicYearId, scope);
    const amount = round2(data.amount);
    if (amount <= 0) throw new BadRequestError('Le montant du paiement doit être positif');

    // Ce qui reste vraiment à réclamer déduit aussi les chèques en attente :
    // une somme déjà réservée par un règlement non validé n'est pas encaissable
    // une seconde fois.
    const balance = stillOwed(facture);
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
        select: {
          totalAmount: true, paidAmount: true, creditAmount: true, pendingAmount: true,
        },
      });
      const freshBalance = stillOwed(fresh);
      if (amount > freshBalance + 0.001) {
        throw new ConflictError(
          `La facture a été réglée entre-temps (il ne reste que ${freshBalance} DH). Rechargez.`
        );
      }

      // Espèces et carte : acquises au comptoir. Chèque et virement :
      // enregistrés, en attente que l'administration les constate en banque.
      const status = initialStatus(data.method ?? 'cash');
      await tx.payment.create({
        data: {
          factureId,
          amount,
          method: data.method ?? 'cash',
          reference: data.reference ?? null,
          paidAt: data.paidAt ?? new Date(),
          note: data.note ?? null,
          status,
          validatedAt: status === REGLEMENT_STATUS.VALIDATED ? (data.paidAt ?? new Date()) : null,
          recordedById: actor.userId ?? null,
          recordedByLabel: actor.label ?? null,
        },
      });

      // Les caches se recalculent depuis les lignes : c'est ce qui permet aux
      // trois états de coexister sans qu'une transition oubliée laisse un solde
      // faux, et ce qui garde le reçu aligné sur l'argent réellement encaissé.
      await refreshFactureCaches(tx, factureId);
      return tx.facture.findUnique({ where: { id: factureId }, include: FACTURE_INCLUDE });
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
      await refreshFactureCaches(tx, payment.factureId);
      return tx.facture.findUnique({ where: { id: payment.factureId }, include: FACTURE_INCLUDE });
    });
  },

};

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
