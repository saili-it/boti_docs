import { useState } from 'react';
import { Wallet, Check, Search, User, Users, Receipt, StickyNote, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useCollectPlan, money, rest, breakdown, METHODS } from './useCollectPlan';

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
 *
 * LAYOUT — two columns, because the clerk is answering two different questions.
 * On the left, WHAT IS OWED: one row per payable line, ticked to build the
 * amount. On the right, THE PAYMENT: how much, how, and where it lands. The
 * lines used to be listed twice (a strip of chips to tick, then a table to
 * read); they are one list now, which is the single biggest thing that made this
 * dialog feel crowded.
 */
export default function EncaissementDialog({ inscription, dossiers, onClose }) {
  // Every piece of state, the allocation preview and the write itself live in
  // useCollectPlan — shared with the full-page desk so the two cannot allocate
  // differently. What is left here is the modal's own presentation.
  const {
    picking, pickedId, pick, chosen, search, setSearch, options, matches, loadingDossiers,
    canFamily, family, mode, setMode, siblings, siblingPlans,
    includedIds, excluded, toggleChild, splitByChild,
    plan, isLoading, loadingFamily, due, settled,
    balance, totals, coverage,
    amount, setAmount, value, method, setMethod, reference, setReference, note, setNote,
    picked, toggleLine, pickLines, pickMonths, duePeriods,
    submit, pending, canSubmit, inscriptionId,
  } = useCollectPlan({ inscription, dossiers, onDone: () => onClose?.() });

  // A note is the exception, not the rule — it stays out of the way until asked
  // for rather than sitting there empty on every encaissement.
  const [noteOpen, setNoteOpen] = useState(false);

  /* ── The two columns ────────────────────────────────────────────────────── */

  /** LEFT — what is owed, and which of it this payment settles. */
  const dueColumn = (
    <div className="space-y-3">
      <BalanceBar
        totals={totals}
        title={family ? 'Reste dû — famille' : "Reste dû — scolarité de l'année"}
      />

      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Label className="text-xs">
            À régler
            <span className="ml-1.5 font-normal text-muted-foreground">
              {due.length} ligne{due.length > 1 ? 's' : ''}
            </span>
          </Label>
          <div className="flex flex-wrap items-center gap-1">
            {/* « 3 mois » compte des MOIS, pas des lignes : un mois porte deux
                échéances (scolarité et services), et en famille il en porte deux
                par enfant. */}
            {duePeriods.length > 1 && (
              <>
                <Quick onClick={() => pickMonths(1)}>1 mois</Quick>
                <Quick onClick={() => pickMonths(3)}>3 mois</Quick>
              </>
            )}
            <Quick onClick={() => pickLines(due.map((e) => e.id))}>Tout</Quick>
            {/* Only worth offering once there is something to clear. */}
            {picked.size > 0 && <Quick onClick={() => pickLines([])}>Effacer</Quick>}
          </div>
        </div>

        {/* ONE list: ticking a row is what builds the amount, and the same row
            carries the detail the clerk reads out to the parent. */}
        <div className="max-h-[19rem] divide-y divide-border/50 overflow-y-auto overscroll-contain rounded-xl border border-border/60 bg-card">
          {due.map((e) => (
            <DueRow
              key={e.id}
              item={e}
              selected={picked.has(e.id)}
              cover={coverage[e.id]}
              showChild={family}
              onToggle={() => toggleLine(e.id)}
            />
          ))}
        </div>

        <p className="mt-1.5 text-xs text-muted-foreground">
          {picked.size
            ? `${picked.size} ligne(s) sélectionnée(s)${family ? ', tous enfants confondus' : ''} — le versement leur est affecté.`
            : `Sans sélection, le versement règle les mois les plus anciens d'abord${
                family ? ', tous enfants confondus' : ''
              }.`}
        </p>
      </div>

      {/* Where the année already stands — folded away, it is not what the clerk
          is here to act on. */}
      {!family && settled.length > 0 && (
        <details className="group rounded-xl border border-border/60 bg-muted/20">
          <summary className="flex cursor-pointer select-none items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground">
            <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            {settled.length} mois déjà réglé{settled.length > 1 ? 's' : ''}
          </summary>
          <div className="divide-y divide-border/40 border-t border-border/60">
            {settled.map((e) => (
              <div key={e.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{e.label}</span>
                <Badge variant={e.status === 'facture' ? 'secondary' : 'success'}>
                  {e.status === 'facture' ? 'sur facture' : 'payé'}
                </Badge>
                <span className="tabular-nums text-muted-foreground">{money(e.amount)}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );

  const methodMeta = METHODS.find((m) => m.value === method);

  /** RIGHT — the payment itself: how much, how, and where it lands. */
  const paymentColumn = (
    <div className="space-y-4 md:sticky md:top-0 md:self-start">
      <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-4">
        <Label className="text-xs text-muted-foreground">Montant encaissé</Label>
        <div className="relative mt-1.5">
          <Input
            type="number"
            min={0}
            inputMode="decimal"
            placeholder="0"
            className="h-14 border-primary/25 bg-card pr-12 text-2xl font-bold tabular-nums"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
            DH
          </span>
        </div>
        {/* One tap for the common case: the parent clears everything. */}
        <button
          type="button"
          onClick={() => pickLines(due.map((e) => e.id))}
          className="mt-2 w-full rounded-lg px-2 py-1 text-left text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
        >
          À encaisser en tout : <span className="font-semibold tabular-nums">{money(balance)}</span>
          <span className="ml-1 opacity-70">— tout sélectionner</span>
        </button>
      </div>

      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Méthode</Label>
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </Select>
        </div>

        {/* Espèces have nothing to reference. */}
        {methodMeta?.ref && (
          <div className="space-y-1">
            <Label className="text-xs">Référence</Label>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={methodMeta.ref}
            />
          </div>
        )}

        {noteOpen || note ? (
          <div className="space-y-1">
            <Label className="text-xs">Note</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optionnel" />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <StickyNote className="h-3.5 w-3.5" /> Ajouter une note
          </button>
        )}
      </div>

      {/* What each child receives — the split about to be written, one
          encaissement per child under a shared référence famille. */}
      {family && value > 0 && (
        <div className="rounded-xl border border-border/60 bg-muted/25 p-3">
          <div className="mb-2 text-xs font-semibold">Répartition</div>
          <div className="space-y-1.5">
            {splitByChild.map(({ child, amount: part }) => (
              <div key={child.id} className="flex items-baseline justify-between gap-2 text-sm">
                <span className={cn('min-w-0 truncate', part > 0 ? '' : 'text-muted-foreground')}>
                  {child.lastName} {child.firstName}
                </span>
                <span className={cn('shrink-0 tabular-nums', part > 0 ? 'font-semibold' : 'text-muted-foreground')}>
                  {part > 0 ? money(part) : '—'}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Un encaissement par enfant, sous une même référence famille.
          </p>
        </div>
      )}
    </div>
  );

  /* ── What the body shows ────────────────────────────────────────────────── */

  const empty = (text) => (
    <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );

  let body;
  if (family && loadingFamily) {
    body = empty('Chargement des échéanciers…');
  } else if (family && includedIds.length < 2) {
    body = empty('Sélectionnez au moins deux enfants pour un paiement famille.');
  } else if (!family && picking && !inscriptionId) {
    // In famille mode the household is already known — no dossier to choose.
    body = empty('Choisissez un dossier pour afficher son échéancier.');
  } else if (!family && isLoading) {
    body = empty("Chargement de l'échéancier…");
  } else if (!due.length) {
    body = empty(
      family
        ? 'Aucune échéance à régler pour ces enfants — leur scolarité est à jour.'
        : plan?.echeances?.length
          ? 'Ce dossier est entièrement réglé : ni facture ni échéance en attente.'
          : "Aucune échéance pour ce dossier — vérifiez que la scolarité mensuelle du niveau est configurée (Tarification → Grille tarifaire) et que l'année scolaire a des dates."
    );
  } else {
    body = (
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_18.5rem]">
        {dueColumn}
        {paymentColumn}
      </div>
    );
  }

  return (
    <Dialog open onClose={onClose} className="max-w-4xl">
      <DialogHeader
        title="Nouvel encaissement"
        description={
          family
            ? `Paiement famille — ${includedIds.length} enfants`
            : chosen
              ? `${chosen.lastName ?? ''} ${chosen.firstName ?? ''}`.trim() +
                (chosen.level?.labelFr ? ` · ${chosen.level.labelFr}` : '')
              : 'Choisissez le dossier à encaisser'
        }
      />

      {/* Everything that says WHO is paying, on one line above the two columns. */}
      {(canFamily || (picking && !family)) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {canFamily && (
            <div className="flex overflow-hidden rounded-lg border border-border">
              {/* Switching mode changes which months exist, so the ticks and the
                  amount computed from them are dropped. */}
              <ModeTab active={mode === 'eleve'} onClick={() => { setMode('eleve'); pickLines([]); }}>
                <User className="mr-1.5 h-3.5 w-3.5" /> Un élève
              </ModeTab>
              <ModeTab active={mode === 'famille'} onClick={() => { setMode('famille'); pickLines([]); }}>
                <Users className="mr-1.5 h-3.5 w-3.5" /> Toute la famille
              </ModeTab>
            </div>
          )}

          {/* Dossier picker — only when the dialog was opened without one, and
              only in élève mode (la famille est déjà connue). */}
          {picking && !family && (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {/* Searching a family of two would be silly — only offered when the
                  picker spans the whole école. */}
              {!dossiers && (
                <div className="relative min-w-44 flex-1">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="h-9 pl-8"
                    placeholder="Rechercher un élève…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              )}
              <Select
                className="h-9 min-w-56 flex-[2]"
                value={pickedId}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">
                  {loadingDossiers
                    ? 'Chargement des dossiers…'
                    : options.length
                      ? `— choisir parmi ${matches.length} dossier(s) —`
                      : '— aucun dossier facturé —'}
                </option>
                {matches.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.lastName} {i.firstName}
                    {i.level?.labelFr ? ` — ${i.level.labelFr}` : ''}
                    {i.matricule ? ` (${i.matricule})` : ''}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      )}

      {/* Which children the family payment covers. */}
      {family && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Label className="text-xs text-muted-foreground">Enfants :</Label>
          {siblings.map((d, i) => {
            const on = !excluded.has(d.id);
            const childBalance = Number(siblingPlans[i]?.data?.balance ?? 0);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => toggleChild(d.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors',
                  on
                    ? 'border-primary/30 bg-primary/10 font-medium text-primary'
                    : 'border-border text-muted-foreground hover:bg-muted'
                )}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
                {d.lastName} {d.firstName}
                <span className="tabular-nums opacity-70">{money(childBalance)}</span>
              </button>
            );
          })}
          {includedIds.length < 2 && (
            <span className="text-xs text-amber-700">
              Au moins deux enfants, ou repassez en « Un élève ».
            </span>
          )}
        </div>
      )}

      {body}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={pending}>Annuler</Button>
        <Button
          onClick={submit}
          disabled={
            !canSubmit
          }
        >
          <Wallet className="h-4 w-4" />
          {pending
            ? 'Enregistrement…'
            : `Encaisser${value > 0 ? ` ${money(value)}` : ''}`}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/**
 * Where the dossier (or the household) stands, in one line instead of three
 * boxed figures: the number that decides the conversation is the reste dû, the
 * other two are the context behind it.
 */
function BalanceBar({ totals, title }) {
  const pct = totals.total > 0 ? Math.min(100, (totals.paid / totals.total) * 100) : 0;
  return (
    <div className="rounded-xl border border-border/60 bg-muted/25 px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-muted-foreground">{title}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          <span className="font-semibold text-green-700">{money(totals.paid)}</span> réglés sur{' '}
          {money(totals.total)}
        </span>
      </div>
      <div className="mt-0.5 text-2xl font-bold tabular-nums text-amber-600">
        {money(totals.balance)}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/70">
        <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/**
 * One payable line — a month of the échéancier, or the inscription facture.
 * Ticking it is how the clerk builds the amount; the sub-line is what they read
 * out to the parent ("scolarité 1 200 · transport 300").
 */
function DueRow({ item, selected, cover, showChild, onToggle }) {
  const isFacture = item.kind === 'facture';
  const detail = isFacture ? item.number : breakdown(item) || 'Scolarité';
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors',
        selected ? 'bg-primary/[0.07]' : 'hover:bg-muted/50'
      )}
    >
      <span
        className={cn(
          'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-colors',
          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'
        )}
      >
        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          {isFacture && <Receipt className="h-3.5 w-3.5 shrink-0 text-sky-600" />}
          <span className="truncate text-sm font-medium">{item.label}</span>
          {/* Scolarité and services are separate échéances of the same month,
              so the row has to say which one it is. */}
          {item.kind === 'services' && (
            <span className="shrink-0 text-xs text-muted-foreground">services</span>
          )}
          {showChild && item.child && (
            <span className="shrink-0 rounded bg-muted px-1.5 py-px text-[0.7rem] text-muted-foreground">
              {item.child.firstName}
            </span>
          )}
          {item.status === 'partial' && <Badge variant="warning">partiel</Badge>}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">{detail}</span>
      </span>

      {cover && (
        <Badge variant={cover === 'full' ? 'success' : 'warning'}>
          {cover === 'full' ? 'couvert' : 'partiel'}
        </Badge>
      )}
      <span className="shrink-0 text-sm font-semibold tabular-nums">{money(rest(item))}</span>
    </button>
  );
}

/** A one-click selection (les 3 premiers mois, tout le reste dû…). */
function Quick({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
        'flex items-center px-3 py-1.5 text-xs font-medium transition-colors',
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
      )}
    >
      {children}
    </button>
  );
}
