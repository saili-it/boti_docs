import { useEffect, useMemo, useState } from 'react';
import { Wallet, Check, Search, User, Users, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useQueries, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { parentKey } from './parent';
import { useEcheancier, useCollect } from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
/** What is still owed on a month. */
const rest = (e) => round2(Number(e.amount) - Number(e.paidAmount));

/**
 * What a month is made of: the scolarité, the services the élève is signed up
 * for that are billed monthly (transport, cantine…), and any remise. Written on
 * every échéance line, so the clerk can tell the parent what they are paying.
 */
const breakdown = (echeance) =>
  (echeance?.lines || []).map((l) => `${l.label} ${money(l.amount)}`).join(' · ');

/**
 * Record an encaissement of scolarité against a dossier.
 *
 * Every month of the année is listed with its own breakdown (scolarité + the
 * services the dossier chose that are billed monthly). The clerk settles ANY
 * number of months — click a month to extend the selection to it, or type a free
 * amount. Both end up as the same request: the server allocates the amount
 * oldest-month-first, which is why a parent can also just pay what they have.
 *
 * Opened from a dossier row, `inscription` is that dossier ({ id, firstName,
 * lastName } at least) and the échéancier loads straight away. Opened from the
 * page's "Nouvel encaissement" button it is omitted, and the dialog starts on a
 * dossier picker instead — the parent at the desk is the starting point there,
 * not a row the clerk already found.
 *
 * `dossiers` narrows that picker to a given set — a family's children, when the
 * dialog is opened from a parent row. Omitted, every billed dossier of the école
 * is offered. One collectable dossier in the set is selected on sight: a family
 * with a single child at the école should not have to pick it.
 *
 * With two or more children in that set the dialog offers a FAMILLE mode: the
 * parent pays once for the whole family and the amount is spread
 * oldest-month-first across every child, September for both before October for
 * either. The money still lands on individual months — an échéance belongs to
 * one dossier — so the server writes one encaissement per child under a shared
 * reference. The split is previewed here before anything is recorded.
 */
export default function EncaissementDialog({ inscription, dossiers, onClose }) {
  // The dossier being settled: fixed when one was handed in, chosen here if not.
  const picking = !inscription;
  const [pickedId, setPickedId] = useState(inscription?.id ?? '');
  const [search, setSearch] = useState('');
  const inscriptionId = inscription?.id ?? pickedId;

  const [mode, setMode] = useState('eleve'); // 'eleve' | 'famille'
  // Children the clerk took OUT of a family payment. Default is everyone in,
  // which is what a parent settling "for both" means.
  const [excluded, setExcluded] = useState(() => new Set());

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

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
   * The billed children of the family in play — the set handed in, or the
   * siblings of the dossier being settled, found the same way the encaissements
   * list groups its rows.
   */
  const siblings = useMemo(() => {
    if (dossiers) return dossiers.filter((d) => d.facture);
    const pool = fetched ?? [];
    const anchor = inscription ?? pool.find((i) => i.id === pickedId);
    if (!anchor) return [];
    const key = parentKey(anchor);
    return pool.filter((i) => i.facture && parentKey(i) === key);
  }, [dossiers, fetched, inscription, pickedId]);

  const canFamily = siblings.length >= 2;
  const family = canFamily && mode === 'famille';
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

  // A single collectable dossier needs no choosing.
  useEffect(() => {
    if (picking && !pickedId && options.length === 1) setPickedId(options[0].id);
  }, [picking, pickedId, options]);

  const chosen = picking ? options.find((i) => i.id === pickedId) : inscription;

  /** Switching dossier: the months and the amount belonged to the previous one. */
  const pick = (id) => {
    setPickedId(id);
    setPicked(new Set());
    setAmount('');
  };

  /**
   * The months this payment can settle, oldest first — the order the server
   * fills them in.
   *
   * In famille mode it is every collectable month of every included child,
   * merged and sorted by month, with ties broken by the order the children are
   * listed. That is exactly how the server allocates, so the
   * preview below is the split that gets written.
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
    return rows.sort(
      (a, b) => new Date(a.period) - new Date(b.period) || a.order - b.order
    );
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
   * offered here alongside the months and settled in the same operation.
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
        label: `Frais & services — ${f.number}`,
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
    () => [...factureTargets, ...months.map((m) => ({ ...m, kind: 'mois' }))],
    [factureTargets, months]
  );

  // The months the clerk ticked. Empty = "no particular month", which fills the
  // oldest ones first.
  const [picked, setPicked] = useState(() => new Set());

  // Everything outstanding — the facture(s) plus the months, since both are now
  // payable from here.
  const balance = round2(due.reduce((s, e) => s + rest(e), 0));
  const value = Number(amount) || 0;

  /**
   * Tick a month: the amount follows the selection, because a clerk choosing
   * months is telling us what the parent is paying for. Typing a different
   * amount afterwards clears the selection (see setAmountManually) rather than
   * leaving the two contradicting each other.
   */
  const toggleMonth = (id) => {
    const next = new Set(picked);
    next.has(id) ? next.delete(id) : next.add(id);
    setPicked(next);
    setAmount(next.size ? String(round2(due.filter((e) => next.has(e.id)).reduce((s, e) => s + rest(e), 0))) : '');
  };
  const pickMonths = (ids) => {
    const next = new Set(ids);
    setPicked(next);
    setAmount(next.size ? String(round2(due.filter((e) => next.has(e.id)).reduce((s, e) => s + rest(e), 0))) : '');
  };
  const setAmountManually = (v) => {
    setAmount(v);
    // A free amount is spread oldest-first; keeping ticks would claim otherwise.
    if (picked.size) setPicked(new Set());
  };

  /**
   * The months the payment lands on.
   *
   * Ticked months are authoritative: the server is told exactly which échéances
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
   * The household's total, over the children the payment covers — the année's
   * échéancier PLUS the inscription facture, since both are payable here. Adding
   * only the months would have under-stated the family's balance the moment the
   * facture became collectable from this dialog.
   */
  const familyTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    siblings.forEach((d, i) => {
      if (excluded.has(d.id)) return;
      const p = siblingPlans[i]?.data;
      total += Number(p?.total ?? 0);
      paid += Number(p?.paid ?? 0);
      const f = d.facture;
      if (f) {
        total += Number(f.totalAmount ?? 0);
        paid += Number(f.paidAmount ?? 0);
      }
    });
    return { total: round2(total), paid: round2(paid), balance: round2(total - paid) };
  }, [siblings, excluded, siblingPlans]);

  const includedIds = includedChildren.map((d) => d.id);

  /**
   * What one month costs, itemised — the scolarité plus the services the élève
   * is signed up for that recur monthly. Read off a real month rather than
   * recomputed, so it always matches what is actually being collected. The last
   * collectable month is used as the sample: the first one can be part-paid from
   * the facture and would understate the services.
   */
  const composition = useMemo(() => {
    const sample = (rows) => (rows.length ? rows[rows.length - 1] : null);
    if (family) {
      return includedChildren
        .map((d) => {
          const e = sample(due.filter((x) => x.child?.id === d.id));
          return e && {
            key: d.id,
            child: `${d.lastName} ${d.firstName}`,
            detail: breakdown(e),
            total: Number(e.amount),
          };
        })
        .filter(Boolean);
    }
    const e = sample(due);
    return e ? [{ key: 'solo', child: null, detail: breakdown(e), total: Number(e.amount) }] : [];
  }, [family, due, includedChildren]);

  const toggleChild = (id) => {
    const next = new Set(excluded);
    next.has(id) ? next.delete(id) : next.add(id);
    setExcluded(next);
    // The ticked months, and the amount computed from them, belonged to a
    // different set of children.
    setPicked(new Set());
    setAmount('');
  };

  const submit = () => {
    if (family) {
      if (includedIds.length < 2) {
        return toast.error('Sélectionnez au moins deux enfants, ou passez en mode Élève');
      }
    } else if (!inscriptionId) {
      return toast.error('Choisissez un dossier');
    }
    if (!(value > 0)) return toast.error('Montant invalide');
    // Against the TARGETED months, not the whole balance: ticking janvier and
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
          onClose?.();
        },
        onError: (e) => toast.error(e.message || "Échec de l'encaissement"),
      }
    );
  };

  // The amount controls and the payment fields are identical in both modes —
  // one versement, however many dossiers it ends up spread over.
  const amountBlock = (
    <div className="space-y-2">
      <Label className="text-xs">À régler</Label>

      {/* What the élève is charged every month — scolarité plus the services
          they are signed up for. The clerk is asked for a figure; this is what
          the figure is made of. */}
      {composition.map((c) => (
        <div key={c.key} className="rounded-md border bg-muted/20 px-2.5 py-1.5 text-xs">
          {c.child && <span className="font-medium">{c.child} — </span>}
          <span className="text-muted-foreground">Un mois : </span>
          {c.detail || 'Scolarité'}
          <span className="ml-1 font-medium">= {money(c.total)}</span>
        </div>
      ))}

      <div className="flex flex-wrap gap-1.5">
        {due.map((e) => {
          const on = picked.has(e.id);
          const isFacture = e.kind === 'facture';
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => toggleMonth(e.id)}
              className={cn(
                'rounded-full border px-2 py-0.5 text-xs transition-colors',
                on
                  ? 'border-primary bg-primary/10 font-medium text-primary'
                  : isFacture
                    // The facture is a different document — worth telling apart
                    // from a month at a glance.
                    ? 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
                    : 'border-border text-muted-foreground hover:bg-muted'
              )}
              title={
                isFacture
                  ? `${e.label} — frais d'inscription et services · reste ${money(rest(e))}`
                  : `${e.label} — ${breakdown(e) || 'Scolarité'} · reste ${money(rest(e))}`
              }
            >
              {on && <Check className="mr-0.5 inline h-3 w-3" />}
              {isFacture && <Receipt className="mr-0.5 inline h-3 w-3" />}
              {e.label}
              {/* Scolarité and services are separate échéances of the same month,
                  so the chip has to say which one it is. */}
              {e.kind === 'services' && <span className="opacity-70"> · services</span>}
              {e.child && !isFacture && <span className="opacity-70"> · {e.child.firstName}</span>}
              {e.child && isFacture && family && (
                <span className="opacity-70"> · {e.child.firstName}</span>
              )}
              <span className="ml-1 opacity-70">{money(rest(e))}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-muted-foreground">Raccourcis :</span>
        {/* Month shortcuts count MONTHS — the facture is not one of them, so it
            is picked on its own. */}
        {factureTargets.length > 0 && (
          <Shortcut onClick={() => pickMonths(factureTargets.map((f) => f.id))}>
            Frais &amp; services
          </Shortcut>
        )}
        <Shortcut onClick={() => pickMonths(months.slice(0, 1).map((e) => e.id))}>1 mois</Shortcut>
        <Shortcut onClick={() => pickMonths(months.slice(0, 3).map((e) => e.id))}>3 mois</Shortcut>
        <Shortcut onClick={() => pickMonths(months.slice(0, 6).map((e) => e.id))}>6 mois</Shortcut>
        <Shortcut onClick={() => pickMonths(due.map((e) => e.id))}>
          Tout ({money(balance)})
        </Shortcut>
        <Shortcut onClick={() => pickMonths([])}>Effacer</Shortcut>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Montant (DH)</Label>
          <Input
            type="number" min={0} className="w-32" value={amount}
            onChange={(e) => setAmountManually(e.target.value)}
          />
        </div>
        <p className="pb-1.5 text-xs text-muted-foreground">
          {picked.size
            ? `${picked.size} mois sélectionné(s)${family ? ', tous enfants confondus' : ''} — le versement leur est affecté.`
            : `Aucun mois sélectionné : le montant règle les mois les plus anciens d'abord${
                family ? ', tous enfants confondus' : ''
              }.`}
        </p>
      </div>
    </div>
  );

  const paymentFields = (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label className="text-xs">Méthode</Label>
        <Select className="w-32" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="cash">Espèces</option>
          <option value="cheque">Chèque</option>
          <option value="virement">Virement</option>
          <option value="carte">Carte</option>
        </Select>
      </div>
      <div className="w-40 space-y-1">
        <Label className="text-xs">Référence</Label>
        <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N° chèque…" />
      </div>
      <div className="flex-1 space-y-1">
        <Label className="text-xs">Note</Label>
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </div>
  );

  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title="Nouvel encaissement"
        description={
          family
            ? `Scolarité — paiement famille (${includedIds.length} enfants)`
            : chosen
              ? `Scolarité — ${chosen.lastName ?? ''} ${chosen.firstName ?? ''}`.trim()
              : 'Scolarité — choisissez le dossier à encaisser'
        }
      />

      {/* Un élève, ou toute la famille en une fois. Offered only when the family
          actually has several children billed. */}
      {canFamily && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Label className="text-xs">Payer pour</Label>
          <div className="flex overflow-hidden rounded-md border">
            {/* Switching mode changes which months exist, so the ticks and the
                amount computed from them are dropped. */}
            <ModeTab active={mode === 'eleve'} onClick={() => { setMode('eleve'); pickMonths([]); }}>
              <User className="mr-1 h-3.5 w-3.5" /> Un élève
            </ModeTab>
            <ModeTab active={mode === 'famille'} onClick={() => { setMode('famille'); pickMonths([]); }}>
              <Users className="mr-1 h-3.5 w-3.5" /> Toute la famille
            </ModeTab>
          </div>
          {family && (
            <span className="text-xs text-muted-foreground">
              Un seul versement, réparti du mois le plus ancien au plus récent entre les enfants.
            </span>
          )}
        </div>
      )}

      {/* Which children the family payment covers. */}
      {family && (
        <div className="mb-4 space-y-2 rounded-md border bg-muted/20 p-3">
          <Label className="text-xs">Enfants concernés</Label>
          <div className="flex flex-wrap gap-2">
            {siblings.map((d, i) => {
              const on = !excluded.has(d.id);
              const childBalance = Number(siblingPlans[i]?.data?.balance ?? 0);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleChild(d.id)}
                  className={cn(
                    'rounded-md border px-2 py-1 text-left text-xs transition-colors',
                    on ? 'border-primary bg-primary/10' : 'border-border opacity-60 hover:bg-muted'
                  )}
                >
                  <div className="font-medium">
                    {on && <Check className="mr-1 inline h-3 w-3 text-primary" />}
                    {d.lastName} {d.firstName}
                  </div>
                  <div className="text-muted-foreground">
                    {d.level?.labelFr ?? ''} — reste {money(childBalance)}
                  </div>
                </button>
              );
            })}
          </div>
          {includedIds.length < 2 && (
            <p className="text-xs text-amber-700">
              Un paiement famille couvre au moins deux enfants. Repassez en « Un élève » pour
              n'en régler qu'un.
            </p>
          )}
        </div>
      )}

      {/* Dossier picker — only when the dialog was opened without one, and only
          in élève mode (la famille est déjà connue). */}
      {picking && !family && (
        <div className="mb-4 space-y-2 rounded-md border bg-muted/20 p-3">
          <Label className="text-xs">
            {dossiers ? 'Enfant à encaisser' : 'Dossier'}
          </Label>
          <div className="flex flex-wrap items-center gap-2">
            {/* Searching a family of two would be silly — only offered when the
                picker spans the whole école. */}
            {!dossiers && (
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-7"
                  placeholder="Rechercher un élève, un matricule…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            )}
            <Select
              className="min-w-64 flex-1"
              value={pickedId}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">— choisir un dossier —</option>
              {matches.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.lastName} {i.firstName}
                  {i.level?.labelFr ? ` — ${i.level.labelFr}` : ''}
                  {i.matricule ? ` (${i.matricule})` : ''}
                </option>
              ))}
            </Select>
          </div>
          {loadingDossiers ? (
            <p className="text-xs text-muted-foreground">Chargement des dossiers…</p>
          ) : !options.length ? (
            <p className="text-xs text-muted-foreground">
              Aucun dossier facturé. La scolarité s'encaisse une fois la facture d'inscription générée.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {matches.length} dossier(s) facturé(s){search ? ' correspondant(s)' : ''}.
            </p>
          )}
        </div>
      )}

      {family ? (
        loadingFamily ? (
          <p className="text-sm text-muted-foreground">Chargement des échéanciers…</p>
        ) : includedIds.length < 2 ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">
            Sélectionnez au moins deux enfants pour un paiement famille.
          </p>
        ) : !due.length ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">
            Aucune échéance à régler pour ces enfants — leur scolarité est à jour.
          </p>
        ) : (
          <div className="space-y-4">
            {/* Where the household stands, across the children covered. */}
            <div className="grid grid-cols-3 gap-2 rounded-md border bg-muted/30 p-3 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">Total année (famille)</div>
                <div className="font-medium">{money(familyTotals.total)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Déjà réglé</div>
                <div className="font-medium text-green-700">{money(familyTotals.paid)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Reste dû</div>
                <div className="font-medium text-amber-600">{money(familyTotals.balance)}</div>
              </div>
            </div>

            {amountBlock}
            {paymentFields}

            {/* What each child receives — the split about to be written, one
                encaissement per child under a shared référence famille. */}
            {value > 0 && (
              <div className="rounded-md border bg-muted/20 p-3">
                <div className="mb-1.5 text-xs font-medium">Répartition du versement</div>
                <div className="space-y-1 text-sm">
                  {splitByChild.map(({ child, amount: part }) => (
                    <div key={child.id} className="flex justify-between">
                      <span className={part > 0 ? '' : 'text-muted-foreground'}>
                        {child.lastName} {child.firstName}
                        {child.level?.labelFr && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            {child.level.labelFr}
                          </span>
                        )}
                      </span>
                      <span className={part > 0 ? 'font-medium' : 'text-muted-foreground'}>
                        {part > 0 ? money(part) : '—'}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Un encaissement est enregistré par enfant, sous une même référence famille.
                </p>
              </div>
            )}

            {/* The months this payment can reach, oldest first across the family. */}
            <div className="max-h-64 overflow-y-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-1.5 text-left">Mois</th>
                    <th className="px-3 py-1.5 text-left">Élève</th>
                    <th className="px-3 py-1.5 text-left">Détail</th>
                    <th className="px-3 py-1.5 text-right">Montant</th>
                    <th className="px-3 py-1.5 text-right">Reste</th>
                  </tr>
                </thead>
                <tbody>
                  {due.map((e) => {
                    const cover = coverage[e.id];
                    return (
                      <tr key={e.id} className={cn('border-b last:border-0', cover && 'bg-primary/5')}>
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          {cover && <Check className="mr-1 inline h-3.5 w-3.5 text-primary" />}
                          {e.label}
                          <EcheanceStatus status={e.status} cover={cover} />
                        </td>
                        <td className="px-3 py-1.5 text-xs text-muted-foreground">
                          {e.child.lastName} {e.child.firstName}
                        </td>
                        <td className="px-3 py-1.5 text-xs text-muted-foreground">
                          {breakdown(e) || '—'}
                        </td>
                        <td className="px-3 py-1.5 text-right">{money(e.amount)}</td>
                        <td className="px-3 py-1.5 text-right">{money(rest(e))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : picking && !inscriptionId ? (
        <p className="rounded-md border p-3 text-sm text-muted-foreground">
          Choisissez un dossier pour afficher son échéancier.
        </p>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement de l'échéancier…</p>
      ) : !due.length ? (
        // Nothing outstanding at all — neither facture nor month.
        <p className="rounded-md border p-3 text-sm text-muted-foreground">
          {plan?.echeances?.length
            ? 'Ce dossier est entièrement réglé : ni facture ni échéance en attente.'
            : "Aucune échéance pour ce dossier — vérifiez que la scolarité mensuelle du niveau est configurée (Tarification → Grille tarifaire) et que l'année scolaire a des dates."}
        </p>
      ) : (
        <div className="space-y-4">
          {/* Where the dossier stands */}
          <div className="grid grid-cols-3 gap-2 rounded-md border bg-muted/30 p-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Total année</div>
              <div className="font-medium">{money(plan.total)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Déjà réglé</div>
              <div className="font-medium text-green-700">{money(plan.paid)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Reste dû</div>
              <div className="font-medium text-amber-600">{money(plan.balance)}</div>
            </div>
          </div>

          {/* Any number of months — 1 to all of them. */}
          {amountBlock}
          {paymentFields}

          {/* Every month of the année, with what it is made of. */}
          <div className="max-h-64 overflow-y-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-1.5 text-left">Mois</th>
                  <th className="px-3 py-1.5 text-left">Détail</th>
                  <th className="px-3 py-1.5 text-right">Montant</th>
                  <th className="px-3 py-1.5 text-right">Reste</th>
                </tr>
              </thead>
              <tbody>
                {plan.echeances.map((e) => {
                  const remaining = rest(e);
                  const cover = coverage[e.id];
                  return (
                    <tr
                      key={e.id}
                      className={cn(
                        'border-b last:border-0',
                        (e.status === 'paid' || e.status === 'facture') && 'opacity-55',
                        cover && 'bg-primary/5'
                      )}
                    >
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        {cover && <Check className="mr-1 inline h-3.5 w-3.5 text-primary" />}
                        {e.label}
                        <EcheanceStatus status={e.status} cover={cover} />
                      </td>
                      <td className="px-3 py-1.5 text-xs text-muted-foreground">
                        {breakdown(e) || '—'}
                      </td>
                      <td className="px-3 py-1.5 text-right">{money(e.amount)}</td>
                      <td className="px-3 py-1.5 text-right">
                        {remaining > 0.001 ? money(remaining) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={pending}>Annuler</Button>
        <Button
          onClick={submit}
          disabled={
            pending ||
            !(value > 0) ||
            (family
              ? includedIds.length < 2 || !due.length
              : !inscriptionId || !due.length)
          }
        >
          <Wallet className="mr-1 h-4 w-4" />
          {pending
            ? 'Enregistrement…'
            : `Encaisser ${value > 0 ? money(value) : ''}${family ? ' (famille)' : ''}`}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/** A one-click month selection (les 3 premiers mois, tout le reste dû…). */
function Shortcut({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted"
    >
      {children}
    </button>
  );
}

/** One side of the Élève / Famille switch. */
function ModeTab({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center px-3 py-1.5 text-xs transition-colors',
        active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
      )}
    >
      {children}
    </button>
  );
}

/** Month badge: prepaid on the facture, settled here, partial, or covered now. */
function EcheanceStatus({ status, cover }) {
  if (status === 'facture') return <Badge variant="secondary" className="ml-2">sur facture</Badge>;
  if (status === 'paid') return <Badge variant="success" className="ml-2">payé</Badge>;
  if (cover === 'partial') return <Badge variant="warning" className="ml-2">partiel</Badge>;
  if (status === 'partial') return <Badge variant="warning" className="ml-2">partiel</Badge>;
  return null;
}
