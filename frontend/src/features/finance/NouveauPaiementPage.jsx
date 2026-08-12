import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Wallet, Users, User, Receipt, Check, StickyNote, CreditCard, ArrowRight,
  Clock, FileClock,
} from 'lucide-react';
import { needsValidation } from '@boti/finance/reglement';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Combobox } from '@/components/ui/combobox';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useCollectPlan, money, round2, breakdown, METHODS } from './useCollectPlan';
import { useRecouvrementSettings } from './finance.api';
import { dueLabel, isOverdue } from '@boti/core/echeance';
import ReceiptDocument from './ReceiptDocument';

/** Where a line stands, as the clerk reads it out: 0 % … 100 %. */
const pctOf = (paid, total) =>
  Number(total) > 0 ? Math.round((Number(paid) / Number(total)) * 100) : 0;

/**
 * Nouveau paiement — the collection desk.
 *
 * The same operation as the encaissement modal, given a screen of its own. The
 * modal is for a clerk who already found the dossier and wants it settled
 * without losing their place in a list; this is for the parent standing at the
 * counter, where finding the élève IS the first step and the whole état de
 * paiement should stay visible while the amount is typed.
 *
 * Both run on useCollectPlan, so they allocate identically — the difference is
 * layout, not arithmetic.
 */
export default function NouveauPaiementPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const [noteOpen, setNoteOpen] = useState(false);
  const [year, setYear] = useState('');

  // The reçu just written, opened straight away — the parent is still at the
  // desk, and going to look it up afterwards is the step nobody takes.
  const [receipt, setReceipt] = useState(null);

  // standaloneFamily: at a counter the clerk says what KIND of payment this is
  // before looking anyone up, and that decides who gets searched.
  const p = useCollectPlan({
    standaloneFamily: true,
    onDone: (_res, { receipt: r }) => r && setReceipt(r),
  });

  // La tolérance de l'école, qui date les mois. Lue ici plutôt que sur le plan :
  // en mode famille il n'y a pas un plan mais un par enfant, et ils portent tous
  // la même règle.
  const { data: settings } = useRecouvrementSettings();
  const graceDays = settings?.paymentGraceDays ?? 0;

  // The années present among the collectable dossiers — a real desk works one
  // année at a time, and the élève list is unusable across three of them.
  const years = useMemo(() => {
    const seen = new Map();
    for (const i of p.options) {
      if (i.academicYear?.id) seen.set(i.academicYear.id, i.academicYear.label);
    }
    return [...seen.entries()].sort((a, b) => String(b[1]).localeCompare(String(a[1])));
  }, [p.options]);

  const listed = useMemo(
    () => (year ? p.matches.filter((i) => i.academicYear?.id === year) : p.matches),
    [p.matches, year]
  );
  // A household is listed as soon as ONE of its children is in the année —
  // dropping the family because a sibling sits in another année would hide the
  // very people standing at the desk.
  const listedFamilies = useMemo(
    () =>
      year
        ? p.familyMatches.filter((g) => g.dossiers.some((d) => d.academicYear?.id === year))
        : p.familyMatches,
    [p.familyMatches, year]
  );

  /** The household being settled, for the header. */
  const household = useMemo(
    () => p.families.find((g) => g.key === p.familyKey) ?? null,
    [p.families, p.familyKey]
  );

  /**
   * The two lists the picker can show.
   *
   * ONE LINE per entry, "NOM Prénom - matricule - niveau", the way the finance
   * team already reads these lists. `keywords` is what the search matches on, so
   * a dossier stays findable by things the line does not print — the parent's
   * name for an élève, a child's name for a family.
   */
  const eleveItems = useMemo(
    () =>
      listed.map((i) => ({
        value: i.id,
        label: [
          `${(i.lastName ?? '').toUpperCase()} ${i.firstName ?? ''}`.trim(),
          i.matricule,
          i.level?.labelFr,
        ]
          .filter(Boolean)
          .join(' - '),
        meta: i.facture
          ? money(Math.max(0, Number(i.facture.totalAmount) - Number(i.facture.paidAmount)))
          : null,
        keywords: `${i.lastName} ${i.firstName} ${i.matricule ?? ''} ${i.level?.labelFr ?? ''} ${i.contactName ?? ''} ${i.academicYear?.label ?? ''}`,
      })),
    [listed]
  );

  const familyItems = useMemo(
    () =>
      listedFamilies.map((g) => ({
        value: g.key,
        label: [
          (g.name ?? '').toUpperCase(),
          `${g.dossiers.length} enfant${g.dossiers.length > 1 ? 's' : ''}`,
          g.phone,
        ]
          .filter(Boolean)
          .join(' - '),
        meta: g.reste > 0 ? money(g.reste) : null,
        keywords: `${g.name} ${g.phone ?? ''} ${g.email ?? ''} ${g.dossiers
          .map((d) => `${d.lastName} ${d.firstName} ${d.matricule ?? ''}`)
          .join(' ')}`,
      })),
    [listedFamilies]
  );

  const chosen = p.chosen;
  const facture = chosen?.facture;

  /**
   * The état de paiement: every line of the année with what is settled on it —
   * the inscription facture first, then each month. Lines that still owe
   * something are tickable; the rest are there to be read.
   */
  const dueIds = useMemo(() => new Set(p.due.map((e) => e.id)), [p.due]);

  /**
   * L'état de paiement, GROUPÉ PAR MOIS.
   *
   * Un mois porte deux échéances (scolarité et services), et en mode famille
   * cela se répète par enfant : cinq enfants sur dix mois faisaient cent lignes
   * qui se ressemblaient toutes — « août scolarité amine », « août transport
   * amine », « août scolarité imane »… Le clerc pense « août », pas « les six
   * lignes d'août ».
   *
   * Chaque mois devient donc un bloc, avec une ligne par enfant (ou une seule
   * ligne en mode élève) qui fusionne scolarité et services. Le détail reste
   * lisible en sous-titre, et cocher agit sur les échéances sous-jacentes —
   * l'API continue de recevoir des identifiants d'échéance.
   */
  const facturePart = useMemo(() => {
    if (p.family) {
      const rows = p.due.filter((e) => e.kind === 'facture');
      return rows.map((e) => ({
        ids: [e.id],
        label: 'Frais & services',
        sub: [e.child ? `${e.child.firstName}` : null, e.number].filter(Boolean).join(' · '),
        amount: Number(e.amount),
        paid: Number(e.paidAmount),
        rest: Math.max(0, Number(e.amount) - Number(e.paidAmount)),
        isFacture: true,
      }));
    }
    if (!facture) return [];
    return [{
      ids: [facture.id],
      label: 'Frais & services',
      sub: facture.number,
      amount: Number(facture.totalAmount),
      paid: Number(facture.paidAmount),
      rest: Math.max(0, Number(facture.totalAmount) - Number(facture.paidAmount)),
      isFacture: true,
    }];
  }, [p.family, p.due, facture]);

  const monthGroups = useMemo(() => {
    // Famille : uniquement ce qui est encore dû. Élève : toute l'année, pour
    // que le parent puisse demander « et septembre ? ».
    const source = p.family
      ? p.due.filter((e) => e.kind !== 'facture')
      : (p.plan?.echeances ?? []);

    const byMonth = new Map();
    for (const e of source) {
      const key = e.period ? new Date(e.period).getTime() : e.label;
      if (!byMonth.has(key)) {
        byMonth.set(key, { key, label: e.label, period: e.period, children: new Map() });
      }
      const g = byMonth.get(key);
      // En mode élève il n'y a qu'un « enfant » implicite.
      const childKey = e.child?.id ?? '__solo__';
      if (!g.children.has(childKey)) {
        g.children.set(childKey, {
          key: `${key}:${childKey}`,
          name: e.child ? `${e.child.firstName}` : null,
          ids: [],
          entries: [],
          amount: 0,
          paid: 0,
          parts: [],
          prepaid: true,
        });
      }
      const c = g.children.get(childKey);
      c.ids.push(e.id);
      c.amount = round2(c.amount + Number(e.amount));
      c.paid = round2(c.paid + Number(e.paidAmount));
      c.parts.push(breakdown(e) || (e.kind === 'services' ? 'Services' : 'Scolarité'));
      // Chaque NATURE reste réglable seule : la scolarité et les services d'un
      // mois sont deux échéances, et un parent peut vouloir régler l'école sans
      // le transport — ou renoncer à un service optionnel. Les fusionner
      // supprimerait ce choix.
      c.entries.push({
        id: e.id,
        kind: e.kind,
        label: e.kind === 'services' ? 'Services' : 'Scolarité',
        sub: breakdown(e) || (e.kind === 'services' ? 'Services' : 'Scolarité'),
        amount: Number(e.amount),
        paid: Number(e.paidAmount),
        rest: round2(Math.max(0, Number(e.amount) - Number(e.paidAmount))),
        prepaid: e.status === 'facture',
      });
      // Le mois n'est "sur facture" que si TOUTES ses natures le sont.
      if (e.status !== 'facture') c.prepaid = false;
    }

    return [...byMonth.values()]
      .sort((a, b) => new Date(a.period ?? 0) - new Date(b.period ?? 0))
      .map((g) => {
        const children = [...g.children.values()].map((c) => ({
          ...c,
          // 'scolarite' avant 'services' — l'ordre dans lequel l'argent s'impute.
          entries: c.entries.sort((a, b) => a.kind.localeCompare(b.kind)),
          rest: round2(Math.max(0, c.amount - c.paid)),
          sub: c.parts.filter(Boolean).join(' · '),
        }));
        return {
          ...g,
          children,
          ids: children.flatMap((c) => c.ids),
          amount: round2(children.reduce((s, c) => s + c.amount, 0)),
          paid: round2(children.reduce((s, c) => s + c.paid, 0)),
          rest: round2(children.reduce((s, c) => s + c.rest, 0)),
        };
      });
  }, [p.family, p.due, p.plan]);

  const methodMeta = METHODS.find((m) => m.value === p.method);
  // Chèque et virement : la somme est enregistrée puis validée en banque. Le
  // bouton, l'icône et le document remis au parent changent avec.
  const deferred = needsValidation(p.method);
  const progress = pctOf(p.totals.paid, p.totals.total);

  return (
    // Le pied de page collant, sur mobile, se superpose au bas de la page :
    // on lui réserve la place plutôt que de lui laisser masquer un montant.
    <div className="space-y-5 pb-24 lg:pb-0">
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <Wallet className="h-4 w-4" /> Encaissement
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Nouveau paiement
              </h1>
              <p className="mt-1 max-w-2xl text-sm opacity-90">
                Encaissez la facture d'inscription et les mois de scolarité en une seule opération.
              </p>
            </div>
            <Button
              variant="outline"
              className="border-white/30 bg-white/15 text-primary-foreground hover:bg-white/25 hover:text-primary-foreground"
              onClick={() => navigate('/finance/encaissements')}
            >
              <Receipt className="h-4 w-4" /> Voir les encaissements
            </Button>
          </div>

          {/* Le reste à encaisser, dans le bandeau : c'est la somme que le clerc
              annonce au parent, et elle ne doit pas se chercher plus bas.
              `balance` et non `totals.balance` — c'est le chiffre qui inclut la
              facture d'inscription, celui-là même que le bouton encaisse. */}
          {(p.family ? p.familyKey : p.inscriptionId) && !p.isLoading && !p.loadingFamily && (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide opacity-75">
                Reste à encaisser
              </p>
              <p className="text-3xl font-bold leading-none tabular-nums">{money(p.balance)}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Qui paie — le TYPE d'abord, il décide de ce qu'on cherche ensuite. */}
      <Card className="rounded-2xl">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="grid grid-cols-2 gap-2 sm:w-[26rem]">
              <ModeCard
                active={!p.family}
                onClick={() => p.setMode('eleve')}
                icon={User}
                title="Paiement individuel"
                hint="un seul élève"
              />
              <ModeCard
                active={p.family}
                onClick={() => p.setMode('famille')}
                icon={Users}
                title="Paiement famille"
                hint="tous les enfants"
              />
            </div>

            <div className="ml-auto space-y-1">
              <Label className="text-xs">Année scolaire</Label>
              <Select
                className="h-10 w-auto min-w-36"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              >
                <option value="">Toutes</option>
                {years.map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </Select>
            </div>
          </div>

          {/* Un seul contrôle : on tape dans la liste elle-même, et ce qu'elle
              liste suit le type de paiement. */}
          <div className="border-t border-border/60 pt-3">
            <Label className="text-xs">{p.family ? 'Famille' : 'Élève'}</Label>
            <Combobox
              className="mt-1 max-w-xl"
              clearable
              loading={p.loadingDossiers}
              value={p.family ? p.familyKey : p.pickedId}
              onChange={(v) => (p.family ? p.pickFamily(v) : p.pick(v))}
              items={p.family ? familyItems : eleveItems}
              placeholder={
                p.family ? 'Rechercher une famille…' : 'Rechercher un élève…'
              }
              searchPlaceholder={
                p.family ? 'Nom du parent, téléphone, enfant…' : "Nom, prénom, matricule…"
              }
              emptyText={
                p.family
                  ? 'Aucune famille facturée ne correspond.'
                  : 'Aucun élève facturé ne correspond.'
              }
            />
          </div>
        </CardContent>
      </Card>

      {(p.family ? !p.familyKey : !p.inscriptionId) ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <Wallet className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">
              {p.family ? 'Choisissez une famille pour commencer' : 'Choisissez un élève pour commencer'}
            </p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Seuls les dossiers déjà facturés apparaissent : la scolarité s'encaisse une fois
              la facture d'inscription générée.
            </p>
          </CardContent>
        </Card>
      ) : p.isLoading || p.loadingFamily ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="h-96 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-72 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      ) : (
        <>
          {/* L'élève et où il en est. */}
          {chosen && !p.family && (
            <Card className="rounded-2xl">
              <CardContent className="flex flex-wrap items-center gap-4 p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                  {`${chosen.lastName?.[0] ?? ''}${chosen.firstName?.[0] ?? ''}`.toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-base font-bold">
                    {chosen.lastName} {chosen.firstName}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    {chosen.matricule && <span>Matricule {chosen.matricule}</span>}
                    {chosen.level?.labelFr && <span>· {chosen.level.labelFr}</span>}
                    {chosen.academicYear?.label && <span>· {chosen.academicYear.label}</span>}
                  </div>
                </div>

                {/* Services souscrits — ce que le parent paie, en un coup d'œil. */}
                {(chosen.services || []).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {chosen.services.map((s) => (
                      <Badge key={s.serviceId ?? s.service?.id} variant="muted">
                        {s.service?.name ?? 'Service'}
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="ml-auto min-w-52">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">Scolarité de l'année</span>
                    <span className="tabular-nums">
                      <span className="font-bold text-emerald-700">{money(p.totals.paid)}</span>
                      <span className="text-muted-foreground"> / {money(p.totals.total)}</span>
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {progress} % réglé · à encaisser {money(p.balance)}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* La famille et où elle en est. */}
          {p.family && household && (
            <Card className="rounded-2xl">
              <CardContent className="flex flex-wrap items-center gap-4 p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Users className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-base font-bold">{household.name}</div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>
                      {household.dossiers.length} enfant{household.dossiers.length > 1 ? 's' : ''} facturé
                      {household.dossiers.length > 1 ? 's' : ''}
                    </span>
                    {household.phone && <span>· {household.phone}</span>}
                  </div>
                </div>
                <div className="ml-auto min-w-52">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">Scolarité + frais</span>
                    <span className="tabular-nums">
                      <span className="font-bold text-emerald-700">{money(p.totals.paid)}</span>
                      <span className="text-muted-foreground"> / {money(p.totals.total)}</span>
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                      style={{ width: `${pctOf(p.totals.paid, p.totals.total)}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                    à encaisser {money(p.balance)}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Quels enfants la famille règle. */}
          {p.family && (
            <Card className="rounded-2xl">
              <CardContent className="flex flex-wrap items-center gap-2 p-4">
                <Label className="text-xs text-muted-foreground">Enfants :</Label>
                {p.siblings.map((d, i) => {
                  const on = !p.excluded.has(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => p.toggleChild(d.id)}
                      className={cn(
                        'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors',
                        on
                          ? 'border-primary/30 bg-primary/10 font-medium text-primary'
                          : 'border-border text-muted-foreground hover:bg-muted'
                      )}
                    >
                      {on && <Check className="h-3 w-3" strokeWidth={3} />}
                      {d.lastName} {d.firstName}
                      {/* L'année : une famille peut avoir un dossier sur deux
                          années, et le versement les couvre tous les deux.
                          Le filtre en haut ne trie que la LISTE. */}
                      {d.academicYear?.label && (
                        <span className="opacity-60">{d.academicYear.label}</span>
                      )}
                      <span className="tabular-nums opacity-70">
                        {money(Number(p.siblingPlans[i]?.data?.balance ?? 0))}
                      </span>
                    </button>
                  );
                })}
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  Reste famille : <strong className="text-amber-600">{money(p.totals.balance)}</strong>
                </span>
              </CardContent>
            </Card>
          )}

          {!p.due.length ? (
            <Card className="rounded-2xl">
              <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="h-6 w-6" strokeWidth={3} />
                </span>
                <p className="text-base font-semibold">
                  {p.family ? 'Cette famille est à jour' : 'Ce dossier est entièrement réglé'}
                </p>
                <p className="max-w-lg text-sm text-muted-foreground">
                  {p.family
                    ? "Aucune échéance n'est due pour les enfants cochés — décochez-en un, ou choisissez une autre famille."
                    : "Ni facture ni échéance en attente : il n'y a rien à encaisser sur ce dossier."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
              {/* ÉTAT DE PAIEMENT */}
              <Card className="overflow-hidden rounded-2xl">
                <CardContent className="p-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
                    <h2 className="text-sm font-bold uppercase tracking-wide">État de paiement</h2>
                    <div className="flex flex-wrap items-center gap-1">
                      {p.duePeriods.length > 1 && (
                        <>
                          <Quick onClick={() => p.pickMonths(1)}>
                            1 mois
                          </Quick>
                          <Quick onClick={() => p.pickMonths(3)}>
                            3 mois
                          </Quick>
                        </>
                      )}
                      <Quick onClick={() => p.pickLines(p.due.map((e) => e.id))}>
                        Tout ({money(p.balance)})
                      </Quick>
                      {p.picked.size > 0 && <Quick onClick={() => p.pickLines([])}>Effacer</Quick>}
                    </div>
                  </div>

                  <div className="divide-y divide-border/50">
                    {/* La facture d'inscription en premier — l'inscription
                        précède l'année qu'elle ouvre, et c'est l'ordre dans
                        lequel l'argent s'impute. */}
                    {facturePart.map((f) => (
                      <StatementRow
                        key={f.ids.join()}
                        label={f.label}
                        sub={f.sub}
                        amount={f.amount}
                        paid={f.paid}
                        rest={f.rest}
                        isFacture
                        payable={canWrite && f.ids.some((id) => dueIds.has(id))}
                        selected={f.ids.every((id) => p.picked.has(id))}
                        cover={p.coverage[f.ids[0]]}
                        onToggle={() => p.toggleLines(f.ids)}
                      />
                    ))}

                    {monthGroups.map((g) => {
                      const payableIds = g.ids.filter((id) => dueIds.has(id));
                      const groupOn = payableIds.length > 0 && payableIds.every((id) => p.picked.has(id));
                      return (
                        <div key={g.key}>
                          {/* L'en-tête du mois : cocher ici prend le mois entier,
                              tous enfants et toutes natures confondus. */}
                          <StatementRow
                            label={g.label}
                            sub={
                              g.children.length > 1
                                ? `${g.children.length} enfants`
                                : g.children[0]?.sub
                            }
                            amount={g.amount}
                            paid={g.paid}
                            rest={g.rest}
                            isMonth
                            due={g.rest > 0.001 ? dueLabel(g.period, graceDays) : null}
                            overdue={isOverdue(g.period, graceDays)}
                            payable={canWrite && payableIds.length > 0}
                            selected={groupOn}
                            onToggle={() => p.toggleLines(payableIds)}
                          />
                          {g.children.map((c) => {
                            const cPayable = c.ids.filter((id) => dueIds.has(id));
                            // Une seule nature : la ligne enfant EST l'échéance,
                            // pas la peine de la redire en dessous. Deux ou
                            // plus : chacune se coche seule, pour régler la
                            // scolarité sans le transport.
                            const split = c.entries.length > 1;
                            const showChild = g.children.length > 1 || split;
                            return (
                              <div key={c.key}>
                                {showChild && (
                                  <StatementRow
                                    nested
                                    label={c.name ?? 'Ce mois'}
                                    sub={split ? null : c.sub}
                                    amount={c.amount}
                                    paid={c.paid}
                                    rest={c.rest}
                                    payable={canWrite && cPayable.length > 0}
                                    selected={cPayable.length > 0 && cPayable.every((id) => p.picked.has(id))}
                                    cover={split ? null : p.coverage[c.ids[0]]}
                                    onToggle={() => p.toggleLines(cPayable)}
                                  />
                                )}
                                {split &&
                                  c.entries.map((en) => (
                                    <StatementRow
                                      key={en.id}
                                      nested
                                      deep
                                      label={en.label}
                                      sub={en.sub}
                                      amount={en.amount}
                                      paid={en.paid}
                                      rest={en.rest}
                                      prepaid={en.prepaid}
                                      payable={canWrite && dueIds.has(en.id)}
                                      selected={p.picked.has(en.id)}
                                      cover={p.coverage[en.id]}
                                      onToggle={() => p.toggleLine(en.id)}
                                    />
                                  ))}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* DÉTAILS DU PAIEMENT */}
              <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
                <Card className="rounded-2xl">
                  <CardContent className="space-y-4 p-4">
                    <div>
                      <Label className="text-xs text-muted-foreground">Montant encaissé</Label>
                      {/* Le champ le plus gros de l'écran : c'est la somme qu'on
                          relit à voix haute devant le parent avant de valider. */}
                      <div className="relative mt-1.5">
                        <Input
                          type="number"
                          min={0}
                          inputMode="decimal"
                          placeholder="0"
                          disabled={!canWrite}
                          className="h-16 border-primary/25 pr-14 text-3xl font-bold tabular-nums"
                          value={p.amount}
                          onChange={(e) => p.setAmount(e.target.value)}
                        />
                        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base font-bold text-muted-foreground">
                          DH
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {p.picked.size
                          ? `${p.picked.size} ligne(s) sélectionnée(s) — le versement leur est affecté.`
                          : "Sans sélection, le versement règle les lignes les plus anciennes d'abord."}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Mode de paiement</Label>
                      <Select
                        className="h-11"
                        value={p.method}
                        disabled={!canWrite}
                        onChange={(e) => p.setMethod(e.target.value)}
                      >
                        {METHODS.map((m) => (
                          <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                      </Select>
                    </div>

                    {methodMeta?.ref && (
                      <div className="space-y-1">
                        <Label className="text-xs">Référence</Label>
                        <Input
                          className="h-11"
                          value={p.reference}
                          disabled={!canWrite}
                          onChange={(e) => p.setReference(e.target.value)}
                          placeholder={methodMeta.ref}
                        />
                      </div>
                    )}

                    {noteOpen || p.note ? (
                      <div className="space-y-1">
                        <Label className="text-xs">Remarques</Label>
                        <Input
                          className="h-11"
                          value={p.note}
                          disabled={!canWrite}
                          onChange={(e) => p.setNote(e.target.value)}
                          placeholder="Optionnel"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setNoteOpen(true)}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <StickyNote className="h-3.5 w-3.5" /> Ajouter une remarque
                      </button>
                    )}

                    {/* Le partage entre enfants, avant écriture. */}
                    {p.family && p.value > 0 && (
                      <div className="rounded-xl border border-border/60 bg-muted/25 p-3">
                        <div className="mb-2 text-xs font-semibold">Répartition</div>
                        <div className="space-y-1.5">
                          {p.splitByChild.map(({ child, amount: part }) => (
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

                    {/* Un chèque ou un virement n'est pas de l'argent : il est
                        ENREGISTRÉ, et la créance de la famille ne bouge qu'une
                        fois la banque constatée. Le dire avant le clic, pas
                        après — le clerc annonce au parent ce qui va se passer. */}
                    {deferred && (
                      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            {methodMeta?.label} — enregistré, pas encaissé
                          </p>
                          <p className="mt-0.5">
                            Le solde de la famille ne changera qu'une fois le règlement validé
                            par l'administration. Le parent reçoit un récépissé, pas un reçu.
                          </p>
                        </div>
                      </div>
                    )}

                    {canWrite ? (
                      <Button className="w-full" size="lg" onClick={p.submit} disabled={!p.canSubmit}>
                        {deferred ? <FileClock className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                        {p.pending
                          ? 'Enregistrement…'
                          : `${deferred ? 'Enregistrer' : 'Encaisser'}${p.value > 0 ? ` ${money(p.value)}` : ''}`}
                      </Button>
                    ) : (
                      <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                        Vous n'avez pas le droit d'encaisser (finance:write).
                      </p>
                    )}
                  </CardContent>
                </Card>

                <button
                  type="button"
                  onClick={() => navigate('/finance/journal')}
                  className="flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-primary"
                >
                  <CreditCard className="h-3.5 w-3.5" /> Journal des paiements
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ------------------------------------------- la barre d'encaissement
          Sur un écran étroit, le panneau de droite passe SOUS l'état de
          paiement : sur une famille de quatre enfants et dix mois, le bouton se
          retrouve à deux écrans du montant qu'on vient de taper. La barre
          collée en bas le ramène sous le pouce. Même `p.submit`, mêmes gardes —
          seulement un second accès au même geste, et jamais sur grand écran, où
          le panneau reste visible tout seul. */}
      {canWrite
        && p.due.length > 0
        && (p.family ? p.familyKey : p.inscriptionId)
        && !p.isLoading
        && !p.loadingFamily && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">Reste à encaisser</span>
              <span className="block text-lg font-bold tabular-nums">{money(p.balance)}</span>
            </span>
            <Button size="lg" className="min-w-44" onClick={p.submit} disabled={!p.canSubmit}>
              {deferred ? <FileClock className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
              {p.pending
                ? 'Enregistrement…'
                : `${deferred ? 'Enregistrer' : 'Encaisser'}${p.value > 0 ? ` ${money(p.value)}` : ''}`}
            </Button>
          </div>
        </div>
      )}

      {/* Le reçu, ouvert dès que l'argent est enregistré. */}
      {receipt && (
        <ReceiptDocument kind={receipt.kind} id={receipt.id} onClose={() => setReceipt(null)} />
      )}
    </div>
  );
}

/**
 * One line of the état de paiement: what it is, how much of it is settled, and
 * whether this payment is taking it. A fully settled line stays listed — the
 * parent asks "et septembre ?" and the answer must be on screen — but it cannot
 * be ticked.
 */
function StatementRow({
  label, sub, amount, paid, rest, payable, selected, cover, onToggle, due, overdue = false,
  isFacture = false, isMonth = false, nested = false, deep = false, prepaid = false,
}) {
  const done = rest <= 0.001;
  const pct = pctOf(paid, amount);

  return (
    <button
      type="button"
      onClick={payable ? onToggle : undefined}
      disabled={!payable}
      className={cn(
        'flex w-full items-center gap-3 px-4 text-left transition-colors',
        // Trois niveaux : le mois, l'enfant, la nature. Chacun en retrait et un
        // peu plus discret que le précédent.
        deep ? 'py-1 pl-[4.5rem]' : nested ? 'py-1.5 pl-11' : 'py-2.5',
        selected ? 'bg-primary/[0.07]' : payable ? 'hover:bg-muted/50' : 'cursor-default',
        done && 'opacity-60'
      )}
    >
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-md border transition-colors',
          nested ? 'h-4 w-4' : 'h-[18px] w-[18px]',
          selected
            ? 'border-primary bg-primary text-primary-foreground'
            // Soldé : aplat plein, comme partout ailleurs. En vert pâle, la
            // ligne réglée se confondait avec une ligne simplement grisée.
            : done
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-border bg-card'
        )}
      >
        {(selected || done) && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          {isFacture && <Receipt className="h-3.5 w-3.5 shrink-0 text-sky-600" />}
          <span
            className={cn(
              'truncate',
              deep ? 'text-xs text-muted-foreground' : 'text-sm',
              nested || deep ? 'font-normal' : 'font-semibold',
              isMonth && 'capitalize'
            )}
          >
            {label}
          </span>
          {prepaid && <Badge variant="secondary">sur facture</Badge>}
          {/* La date limite du mois : c'est la question que le parent pose au
              comptoir, et « septembre 2026 » n'y répond pas. En RETARD, elle
              passe en aplat rouge — un mois dépassé n'est pas une nuance
              d'ambre, c'est ce qu'on réclame en premier. */}
          {due && (
            <span
              className={cn(
                'inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold',
                overdue ? 'bg-red-600 text-white' : 'bg-muted text-muted-foreground'
              )}
            >
              {due}
            </span>
          )}
          {cover && (
            <span
              className={cn(
                'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-bold text-white',
                cover === 'full' ? 'bg-emerald-600' : 'bg-amber-500'
              )}
            >
              {cover === 'full' ? 'couvert' : 'partiel'}
            </span>
          )}
        </span>
        {sub && (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{sub}</span>
        )}
      </span>

      {/* Le MONTANT d'abord, le pourcentage ensuite : au comptoir on annonce des
          dirhams, pas des pourcentages — et c'est le reste dû qui se recopie sur
          le reçu. L'ordre inverse faisait lire « 40 % » là où il fallait lire
          « reste 1 800 DH ». */}
      <span className="w-28 shrink-0 text-right">
        <span
          className={cn(
            'block font-bold tabular-nums',
            deep ? 'text-xs' : 'text-sm',
            done ? 'text-emerald-700' : rest > 0 ? 'text-amber-700' : 'text-foreground'
          )}
        >
          {done ? money(amount) : `reste ${money(rest)}`}
        </span>
        <span className="block text-xs text-muted-foreground tabular-nums">{pct} % réglé</span>
      </span>
    </button>
  );
}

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

/**
 * Individuel or famille — the first decision, and the one that decides whether
 * the clerk then searches for a child or for a parent. Big enough to be a
 * choice rather than a toggle someone discovers later.
 */
function ModeCard({ active, onClick, icon: Icon, title, hint }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all',
        active
          ? 'border-primary bg-primary/[0.07] shadow-sm ring-1 ring-primary/20'
          : 'border-border hover:border-primary/40 hover:bg-muted/40'
      )}
    >
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
          active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0">
        <span className={cn('block truncate text-sm font-semibold', active && 'text-primary')}>
          {title}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}
