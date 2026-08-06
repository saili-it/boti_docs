import { useEffect, useMemo, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from '@/stores/toast.store';
import { groupByParent, parentKey } from './parent';
import { useEcheancier, useCollect } from './finance.api';

export const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
/** What is still owed on a line. */
export const rest = (e) => round2(Number(e.amount) - Number(e.paidAmount));

/**
 * What a month is made of: the scolarité, the services the élève is signed up
 * for that are billed monthly (transport, cantine…), and any remise. Written on
 * every échéance line, so the clerk can tell the parent what they are paying.
 */
export const breakdown = (echeance) =>
  (echeance?.lines || []).map((l) => `${l.label} ${money(l.amount)}`).join(' · ');

/**
 * Which document to hand the parent, from what `POST /collect` wrote.
 *
 * A collection can touch both streams at once — a Payment on the facture and an
 * Encaissement per child. The ENCAISSEMENT is the reçu: it is numbered per
 * école, immutable, and names the months it settled. The facture's Receipt is a
 * running statement that only exists after signature, so it is the fallback,
 * not the first choice.
 */
export function receiptOf(res) {
  const enc = res?.encaissements?.[0];
  if (enc?.id) return { kind: 'scolarite', id: enc.id };
  return null;
}

export const METHODS = [
  { value: 'cash', label: 'Espèces' },
  { value: 'cheque', label: 'Chèque', ref: 'N° du chèque' },
  { value: 'virement', label: 'Virement', ref: 'Référence du virement' },
  { value: 'carte', label: 'Carte', ref: 'N° de transaction' },
];

/**
 * Everything an encaissement needs to be composed and recorded — the state, the
 * allocation preview, and the call that writes it.
 *
 * Shared by the two screens that collect money: the modal opened from a dossier
 * row (EncaissementDialog) and the full-page desk (NouveauPaiementPage). They
 * look nothing alike on purpose — one interrupts, one is a workspace — but they
 * must ALLOCATE identically, because both previews claim to show what the server
 * will write. Keeping the arithmetic here is what makes that claim true; when it
 * lived inside the dialog the page would have been a second, drifting copy.
 *
 * `inscription` fixes the dossier; omitted, the hook offers a picker over every
 * billed dossier of the école. `dossiers` narrows that picker to a set (a
 * family's children). Two or more collectable dossiers in the set unlock FAMILLE
 * mode: one payment spread oldest-month-first across the children, written as
 * one encaissement per child under a shared reference.
 *
 * `standaloneFamily` flips who is searched for. Without it — the modal, opened
 * from a dossier — famille mode is an option that appears once the chosen élève
 * turns out to have siblings. With it — the desk — the clerk says FIRST whether
 * this is an individual or a family payment, and then searches accordingly: an
 * élève for one, a PARENT for the other. That is the real order at a counter:
 * the person handing over the money is the parent, and asking the clerk to name
 * one of the children just to discover the family is backwards.
 */
export function useCollectPlan({ inscription, dossiers, onDone, standaloneFamily = false } = {}) {
  // The dossier being settled: fixed when one was handed in, chosen here if not.
  const picking = !inscription;
  const [pickedId, setPickedId] = useState(inscription?.id ?? '');
  const [search, setSearch] = useState('');
  const inscriptionId = inscription?.id ?? pickedId;

  const [mode, setMode] = useState('eleve'); // 'eleve' | 'famille'
  // The household being settled, when the family is what was searched for.
  const [familyKey, setFamilyKey] = useState('');
  // Children the clerk took OUT of a family payment. Default is everyone in,
  // which is what a parent settling "for both" means.
  const [excluded, setExcluded] = useState(() => new Set());

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  // The lines the clerk ticked. Empty = "no particular line", which fills the
  // oldest ones first.
  const [picked, setPicked] = useState(() => new Set());

  // Fetched unless the caller already handed over the set to work with: the
  // picker needs it to list the école, and family mode needs it to find the
  // siblings of whichever dossier is in play. A dossier is collectable once it
  // is billed, the same condition the "Encaisser" row button is guarded by.
  const { data: fetched, isLoading: loadingDossiers } = useQuery({
    queryKey: ['/inscriptions', {}],
    enabled: !dossiers,
    queryFn: async () => (await api.get('/inscriptions')).inscriptions,
  });

  /**
   * The billed children of the family in play.
   *
   * Three ways to arrive at the same set: the caller handed it over, the clerk
   * picked the household directly (the desk), or it is the siblings of the
   * dossier being settled — found the same way the encaissements list groups
   * its rows, so the two screens agree on what a "famille" is.
   */
  const siblings = useMemo(() => {
    if (dossiers) return dossiers.filter((d) => d.facture);
    const pool = fetched ?? [];
    if (standaloneFamily && mode === 'famille') {
      return familyKey ? pool.filter((i) => i.facture && parentKey(i) === familyKey) : [];
    }
    const anchor = inscription ?? pool.find((i) => i.id === pickedId);
    if (!anchor) return [];
    const key = parentKey(anchor);
    return pool.filter((i) => i.facture && parentKey(i) === key);
  }, [dossiers, fetched, inscription, pickedId, standaloneFamily, mode, familyKey]);

  // Whether the modal may OFFER famille mode: only worth it once the élève in
  // hand turns out to have a sibling. The desk offers it unconditionally.
  const canFamily = siblings.length >= 2;
  const family = standaloneFamily ? mode === 'famille' : canFamily && mode === 'famille';
  /**
   * How many children a family payment needs.
   *
   * Two, when famille is the alternative to settling the élève already chosen —
   * picking it for a single child would just be the élève mode with extra steps.
   * One, when the clerk searched for the HOUSEHOLD: a family with one child at
   * the école is a perfectly ordinary thing to pay for, and refusing it would
   * send them back to re-search the same people by child.
   */
  const minChildren = standaloneFamily ? 1 : 2;
  const includedChildren = useMemo(
    () => siblings.filter((d) => !excluded.has(d.id)),
    [siblings, excluded]
  );

  const { data: plan, isLoading } = useEcheancier(family ? null : inscriptionId);
  // One call settles both documents — the facture (services) and the months.
  const collect = useCollect();
  const pending = collect.isPending;

  // Each child's échéancier, for the family split. Same query key as
  // useEcheancier, so a plan already loaded is reused rather than refetched.
  const siblingPlans = useQueries({
    queries: siblings.map((d) => ({
      queryKey: ['/billing/echeancier', d.id],
      enabled: family,
      queryFn: () => api.get(`/billing/inscription/${d.id}/echeancier`),
    })),
  });
  const loadingFamily = family && siblingPlans.some((q) => q.isLoading);

  const options = useMemo(
    () =>
      (dossiers ?? fetched ?? [])
        .filter((i) => i.facture)
        .sort((a, b) =>
          `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fr')
        ),
    [dossiers, fetched]
  );
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((i) =>
      `${i.lastName} ${i.firstName} ${i.matricule ?? ''}`.toLowerCase().includes(q)
    );
  }, [options, search]);

  /**
   * The households, for the family picker — one entry per parent with their
   * billed children and what they owe. Grouped exactly as the encaissements list
   * groups its rows, so "la famille Saili" means the same thing on both screens.
   */
  const families = useMemo(() => groupByParent(options), [options]);
  const familyMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return families;
    return families.filter((g) =>
      `${g.name} ${g.phone ?? ''} ${g.dossiers.map((d) => `${d.lastName} ${d.firstName}`).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [families, search]);

  // A single collectable dossier needs no choosing.
  useEffect(() => {
    if (picking && !pickedId && options.length === 1) setPickedId(options[0].id);
  }, [picking, pickedId, options]);

  const chosen = picking ? options.find((i) => i.id === pickedId) : inscription;

  /**
   * The months this payment can settle, oldest first — the order the server
   * fills them in.
   *
   * In famille mode it is every collectable month of every included child,
   * merged and sorted by month, with ties broken by the order the children are
   * listed. That is exactly how the server allocates, so the preview is the
   * split that gets written.
   */
  const familyDue = useMemo(() => {
    if (!family) return [];
    const rows = [];
    siblings.forEach((d, i) => {
      if (excluded.has(d.id)) return;
      for (const e of siblingPlans[i]?.data?.echeances ?? []) {
        if (e.status === 'pending' || e.status === 'partial') rows.push({ ...e, child: d, order: i });
      }
    });
    return rows.sort((a, b) => new Date(a.period) - new Date(b.period) || a.order - b.order);
    // siblingPlans is a fresh array each render; the months are few, so
    // recomputing is cheaper than trying to stabilise it.
  }, [family, siblings, excluded, siblingPlans]);

  const singleDue = useMemo(
    () => (plan?.echeances || []).filter((e) => e.status === 'pending' || e.status === 'partial'),
    [plan]
  );
  const months = family ? familyDue : singleDue;

  /**
   * The inscription facture(s) still owing something.
   *
   * This is where the SERVICES live — frais d'inscription, transport, the months
   * paid up front. It is a different document from the échéancier (Payments, not
   * Encaissements), but the parent at the desk hands over one amount, so it is
   * offered alongside the months and settled in the same operation.
   *
   * It comes FIRST: the inscription precedes the year it opens, which is also
   * the order the server allocates in.
   */
  const factureTargets = useMemo(() => {
    const from = (d) => {
      const f = d?.facture;
      if (!f) return null;
      const r = round2(Number(f.totalAmount) - Number(f.paidAmount));
      if (r <= 0.001) return null;
      return {
        id: f.id,
        kind: 'facture',
        label: 'Frais & services',
        number: f.number,
        amount: Number(f.totalAmount),
        paidAmount: Number(f.paidAmount),
        child: d,
      };
    };
    if (family) return includedChildren.map(from).filter(Boolean);
    return [from(chosen)].filter(Boolean);
  }, [family, includedChildren, chosen]);

  // Everything payable, in the order the money flows into it.
  const due = useMemo(
    () => [...factureTargets, ...months.map((m) => ({ ...m, kind: m.kind ?? 'mois' }))],
    [factureTargets, months]
  );

  /**
   * The months already behind us — settled, or prepaid on the facture. Read-only
   * context: it answers "where does the année stand?" without competing with the
   * lines the clerk is actually ticking.
   */
  const settled = useMemo(
    () => (plan?.echeances || []).filter((e) => e.status === 'paid' || e.status === 'facture'),
    [plan]
  );

  // Everything outstanding — the facture(s) plus the months, since both are
  // payable from here.
  const balance = round2(due.reduce((s, e) => s + rest(e), 0));
  const value = Number(amount) || 0;

  const sumOf = (ids) =>
    round2(due.filter((e) => ids.has(e.id)).reduce((s, e) => s + rest(e), 0));

  /**
   * Tick a line: the amount follows the selection, because a clerk choosing
   * months is telling us what the parent is paying for. Typing a different
   * amount afterwards clears the selection (see setAmountManually) rather than
   * leaving the two contradicting each other.
   */
  const toggleLine = (id) => {
    const next = new Set(picked);
    next.has(id) ? next.delete(id) : next.add(id);
    setPicked(next);
    setAmount(next.size ? String(sumOf(next)) : '');
  };
  const pickLines = (ids) => {
    const next = new Set(ids);
    setPicked(next);
    setAmount(next.size ? String(sumOf(next)) : '');
  };

  /**
   * Select the first N MONTHS — what "1 mois" and "3 mois" actually mean.
   *
   * They used to do `months.slice(0, n)`, but `months` is the list of ÉCHÉANCES,
   * not of months. A month carries up to two of them (its scolarité and its
   * services), and a family month carries that again per child — so "3 mois" on
   * a family of four selected three rows of October, and even on a single élève
   * it selected a month and a half.
   *
   * Distinct PERIODS are counted, then every échéance falling in them is taken.
   */
  const monthKeyOf = (e) => (e.period ? new Date(e.period).getTime() : e.label);
  /** The distinct months still due, oldest first. */
  const duePeriods = useMemo(() => {
    const seen = [];
    for (const e of months) {
      const k = monthKeyOf(e);
      if (!seen.includes(k)) seen.push(k);
    }
    return seen;
  }, [months]);

  const pickMonths = (n) => {
    const take = new Set(duePeriods.slice(0, n));
    pickLines(months.filter((e) => take.has(monthKeyOf(e))).map((e) => e.id));
  };

  /**
   * Tick a GROUP of lines as one — a whole month, or one child's month.
   *
   * A month is up to two échéances (its scolarité and its services), and a
   * family month is that again per child. The clerk thinks "septembre", not
   * "les six lignes de septembre", so the screen groups them and this toggles
   * the group: already all on → off, otherwise all on.
   */
  const toggleLines = (ids) => {
    const next = new Set(picked);
    const allOn = ids.length > 0 && ids.every((id) => next.has(id));
    for (const id of ids) {
      if (allOn) next.delete(id);
      else next.add(id);
    }
    setPicked(next);
    setAmount(next.size ? String(sumOf(next)) : '');
  };
  const setAmountManually = (v) => {
    setAmount(v);
    // A free amount is spread oldest-first; keeping ticks would claim otherwise.
    if (picked.size) setPicked(new Set());
  };

  /** Espèces carry no reference — leaving a stale N° chèque behind would lie. */
  const changeMethod = (v) => {
    setMethod(v);
    if (v === 'cash') setReference('');
  };

  /** Switching dossier: the lines and the amount belonged to the previous one. */
  const pick = (id) => {
    setPickedId(id);
    setPicked(new Set());
    setAmount('');
  };

  /** Switching household — same reasoning, and every child changes with it. */
  const pickFamily = (key) => {
    setFamilyKey(key);
    setExcluded(new Set());
    setPicked(new Set());
    setAmount('');
  };

  const setMode_ = (m) => {
    setMode(m);
    // Switching mode changes which lines exist, so the ticks and the amount
    // computed from them are dropped. The search box goes with it: a parent's
    // name finds nothing in a list of élèves, and the other way round.
    setPicked(new Set());
    setAmount('');
    setSearch('');
  };

  /**
   * The lines the payment lands on.
   *
   * Ticked lines are authoritative: the server is told exactly which échéances
   * to settle, so choosing janvier while décembre is still open really does pay
   * janvier. With nothing ticked the amount fills the unpaid months oldest-first,
   * which is what a parent handing over a round sum means. Either way this
   * mirrors what the server does, so the preview is the outcome.
   */
  const targeted = useMemo(
    () => (picked.size ? due.filter((e) => picked.has(e.id)) : due),
    [due, picked]
  );

  const coverage = useMemo(() => {
    let left = value;
    const map = {};
    for (const e of targeted) {
      if (left <= 0.001) break;
      const r = rest(e);
      map[e.id] = left >= r - 0.001 ? 'full' : 'partial';
      left -= r;
    }
    return map;
  }, [value, targeted]);

  /** How much of the amount each child receives — the split, before writing it. */
  const splitByChild = useMemo(() => {
    if (!family) return [];
    const map = new Map();
    let left = value;
    for (const e of targeted) {
      if (left <= 0.001) break;
      const put = Math.min(rest(e), left);
      left = round2(left - put);
      map.set(e.child.id, round2((map.get(e.child.id) ?? 0) + put));
    }
    return includedChildren.map((d) => ({ child: d, amount: map.get(d.id) ?? 0 }));
  }, [family, targeted, value, includedChildren]);

  /**
   * The household's total, over the children the payment covers.
   *
   * The ÉCHÉANCIERS only, like soloTotals — the facture is deliberately NOT
   * added. It used to be, on the reasoning that both documents are payable from
   * here, but the months a facture prepaid are counted twice that way: once as
   * facture lines ("Scolarité — juin 2027"), once as the échéances those lines
   * settled. A family of four over-stated its année by several thousand dirhams.
   * What the facture still owes is on its own line in the list, and inside
   * `balance` — the figure the "à encaisser" button actually uses.
   */
  const familyTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    siblings.forEach((d, i) => {
      if (excluded.has(d.id)) return;
      const p = siblingPlans[i]?.data;
      total += Number(p?.total ?? 0);
      paid += Number(p?.paid ?? 0);
    });
    return { total: round2(total), paid: round2(paid), balance: round2(total - paid) };
  }, [siblings, excluded, siblingPlans]);

  /**
   * The same figure for one dossier. The ÉCHÉANCIER only — the facture is not
   * added in: the months it prepaid are already counted as paid months, so
   * summing the two documents would count that money twice. What the facture
   * still owes is on its own line in the list, and in the "à encaisser" total.
   */
  const soloTotals = useMemo(
    () => ({
      total: Number(plan?.total ?? 0),
      paid: Number(plan?.paid ?? 0),
      balance: Number(plan?.balance ?? 0),
    }),
    [plan]
  );

  const totals = family ? familyTotals : soloTotals;
  const includedIds = includedChildren.map((d) => d.id);

  const toggleChild = (id) => {
    const next = new Set(excluded);
    next.has(id) ? next.delete(id) : next.add(id);
    setExcluded(next);
    // The ticked lines, and the amount computed from them, belonged to a
    // different set of children.
    setPicked(new Set());
    setAmount('');
  };

  const canSubmit =
    !pending &&
    value > 0 &&
    due.length > 0 &&
    (family ? includedIds.length >= minChildren : Boolean(inscriptionId));

  const submit = () => {
    if (family) {
      if (includedIds.length < minChildren) {
        return toast.error(
          minChildren > 1
            ? 'Sélectionnez au moins deux enfants, ou passez en paiement individuel'
            : 'Choisissez une famille, et au moins un enfant'
        );
      }
    } else if (!inscriptionId) {
      return toast.error('Choisissez un dossier');
    }
    if (!(value > 0)) return toast.error('Montant invalide');
    // Against the TARGETED lines, not the whole balance: ticking janvier and
    // typing more than janvier owes has nowhere to put the difference.
    const ceiling = round2(targeted.reduce((s, e) => s + rest(e), 0));
    if (value > ceiling + 0.001) {
      return toast.error(
        picked.size
          ? `Montant supérieur au reste dû de la sélection (${money(ceiling)})`
          : `Montant supérieur au reste dû (${money(ceiling)})`
      );
    }

    // Only send ids when the clerk actually chose; otherwise let the server
    // spread the amount over everything outstanding, oldest debt first.
    const chosenFacture = picked.size
      ? targeted.filter((t) => t.kind === 'facture').map((t) => t.id)
      : undefined;
    const chosenMonths = picked.size
      ? targeted.filter((t) => t.kind !== 'facture').map((t) => t.id)
      : undefined;

    collect.mutate(
      {
        inscriptionIds: family ? includedIds : [inscriptionId],
        amount: value,
        // An explicit [] means "none of these", which is exactly right when the
        // clerk ticked only months (or only the facture).
        factureIds: chosenFacture,
        echeanceIds: chosenMonths,
        method,
        reference: reference || null,
        note: note || null,
      },
      {
        onSuccess: (res) => {
          const parts = [];
          if (res?.payments?.length) parts.push(`${res.payments.length} facture(s)`);
          if (res?.encaissements?.length) parts.push(`${res.encaissements.length} échéancier(s)`);
          toast.success(
            `Encaissement de ${money(value)} enregistré${parts.length ? ` — ${parts.join(' + ')}` : ''}`
          );
          // The money is recorded; leaving the amount and the cheque number on
          // screen invites recording it twice. The modal is about to close, the
          // page stays open on a cleared form.
          resetPayment();
          // The reçu the parent is standing there waiting for. `collect` returns
          // the rows it wrote, so the document can be opened without a second
          // lookup — a family payment writes one Encaissement per child and the
          // first one carries the shared familyRef, which is what makes the
          // printed sheet cover the whole family.
          onDone?.(res, { amount: value, receipt: receiptOf(res) });
        },
        onError: (e) => toast.error(e.message || "Échec de l'encaissement"),
      }
    );
  };

  /** Empty the payment fields without losing the dossier — the page's "next parent". */
  const resetPayment = () => {
    setPicked(new Set());
    setAmount('');
    setReference('');
    setNote('');
  };

  return {
    // who
    picking, pickedId, pick, chosen, search, setSearch, options, matches,
    loadingDossiers,
    // family
    canFamily, family, mode, setMode: setMode_, siblings, siblingPlans,
    includedChildren, includedIds, excluded, toggleChild, splitByChild,
    families, familyMatches, familyKey, pickFamily, minChildren,
    // what is owed
    plan, isLoading, loadingFamily, due, months, settled, factureTargets,
    balance, totals, coverage,
    // the payment
    amount, setAmount: setAmountManually, value,
    method, setMethod: changeMethod,
    reference, setReference, note, setNote,
    picked, toggleLine, toggleLines, pickLines, pickMonths, duePeriods,
    // the write
    submit, pending, canSubmit, resetPayment,
    inscriptionId,
  };
}
