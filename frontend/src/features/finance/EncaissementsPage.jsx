import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import {
  Wallet, ArrowLeft, FileText, Trash2, Users, Phone, Mail, ChevronRight, HandCoins,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { inscriptionsResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';
import DossierManager from '@/features/schooling/DossierManager';
import FactureBuilder from './FactureBuilder';
import EncaissementDialog from './EncaissementDialog';
import { useEncaissements, useRemoveEncaissement } from './finance.api';
import { groupByParent, groupStatuses, parentKey } from './parent';
import { formatDate as fmt, cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const STATUS_TABS = [
  { value: 'pending_validation', label: 'À facturer' },
  { value: 'validated', label: 'À encaisser' },
  { value: 'completed', label: 'Réglées' },
  { value: 'all', label: 'Toutes' },
  // The scolarité cash journal, not a dossier status — kept in the same strip
  // because it is the same question: "what money came in?", but set apart by a
  // divider so it does not read as a fifth filter.
  { value: 'journal', label: 'Journal scolarité', apart: true },
];
const STATUS_LABEL = { pending_validation: 'à facturer', validated: 'à payer', completed: 'réglée' };
const statusVariant = (s) =>
  s === 'completed' ? 'success' : s === 'pending_validation' ? 'secondary' : 'warning';

/**
 * Encaissements — the FINANCE-owned view of validated inscription dossiers. Here
 * the finance team records payments and signs (→ reçu + élève). Separate from the
 * reception's inscription management. Guarded by `finance:read` (write for actions).
 * A dossier can be deep-linked via ?dossier=<inscriptionId> (from the fiche).
 */
export default function EncaissementsPage() {
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('pending_validation');
  const openId = params.get('dossier');
  const openParent = params.get('parent');
  // The encaissement dialog: null = closed, { inscription } = that dossier's
  // scolarité, { dossiers } = pick among a family's children, {} = opened from
  // the header button, which picks from the whole école.
  const [encaissing, setEncaissing] = useState(null);

  const isJournal = status === 'journal';

  // Finance only cares about dossiers that have a facture: validated + completed.
  const { data: inscriptions, isLoading } = inscriptionsResource.useList({
    type: 'new',
    ...(status === 'all' || isJournal ? {} : { status }),
  });

  // When deep-linked to a dossier, make sure it's found regardless of the tab.
  const { data: allDossiers } = inscriptionsResource.useList({ type: 'new' });
  const open = openId ? (allDossiers || []).find((i) => i.id === openId) : null;

  // One row per household. Grouped from the FILTERED list so a tab keeps its
  // meaning: "à facturer" shows families that have something to bill, counting
  // only those children.
  const families = useMemo(() => groupByParent(inscriptions), [inscriptions]);

  // The fiche, on the other hand, is the whole household whatever the tab —
  // opening a family to bill one child must not hide the sibling already billed.
  const family = useMemo(
    () => (openParent ? groupByParent(allDossiers).find((g) => g.key === openParent) : null),
    [openParent, allDossiers]
  );

  const setQuery = (key, value) => {
    const next = new URLSearchParams(params);
    // The two views are exclusive: opening one closes the other.
    next.delete('dossier');
    next.delete('parent');
    if (value) next.set(key, value);
    setParams(next);
  };
  const setDossier = (id) => setQuery('dossier', id);
  const setParent = (key) => setQuery('parent', key);

  // How many children the open dossier's household has — drives the "fiche
  // parent" shortcut on the single-dossier view.
  const siblingCount = open
    ? (allDossiers || []).filter((i) => parentKey(i) === parentKey(open)).length
    : 0;

  // Fiche encaissement of a household: every child of the parent, one section
  // each, with the family's balance on top.
  if (openParent) {
    return (
      <ParentFiche
        family={family}
        canWrite={canWrite}
        onBack={() => setQuery(null, null)}
        onEncaisser={(dossiers, inscription) => setEncaissing({ dossiers, inscription })}
        onGenerated={() => setStatus('validated')}
        dialog={
          encaissing && (
            <EncaissementDialog
              inscription={encaissing.inscription}
              dossiers={encaissing.dossiers}
              onClose={() => setEncaissing(null)}
            />
          )
        }
      />
    );
  }

  // Detail view: one dossier's payment/signature. Kept for the deep links that
  // point at a single dossier (the inscription fiche, the payments journal).
  if (openId) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => setDossier(null)} title="Retour">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold">
              {open ? `${open.lastName} ${open.firstName}` : 'Dossier'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {open ? `${open.level?.labelFr ?? ''} · ${open.academicYear?.label ?? ''}` : ''} — encaissement & signature
            </p>
          </div>
          {/* Arriving here from a deep link, the sibling dossiers are one click
              away rather than invisible. */}
          {open && siblingCount > 1 && (
            <Button variant="outline" size="sm" className="ml-auto"
              onClick={() => setParent(parentKey(open))}>
              <Users className="h-4 w-4" /> Fiche parent ({siblingCount} enfants)
            </Button>
          )}
        </div>

        {/* Secretary note (from the prospect) — visible to finance. */}
        {open?.prospect?.note && <SecretaryNote note={open.prospect.note} />}

        <Card>
          <CardContent className="pt-6">
            {open && !open.facture ? (
              // Not yet billed: finance picks services + remise and generates the facture.
              <FactureBuilder inscription={open} canWrite={canWrite} onGenerated={() => setStatus('validated')} />
            ) : (
              // Billed: record payments + sign.
              <DossierManager inscriptionId={openId} canWrite={canWrite} />
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // List view.
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h1 className="text-xl font-bold tracking-tight">Encaissements</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Dossiers reçus de l'accueil : générez la facture, encaissez, puis signez pour émettre
            le reçu et créer l'élève.
          </p>
        </div>
        {/* Encaisser sans chercher la ligne d'abord se fait au poste de saisie,
            qui cherche l'élève ou la famille lui-même. */}
        {canWrite && (
          <Button onClick={() => navigate('/finance/nouveau-paiement')}>
            <HandCoins className="h-4 w-4" /> Nouveau paiement
          </Button>
        )}
      </div>

      {/* One segmented control instead of a row of competing buttons. */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
        {STATUS_TABS.map((t) => (
          <span key={t.value} className="contents">
            {t.apart && <span className="mx-1 h-5 w-px bg-border" />}
            <button
              type="button"
              onClick={() => setStatus(t.value)}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
                status === t.value
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          </span>
        ))}
      </div>

      {isJournal ? (
        <EncaissementsJournal canWrite={canWrite} />
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !inscriptions?.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Aucun dossier {status === 'validated' ? 'à encaisser' : status === 'completed' ? 'réglé' : ''}.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Parent</TableHead>
                  <TableHead>Enfants</TableHead>
                  {/* Total, payé et reste tenaient trois colonnes pour une seule
                      question : ce qui reste. Les deux autres sont la légende. */}
                  <TableHead className="text-right">Reste dû</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {families.map((g) => {
                  // Only billed dossiers are collectable — what the "Encaisser"
                  // shortcut hands to the dialog.
                  const billed = g.dossiers.filter((d) => d.facture);
                  return (
                    <TableRow key={g.key} className="cursor-pointer"
                      onClick={() => setParent(g.key)}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Initials name={g.name} className="h-9 w-9 text-xs" />
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{g.name}</div>
                            {g.phone && (
                              <div className="text-xs text-muted-foreground">{g.phone}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {g.dossiers.map((d) => (
                            <span
                              key={d.id}
                              className="inline-flex items-baseline gap-1 rounded-md bg-muted px-2 py-0.5 text-xs"
                            >
                              <span className="font-medium">{d.firstName}</span>
                              {d.level?.labelFr && (
                                <span className="text-muted-foreground">{d.level.labelFr}</span>
                              )}
                            </span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {g.total ? (
                          <>
                            <div
                              className={cn(
                                'font-semibold tabular-nums',
                                g.reste > 0 ? 'text-amber-600' : 'text-green-700'
                              )}
                            >
                              {g.reste > 0 ? money(g.reste) : 'Réglé'}
                            </div>
                            <div className="text-xs text-muted-foreground tabular-nums">
                              {money(g.paid)} / {money(g.total)}
                            </div>
                          </>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {groupStatuses(g).map((s) => (
                            <Badge key={s} variant={statusVariant(s)}>{STATUS_LABEL[s] ?? s}</Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {/* La ligne entière ouvre la fiche — un seul bouton
                            suffit, pour l'action qui ne s'y trouve pas d'office. */}
                        <div className="flex items-center justify-end gap-1">
                          {canWrite && billed.length > 0 && (
                            <Button size="sm" variant="outline"
                              onClick={(e) => { e.stopPropagation(); setEncaissing({ dossiers: billed }); }}>
                              <Wallet className="h-3.5 w-3.5" /> Encaisser
                            </Button>
                          )}
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {encaissing && (
        <EncaissementDialog
          inscription={encaissing.inscription}
          dossiers={encaissing.dossiers}
          onClose={() => setEncaissing(null)}
        />
      )}
    </div>
  );
}

/**
 * Fiche encaissement of a HOUSEHOLD — the parent, the family balance, then ONE
 * child at a time.
 *
 * Finance deals with the family: the parent at the desk pays for both children
 * in one visit, and the clerk needs the household balance before anything else.
 * The dossiers themselves never merge — each child has its own facture, its own
 * échéancier and its own signature.
 *
 * The children sit behind a switcher rather than stacked down the page. A
 * facture builder (or a dossier manager) is a full screen of controls on its
 * own; two of them in a column meant scrolling past the first child's services
 * and remises to reach the second, with no way to see where either stood. The
 * switcher shows every child's status and balance at a glance and opens exactly
 * one workspace.
 *
 * Identity and money share ONE card: they are read together — "qui, et combien
 * reste-t-il ?" — and two stacked cards pushed the actual work below the fold.
 */
function ParentFiche({ family, canWrite, onBack, onEncaisser, onGenerated, dialog }) {
  // Which child's dossier is open. Null = "not chosen yet", which resolves to
  // the first one needing attention, so the clerk lands on the useful child.
  const [openChild, setOpenChild] = useState(null);

  const children = family?.dossiers ?? [];
  const active =
    children.find((d) => d.id === openChild) ??
    children.find((d) => !d.facture) ??
    children.find((d) => d.facture && d.facture.paidAmount < d.facture.totalAmount) ??
    children[0];

  /**
   * PIN the resolved child.
   *
   * The default above answers "who needs attention" — and the moment the clerk
   * settles that child, they stop needing attention and the derivation picks
   * someone else. Encaisser oumaima's facture and the fiche jumped to the first
   * sibling, mid-workflow, with the signature still to do.
   *
   * Resolving once and storing it makes the tab the clerk's, not the data's.
   * Only fires while nothing is chosen, so it never fights a click.
   */
  useEffect(() => {
    if (!openChild && active?.id) setOpenChild(active.id);
  }, [openChild, active?.id]);

  if (!family) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Retour
        </Button>
        <p className="text-sm text-muted-foreground">Famille introuvable.</p>
      </div>
    );
  }

  const billed = children.filter((d) => d.facture);
  // Where each child stands — the family's progress is counted in children, not
  // in a percentage of an amount that does not yet include the unbilled ones.
  const settledCount = children.filter(
    (d) => d.facture && Number(d.facture.paidAmount) >= Number(d.facture.totalAmount) - 0.001
  ).length;
  const dueCount = children.filter(
    (d) => d.facture && Number(d.facture.paidAmount) < Number(d.facture.totalAmount) - 0.001
  ).length;

  return (
    <div className="space-y-5">
      <Card>
        {/* Qui. */}
        <CardContent className="flex flex-wrap items-center gap-4 p-5">
          <Button variant="outline" size="icon" onClick={onBack} title="Retour à la liste">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Initials name={family.name} />
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight">{family.name}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {children.length} enfant{children.length > 1 ? 's' : ''}
              </span>
              {family.phone && (
                <a href={`tel:${family.phone}`} className="flex items-center gap-1 hover:text-foreground">
                  <Phone className="h-3.5 w-3.5" /> {family.phone}
                </a>
              )}
              {family.email && (
                <a href={`mailto:${family.email}`} className="flex items-center gap-1 hover:text-foreground">
                  <Mail className="h-3.5 w-3.5" /> {family.email}
                </a>
              )}
            </div>
          </div>
          {/* Ouvre sur l'enfant affiché : le clerc le regarde déjà, lui
              redemander lequel dans une liste de quatre est une question dont
              il a la réponse sous les yeux. */}
          {canWrite && billed.length > 0 && (
            <Button className="ml-auto" onClick={() => onEncaisser(billed, active)}>
              <Wallet className="h-4 w-4" /> Encaisser
            </Button>
          )}
        </CardContent>

        {/* Combien. Before anything is billed the figures would all read "—",
            which says nothing — so the strip states what is pending instead. */}
        <div className="border-t border-border/60 px-5 py-4">
          {family.total > 0 ? (
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <div className="flex flex-wrap gap-x-8 gap-y-3">
                <Figure
                  label="Reste dû"
                  value={money(family.reste)}
                  // Only green when the family is genuinely clear: 0 DH owed on
                  // the billed part while other children await invoicing is not
                  // "nothing to collect".
                  tone={family.reste > 0 ? 'warn' : family.unbilled > 0 ? 'neutral' : 'good'}
                  strong
                />
                <Figure label="Payé" value={money(family.paid)} tone="good" />
                <Figure label="Total facturé" value={money(family.total)} />
                <Figure
                  label="À facturer"
                  value={family.unbilled ? `${family.unbilled} dossier(s)` : 'Aucun'}
                  tone={family.unbilled ? 'warn' : 'muted'}
                />
              </div>

              {/* ONE SEGMENT PER CHILD, not a percentage of money.

                  A money bar can only measure what has been billed, so a family
                  with two children still to invoice showed a full green bar at
                  "100 % réglé" — and no caption undoes what a solid green bar
                  says. Counting children is something we actually know: two
                  green segments out of four cannot be read as "complete". */}
              <div className="min-w-48 flex-1">
                <div className="flex gap-1">
                  {children.map((d) => {
                    const f = d.facture;
                    const settled = f && Number(f.paidAmount) >= Number(f.totalAmount) - 0.001;
                    return (
                      <div
                        key={d.id}
                        title={`${d.lastName} ${d.firstName} — ${
                          !f ? 'à facturer' : settled ? 'réglé' : 'reste à payer'
                        }`}
                        className={cn(
                          'h-1.5 flex-1 rounded-full transition-colors',
                          !f
                            ? 'bg-amber-100 ring-1 ring-inset ring-amber-300'
                            : settled
                              ? 'bg-green-600'
                              : 'bg-amber-400'
                        )}
                      />
                    );
                  })}
                </div>
                <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>
                    <strong className="text-foreground">{settledCount}</strong>/{children.length}{' '}
                    enfant(s) réglé(s)
                  </span>
                  {dueCount > 0 && <span className="text-amber-600">{dueCount} en cours</span>}
                  {family.unbilled > 0 && (
                    <span className="text-amber-600">{family.unbilled} à facturer</span>
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 text-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <FileText className="h-4 w-4" />
              </span>
              <div>
                <div className="font-medium">Rien n'est encore facturé pour cette famille</div>
                <div className="text-muted-foreground">
                  Choisissez les services et générez la facture de chaque enfant ci-dessous.
                </div>
              </div>
            </div>
          )}

          {family.total > 0 && family.unbilled > 0 && (
            <p className="mt-3 flex items-start gap-1.5 text-xs text-amber-700">
              <FileText className="mt-px h-3.5 w-3.5 shrink-0" />
              <span>
                {family.unbilled} dossier(s) sur {children.length} ne sont pas encore facturés — le
                total de la famille n'est pas définitif.
              </span>
            </p>
          )}
        </div>
      </Card>

      {/* Secretary note — it belongs to the family, so it is shown once here
          rather than repeated on every child. */}
      {family.note && <SecretaryNote note={family.note} />}

      {/* One child at a time. The strip is the navigation AND the status board. */}
      <Card>
        <CardContent className="p-0">
          <div className="flex flex-wrap gap-2 border-b border-border/60 bg-muted/30 p-3">
            {children.map((d) => (
              <ChildTab
                key={d.id}
                dossier={d}
                active={active?.id === d.id}
                onClick={() => setOpenChild(d.id)}
              />
            ))}
          </div>

          {active && (
            <div className="p-5">
              <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border/60 pb-3">
                <h2 className="text-base font-semibold">
                  {active.lastName} {active.firstName}
                </h2>
                {active.level?.labelFr && <Badge variant="muted">{active.level.labelFr}</Badge>}
                {active.matricule && <Badge variant="outline">{active.matricule}</Badge>}
                <Badge variant={statusVariant(active.status)}>
                  {STATUS_LABEL[active.status] ?? active.status}
                </Badge>
                {active.facture && (
                  <span className="ml-auto text-sm tabular-nums">
                    <span className="text-muted-foreground">{active.facture.number} — </span>
                    <span className="font-semibold text-green-700">
                      {money(active.facture.paidAmount)}
                    </span>
                    <span className="text-muted-foreground">
                      {' / '}{money(active.facture.totalAmount)}
                    </span>
                  </span>
                )}
              </div>
              {!active.facture ? (
                <FactureBuilder inscription={active} canWrite={canWrite} onGenerated={onGenerated} />
              ) : (
                <DossierManager inscriptionId={active.id} canWrite={canWrite} />
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {dialog}
    </div>
  );
}

/** The secretary's note, one treatment wherever it appears. */
function SecretaryNote({ note }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-sm text-amber-900">
      <FileText className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <div className="font-medium">Note du secrétaire</div>
        <div className="whitespace-pre-wrap">{note}</div>
      </div>
    </div>
  );
}

/**
 * One child in the switcher: who they are, where their dossier stands, and what
 * is left to collect — enough to choose without opening them.
 */
function ChildTab({ dossier: d, active, onClick }) {
  const f = d.facture;
  const reste = f ? Math.max(0, f.totalAmount - f.paidAmount) : null;
  const tone = !f
    ? 'bg-amber-500'
    : reste > 0
      ? 'bg-blue-500'
      : 'bg-green-600';

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors',
        active
          ? 'border-primary bg-background shadow-sm ring-1 ring-primary/20'
          : 'border-transparent bg-background/60 hover:bg-background'
      )}
    >
      <span className={cn('h-2 w-2 shrink-0 rounded-full', tone)} />
      <span className="min-w-0">
        <span className="block text-sm font-medium">
          {d.lastName} {d.firstName}
        </span>
        <span className="block text-xs text-muted-foreground">
          {d.level?.labelFr ?? '—'}
          {' · '}
          {!f ? 'à facturer' : reste > 0 ? `reste ${money(reste)}` : 'réglé'}
        </span>
      </span>
    </button>
  );
}

/** Initials avatar for the parent (same treatment as the prospects list). */
function Initials({ name, className }) {
  const initials = (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
  return (
    <span
      className={cn(
        'flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary',
        className
      )}
    >
      {initials || <Users className="h-5 w-5" />}
    </span>
  );
}

const FIGURE_TONE = {
  good: 'text-green-700',
  warn: 'text-amber-600',
  neutral: 'text-foreground',
  muted: 'text-muted-foreground',
};

/**
 * A figure of the household's balance. No coloured icon tile: four of them side
 * by side turned the card into a colour chart in which nothing stood out. The
 * one number that decides the conversation — the reste dû — is simply bigger.
 */
function Figure({ label, value, tone = 'neutral', strong = false }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={cn(
          'truncate font-semibold tabular-nums',
          strong ? 'text-2xl' : 'text-lg',
          FIGURE_TONE[tone]
        )}
      >
        {value}
      </div>
    </div>
  );
}

/**
 * The scolarité cash journal — every encaissement across the école, most recent
 * first, with the months each one settled. Separate from the facture payments
 * journal (Journal des paiements), which covers the inscription commande.
 */
function EncaissementsJournal({ canWrite }) {
  const { data, isLoading } = useEncaissements();
  const remove = useRemoveEncaissement();

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!data?.encaissements?.length) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Aucun encaissement de scolarité enregistré.
        </CardContent>
      </Card>
    );
  }

  const del = (row) =>
    remove.mutate(row.id, {
      onSuccess: () => toast.success('Encaissement supprimé — les mois redeviennent dus'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 border-b border-border/60 px-5 py-4">
          <span className="text-lg font-bold tabular-nums">{money(data.total)}</span>
          <span className="text-sm text-muted-foreground">
            sur {data.count} encaissement(s)
          </span>
          <div className="ml-auto flex flex-wrap gap-1">
            {Object.entries(data.byMethod || {}).map(([m, v]) => (
              <Badge key={m} variant="muted">{m} : {money(v)}</Badge>
            ))}
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N°</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Élève</TableHead>
              <TableHead>Mois réglés</TableHead>
              <TableHead>Méthode</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              {canWrite && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.encaissements.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-medium">
                  {e.number}
                  {/* Part of a single payment covering several children. */}
                  {e.familyRef && (
                    <div className="text-xs font-normal text-muted-foreground">
                      <Users className="mr-0.5 inline h-3 w-3" /> {e.familyRef}
                    </div>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{fmt(e.paidAt)}</TableCell>
                <TableCell>
                  {e.inscription?.lastName} {e.inscription?.firstName}
                  <span className="ml-1 text-xs text-muted-foreground">
                    {e.inscription?.level?.labelFr ?? ''}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {(e.allocations || []).map((a) => a.echeance?.label).filter(Boolean).join(' · ') || '—'}
                </TableCell>
                <TableCell className="text-muted-foreground">{e.method}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{money(e.amount)}</TableCell>
                {canWrite && (
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(e)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
