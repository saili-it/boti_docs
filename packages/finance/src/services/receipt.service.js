import { prisma, NotFoundError, ForbiddenError, round2, spreadOverLines } from '@boti/core';
import { INSCRIPTION_PARTY_SELECT, party, inscriptionSearchFilter, paidAtRange } from './party.js';
import { REGLEMENT_STATUS } from '../constants/reglement.js';

/**
 * Les reçus — the documents a parent walks away with.
 *
 * The school issues money-received documents on TWO streams, and a parent does
 * not distinguish them:
 *   - `Receipt` ("REC-…") — raised at signature against the inscription facture
 *     (billing.service.syncReceipt). It is a RUNNING statement: its amount is
 *     re-stated on every instalment, so it always says what the facture has
 *     received in total, not what one payment brought.
 *   - `Encaissement` ("ENC-…" / a shared "FAM-…" for a family payment) — one row
 *     per scolarité collection. THIS is the reçu for the échéancier stream:
 *     it is numbered per école, immutable once written, and names the months it
 *     settled through its allocations.
 *
 * Both are merged into one list here for the same reason the payments journal
 * merges them: "retrouve-moi le reçu de la famille Saili" is one question. The
 * merge deliberately mirrors billingService.listPayments — same party()
 * resolution, same search filter, same date handling — so the two screens can
 * never disagree about who paid what.
 *
 * Nothing in this file writes. A reçu is produced by the collection, never by
 * looking at it.
 */

const RECEIPT_KIND = { FACTURE: 'facture', SCOLARITE: 'scolarite' };

/**
 * Les mois réglés, et CE QUE COUVRE chaque somme.
 *
 * Le document disait « octobre 2026 — 1 900 DH », et le parent n'avait aucun
 * moyen de savoir ce que la somme payait. Pire : un mois porte DEUX échéances,
 * la scolarité et les services, donc le récépissé affichait « octobre 2026 ·
 * octobre 2026 » — deux fois le même mot pour deux choses différentes.
 *
 * Un mois devient donc une ligne, avec le détail de ce qu'elle règle :
 * scolarité, transport, cantine… La remise y figure aussi, en négatif, parce
 * qu'un parent qui en bénéficie doit la voir sur le papier qu'il emporte.
 *
 * PRO-RATA quand le règlement est partiel : `spreadOverLines` répartit la somme
 * reçue sur les lignes du mois plutôt que de solder la scolarité en premier.
 * Un parent qui donne 500 sur un mois de 1 000 n'a pas choisi de payer l'école
 * et pas le transport — il a donné ce qu'il avait. C'est la même fonction, et
 * les mêmes tests, que la ventilation des rapports par service.
 */
function monthsOf(allocations) {
  const byMonth = new Map();

  for (const a of allocations ?? []) {
    const e = a.echeance;
    if (!e?.label) continue;
    const key = e.period ? new Date(e.period).getTime() : e.label;
    if (!byMonth.has(key)) {
      byMonth.set(key, { label: e.label, period: e.period ?? null, amount: 0, parts: new Map() });
    }
    const m = byMonth.get(key);
    m.amount = round2(m.amount + Number(a.amount));

    // Ce que cette imputation règle, ligne à ligne.
    const shares = spreadOverLines(Number(a.amount), e.lines ?? []);
    for (const s of shares) {
      const label = s.label || (e.kind === 'services' ? 'Services' : 'Scolarité');
      m.parts.set(label, round2((m.parts.get(label) ?? 0) + s.amount));
    }
    // Aucune ligne détaillée (échéance ancienne) : au moins dire la nature.
    if (!shares.length) {
      const label = e.kind === 'services' ? 'Services' : 'Scolarité';
      m.parts.set(label, round2((m.parts.get(label) ?? 0) + Number(a.amount)));
    }
  }

  return [...byMonth.values()]
    .sort((a, b) => new Date(a.period ?? 0) - new Date(b.period ?? 0))
    .map((m) => ({
      label: m.label,
      amount: m.amount,
      parts: [...m.parts.entries()]
        .map(([label, amount]) => ({ label, amount }))
        // La scolarité d'abord, puis les services par montant décroissant :
        // l'ordre dans lequel un parent lit sa facture.
        .sort((x, y) =>
          (x.label === 'Scolarité' ? -1 : 0) - (y.label === 'Scolarité' ? -1 : 0)
          || y.amount - x.amount),
    }));
}

/** The école's identity block, printed at the top of every reçu. */
const SCHOOL_HEADER = {
  id: true,
  name: true,
  nAutorisation: true,
  address: true,
  ville: true,
  phone: true,
  email: true,
  logo: true,
};

export const receiptService = {
  /**
   * Every reçu of the école, most recent first, both streams merged.
   *
   * `kind` narrows to one stream. `q` searches the élève or the parent, and the
   * NUMBER — a clerk holding a paper reçu has the number and nothing else,
   * which is the whole point of this screen.
   */
  async list(scope, { from, to, method, q, kind, inscriptionId } = {}) {
    const inscriptionFilter = inscriptionSearchFilter(q);
    const dateFilter = paidAtRange(from, to);
    const search = q?.trim();
    // The date range applies to `issuedAt` on a Receipt and to `paidAt` on an
    // Encaissement — the same idea under two column names.
    const issuedFilter = dateFilter.paidAt ? { issuedAt: dateFilter.paidAt } : {};

    const wantFacture = !kind || kind === RECEIPT_KIND.FACTURE;
    const wantScolarite = !kind || kind === RECEIPT_KIND.SCOLARITE;

    const [receipts, encaissements] = await Promise.all([
      wantFacture
        ? prisma.receipt.findMany({
            where: {
              schoolId: scope,
              ...issuedFilter,
              // A REC has no method of its own — it covers every instalment of
              // the facture — so a method filter excludes this stream entirely.
              ...(method ? { id: '__none__' } : {}),
              ...(search || inscriptionId
                ? {
                    OR: [
                      ...(search ? [{ number: { contains: search, mode: 'insensitive' } }] : []),
                      {
                        facture: {
                          inscription: {
                            ...(inscriptionId ? { id: inscriptionId } : {}),
                            ...(inscriptionFilter && !inscriptionId ? inscriptionFilter : {}),
                          },
                        },
                      },
                    ],
                  }
                : {}),
            },
            orderBy: { issuedAt: 'desc' },
            include: {
              facture: {
                select: {
                  id: true,
                  number: true,
                  totalAmount: true,
                  paidAmount: true,
                  inscription: { select: INSCRIPTION_PARTY_SELECT },
                },
              },
            },
          })
        : [],
      wantScolarite
        ? prisma.encaissement.findMany({
            where: {
              schoolId: scope,
              ...dateFilter,
              ...(method ? { method } : {}),
              ...(inscriptionId ? { inscriptionId } : {}),
              ...(search && !inscriptionId
                ? {
                    OR: [
                      { number: { contains: search, mode: 'insensitive' } },
                      { familyRef: { contains: search, mode: 'insensitive' } },
                      ...(inscriptionFilter ? [{ inscription: inscriptionFilter }] : []),
                    ],
                  }
                : {}),
            },
            orderBy: { paidAt: 'desc' },
            include: {
              inscription: { select: INSCRIPTION_PARTY_SELECT },
              allocations: { include: { echeance: { select: { label: true } } } },
            },
          })
        : [],
    ]);

    const rows = [
      ...receipts.map((r) => ({
        id: r.id,
        kind: RECEIPT_KIND.FACTURE,
        number: r.number,
        issuedAt: r.issuedAt,
        amount: Number(r.amount),
        method: null,
        reference: null,
        familyRef: null,
        detail: `Facture ${r.facture?.number ?? ''}`.trim(),
        ...party(r.facture?.inscription),
      })),
      ...encaissements.map((e) => ({
        id: e.id,
        kind: RECEIPT_KIND.SCOLARITE,
        number: e.number,
        issuedAt: e.paidAt,
        amount: Number(e.amount),
        method: e.method,
        reference: e.reference,
        familyRef: e.familyRef,
        // UN MOIS, UNE FOIS. Un même mois porte plusieurs échéances — la
        // scolarité et chaque service — donc autant d'imputations. Concaténées
        // telles quelles, elles écrivaient « octobre 2026 · octobre 2026 ·
        // novembre 2026 · novembre 2026 … » : la colonne devenait un mur qu'on
        // cesse de lire, alors qu'elle répond à « quels mois ce reçu couvre-t-il ».
        // Le journal dédoublonne déjà de son côté ; les deux écrans disaient donc
        // deux choses différentes du même encaissement.
        detail:
          [...new Set(
            (e.allocations ?? []).map((a) => a.echeance?.label).filter(Boolean)
          )].join(' · ') || 'Scolarité',
        ...party(e.inscription),
      })),
    ].sort(
      (a, b) =>
        new Date(b.issuedAt) - new Date(a.issuedAt) || String(a.id).localeCompare(String(b.id))
    );

    return {
      receipts: rows,
      count: rows.length,
      total: round2(rows.reduce((s, r) => s + r.amount, 0)),
    };
  },

  /**
   * One reçu, with everything needed to print it.
   *
   * A FAMILY payment returns every sibling row under the same `familyRef`: the
   * parent handed over one sum at the desk, so they get one document listing
   * each child — not one slip per child, which is what the storage happens to
   * look like (see Encaissement.familyRef).
   */
  async getForPrint(scope, kind, id) {
    const school = await prisma.school.findUnique({ where: { id: scope }, select: SCHOOL_HEADER });

    if (kind === RECEIPT_KIND.FACTURE) {
      const r = await prisma.receipt.findUnique({
        where: { id },
        include: {
          facture: {
            select: {
              id: true,
              number: true,
              totalAmount: true,
              paidAmount: true,
              lines: { select: { label: true, amount: true } },
              payments: { orderBy: { paidAt: 'asc' } },
              inscription: {
                select: { ...INSCRIPTION_PARTY_SELECT, level: { select: { labelFr: true } } },
              },
            },
          },
        },
      });
      if (!r) throw new NotFoundError('Reçu introuvable');
      if (r.schoolId !== scope) throw new ForbiddenError('Reçu appartient à un autre établissement');

      const ins = r.facture?.inscription;
      return {
        kind,
        school,
        number: r.number,
        issuedAt: r.issuedAt,
        amount: Number(r.amount),
        ...party(ins),
        level: ins?.level?.labelFr ?? null,
        title: "Reçu — frais d'inscription",
        factureNumber: r.facture?.number ?? null,
        // The reçu re-states the whole facture, so it prints its lines and the
        // instalments received against it.
        lines: (r.facture?.lines ?? []).map((l) => ({
          label: l.label,
          amount: Number(l.amount),
        })),
        payments: (r.facture?.payments ?? []).map((p) => ({
          paidAt: p.paidAt,
          amount: Number(p.amount),
          method: p.method,
          reference: p.reference,
        })),
        factureTotal: Number(r.facture?.totalAmount ?? 0),
        facturePaid: Number(r.facture?.paidAmount ?? 0),
        children: [],
      };
    }

    const enc = await prisma.encaissement.findUnique({
      where: { id },
      include: {
        inscription: {
          select: { ...INSCRIPTION_PARTY_SELECT, level: { select: { labelFr: true } } },
        },
        allocations: {
          include: {
            echeance: {
              select: {
                label: true,
                period: true,
                kind: true,
                amount: true,
                lines: { select: { label: true, amount: true, serviceId: true } },
              },
            },
          },
        },
      },
    });
    if (!enc) throw new NotFoundError('Reçu introuvable');
    if (enc.schoolId !== scope) throw new ForbiddenError('Reçu appartient à un autre établissement');

    // One desk payment, however many children it was split across.
    const siblings = enc.familyRef
      ? await prisma.encaissement.findMany({
          where: { schoolId: scope, familyRef: enc.familyRef },
          orderBy: { number: 'asc' },
          include: {
            inscription: {
              select: { ...INSCRIPTION_PARTY_SELECT, level: { select: { labelFr: true } } },
            },
            allocations: {
              include: {
                echeance: {
                  select: {
                    label: true,
                    period: true,
                    kind: true,
                    amount: true,
                    // CE QUE LE PARENT PAIE, ligne à ligne : la scolarité et
                    // chaque service (transport, cantine…), avec les remises en
                    // négatif. Sans elles, le document dit « octobre 2026 —
                    // 1 900 DH » et le parent n'a aucun moyen de savoir ce que
                    // couvre la somme.
                    lines: { select: { label: true, amount: true, serviceId: true } },
                  },
                },
              },
            },
          },
        })
      : [enc];

    const children = siblings.map((s) => ({
      ...party(s.inscription),
      level: s.inscription?.level?.labelFr ?? null,
      number: s.number,
      amount: Number(s.amount),
      months: monthsOf(s.allocations),
    }));

    return {
      kind,
      school,
      number: enc.familyRef ?? enc.number,
      issuedAt: enc.paidAt,
      // A family reçu is worth what the parent actually handed over.
      amount: round2(children.reduce((s, c) => s + c.amount, 0)),
      ...party(enc.inscription),
      level: enc.inscription?.level?.labelFr ?? null,
      // Un chèque en attente donne un RÉCÉPISSÉ, pas un reçu : l'école accuse
      // réception d'un papier, elle ne certifie pas un encaissement. Le mot
      // change, et le document porte la mention — remettre un « reçu » pour un
      // chèque non présenté, c'est écrire noir sur blanc quelque chose de faux.
      status: enc.status,
      title:
        enc.status === REGLEMENT_STATUS.PENDING
          ? `Récépissé — scolarité${enc.familyRef ? ' (famille)' : ''}`
          : `Reçu — scolarité${enc.familyRef ? ' (famille)' : ''}`,
      cancelReason: enc.cancelReason ?? null,
      method: enc.method,
      reference: enc.reference,
      note: enc.note,
      familyRef: enc.familyRef,
      children,
      lines: [],
      payments: [],
    };
  },
};

export { RECEIPT_KIND };
