import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  Check, X, ArrowRight, RotateCw, LogOut, Clock, CalendarCheck, Users, AlertTriangle,
  Inbox, ListChecks, Info, Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { inscriptionsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import {
  useEoyBoard, useEoyDecide, useEoyStartDepart, useEoyReset,
  useExitChecklist, useSetExitDoc, useConfirmDepart, useEtatDepart,
} from './end-of-year.api';
import { useValidateInscription, useRejectInscription } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Les montants s'écrivent ici comme au journal financier : cet écran décide
 * désormais d'argent, et deux écritures du même dirham feraient douter du
 * chiffre.
 */
const fmtDH = (n) =>
  `${(Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`;

/**
 * Gestion de fin d'année — le tableau de décision.
 *
 * ------------------------------------------------------------------------
 * C'EST UNE LISTE QUI DOIT SE VIDER, ET ON DOIT VOIR OÙ ELLE EN EST.
 * ------------------------------------------------------------------------
 *
 * Pour chaque élève de l'année qui s'achève, on tranche : Passe / Redouble /
 * Départ, ou on laisse En attente. C'est un travail de plusieurs séances sur
 * plusieurs centaines d'élèves : d'où la barre d'avancement dans l'en-tête, qui
 * répond à « m'en reste-t-il beaucoup ? » avant qu'on ait lu une seule ligne.
 *
 * DEUX ÉTAPES, DEUX SECTIONS. Le tableau décide ; la file valide. Passe et
 * Redouble créent une réinscription qui attend ensuite dans la file du bas —
 * les confondre ferait croire qu'un élève est réinscrit dès qu'on a cliqué.
 *
 * Départ ouvre un parcours de documents de sortie, puis archive l'élève.
 */
export default function ReinscriptionPage() {
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();

  return (
    <div className="space-y-8">
      <BoardSection levels={levels} years={years} canWrite={canWrite} />
      <QueueSection canWrite={canWrite} />
    </div>
  );
}

/* ----------------------------------------------------------------- board ---- */

/**
 * Les quatre décisions, en APLAT PLEIN — décision explicite du client : un état
 * se lit sans lire. Une icône plutôt qu'un emoji : c'est le même vocabulaire que
 * l'appel et la grille d'évaluations.
 */
const DECISION = {
  pending: { label: 'En attente', ton: 'bg-slate-500', icone: Clock },
  passed: { label: 'Passe', ton: 'bg-emerald-600', icone: ArrowRight },
  repeat: { label: 'Redouble', ton: 'bg-amber-500', icone: RotateCw },
  departed: { label: 'Départ', ton: 'bg-red-600', icone: LogOut },
};

const initiales = (r) =>
  `${(r?.lastName ?? '?')[0] ?? ''}${(r?.firstName ?? '')[0] ?? ''}`.toUpperCase();

function BoardSection({ levels, years, canWrite }) {
  const [fromLevelId, setFromLevelId] = useState('');
  const [targets, setTargets] = useState({}); // per-student chosen target level
  const [departFor, setDepartFor] = useState(null); // student row for the départ dialog

  // L'année qui se termine (la courante) et l'année cible (la suivante par date
  // de début, à défaut la plus récente) se déduisent seules : aucune sélection
  // manuelle à faire, et donc aucune erreur d'année possible.
  const { fromYear, toYear } = useMemo(() => {
    const sorted = [...(years || [])].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    const current = sorted.find((y) => y.isCurrent) ?? sorted[sorted.length - 1] ?? null;
    const next = current
      ? sorted.find((y) => new Date(y.startDate) > new Date(current.startDate)) ?? null
      : null;
    return { fromYear: current, toYear: next };
  }, [years]);

  const fromYearId = fromYear?.id ?? '';
  const toYearId = toYear?.id ?? '';

  const boardQ = useEoyBoard(
    { fromYearId, toYearId, fromLevelId },
    Boolean(fromYearId && toYearId)
  );
  const decide = useEoyDecide();
  const startDepart = useEoyStartDepart();
  const reset = useEoyReset();

  // Mémoïsé pour le `useEffect` plus bas : `?? []` fabrique un tableau neuf à
  // chaque rendu tant que la requête n'a rien retourné, ce qui relançait
  // l'effet en boucle pendant le chargement.
  const rows = useMemo(() => boardQ.data?.rows ?? [], [boardQ.data]);
  const summary = boardQ.data?.summary;
  // Les niveaux qui ont une grille tarifaire. Un niveau cible SANS grille
  // produit une réinscription au panier vide, donc une facture à 0 DH — et
  // comme une facture à zéro est une facture valide, plus rien ne le
  // signalerait ensuite. On le dit ICI, au moment de choisir le niveau.
  const niveauxTarifes = useMemo(
    () => new Set(boardQ.data?.niveauxTarifes ?? []),
    [boardQ.data]
  );

  // Seed target levels (passed → suggested next) once the board loads.
  useEffect(() => {
    if (!rows.length) return;
    setTargets((prev) => {
      const next = { ...prev };
      for (const r of rows) {
        if (next[r.studentId] == null) next[r.studentId] = r.suggestedLevelId ?? r.currentLevel?.id ?? '';
      }
      return next;
    });
  }, [rows]);

  const doDecide = (r, decision) => {
    const levelId =
      decision === 'repeat' ? r.currentLevel?.id : (targets[r.studentId] || r.suggestedLevelId || r.currentLevel?.id);
    if (!levelId) return toast.error('Niveau cible manquant');
    decide.mutate(
      { studentId: r.studentId, fromYearId, toYearId, decision, levelId },
      {
        onSuccess: () => toast.success(decision === 'passed' ? 'Passe — réinscription créée' : 'Redouble — réinscription créée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const doReset = (r) =>
    reset.mutate(r.decisionId, {
      onSuccess: () => toast.success('Décision réinitialisée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  // Les années ne sont pas prêtes, ou il n'y a pas d'année suivante où projeter.
  if (!fromYear) {
    return (
      <section className="space-y-4">
        <div className="h-40 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
      </section>
    );
  }
  if (!toYear) {
    return (
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
          <AlertTriangle className="h-10 w-10 text-amber-700 opacity-70" />
          <p className="text-base font-semibold text-amber-900">Aucune année suivante où réinscrire</p>
          <p className="max-w-lg text-sm text-amber-900/80">
            Une décision de fin d'année projette un élève dans l'année d'APRÈS : sans elle, ni
            « Passe » ni « Redouble » n'a de destination. Créez-la dans Paramétrage › Années
            scolaires, puis revenez ici.
          </p>
        </CardContent>
      </Card>
    );
  }

  const decidees = summary ? summary.total - summary.pending : 0;
  const pct = summary?.total ? Math.round((decidees / summary.total) * 100) : 0;

  return (
    <section className="space-y-4">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-2xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <CalendarCheck className="h-4 w-4" /> Décisions de fin d'année
              </p>
              <h1 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-bold leading-tight tracking-tight">
                {fromYear.label}
                <ArrowRight className="h-5 w-5 opacity-70" />
                {toYear.label}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {!summary
                  ? 'Chaque élève de l’année qui se termine attend une décision.'
                  : summary.pending === 0
                    ? `Toutes les décisions sont prises — ${summary.total} élève${summary.total > 1 ? 's' : ''}.`
                    : <><strong className="text-base tabular-nums">{summary.pending}</strong> élève
                      {summary.pending > 1 ? 's' : ''} sans décision sur {summary.total}</>}
              </p>
              {/* L'ARGENT, annoncé d'emblée : un élève non soldé ne peut pas
                  partir, et le découvrir dossier par dossier ferait perdre une
                  matinée. Le chiffre dit tout de suite si la campagne va coincer. */}
              {summary?.nonSoldes > 0 && (
                <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">
                  <Wallet className="h-3.5 w-3.5" />
                  {summary.nonSoldes} élève{summary.nonSoldes > 1 ? 's' : ''} non soldé
                  {summary.nonSoldes > 1 ? 's' : ''} — {fmtDH(summary.resteDu)} à encaisser
                  <span className="opacity-75">· leur départ sera bloqué</span>
                </p>
              )}
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-semibold uppercase tracking-wider opacity-80">
                Niveau
              </span>
              <select
                value={fromLevelId}
                onChange={(e) => setFromLevelId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                <option value="">Tous les niveaux</option>
                {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
              </select>
            </div>
          </div>

          {/* La barre d'avancement : « m'en reste-t-il beaucoup ? », sans lire. */}
          {summary?.total > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {decidees}/{summary.total}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* La répartition des décisions déjà prises, en aplat plein. */}
      {summary && (
        <div className="flex flex-wrap gap-2">
          {[
            { k: 'pending', n: summary.pending },
            { k: 'passed', n: summary.passed },
            { k: 'repeat', n: summary.repeat },
            { k: 'departed', n: summary.departed },
          ].map(({ k, n }) => {
            const d = DECISION[k];
            const Icone = d.icone;
            return (
              <span
                key={k}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold text-white',
                  d.ton,
                  n === 0 && 'opacity-40'
                )}
              >
                <Icone className="h-3.5 w-3.5" />
                <span className="tabular-nums">{n}</span> {d.label.toLowerCase()}
              </span>
            );
          })}
        </div>
      )}

      {boardQ.isLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <Users className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucun élève à décider</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              {fromLevelId
                ? "Ce niveau n'a aucun élève actif sur l'année qui se termine — le filtre « Tous les niveaux » les montre tous."
                : `Aucun élève n'est actif sur ${fromYear.label}. Une décision de fin d'année ne concerne que les élèves inscrits sur l'année qui s'achève.`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Élève</TableHead>
                  <TableHead>Niveau actuel</TableHead>
                  <TableHead>Niveau cible (si passe)</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Reste dû</TableHead>
                  <TableHead>Décision</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const decided = r.decision !== 'pending';
                  const d = DECISION[r.decision] ?? DECISION.pending;
                  const Icone = d.icone;
                  return (
                    <TableRow key={r.studentId}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                            {initiales(r)}
                          </span>
                          <span className="truncate font-semibold">{r.lastName} {r.firstName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {r.currentLevel?.labelFr ?? '—'}
                      </TableCell>
                      <TableCell>
                        <Select
                          className="h-10 w-44"
                          value={targets[r.studentId] ?? ''}
                          disabled={decided}
                          onChange={(e) => setTargets((t) => ({ ...t, [r.studentId]: e.target.value }))}
                        >
                          <option value="">Sélectionner…</option>
                          {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
                        </Select>
                        {targets[r.studentId] && !niveauxTarifes.has(targets[r.studentId]) && (
                          <p className="mt-1 flex items-start gap-1 text-[11px] font-semibold text-amber-700">
                            <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
                            Ce niveau n’a aucun service obligatoire tarifé : la réinscription
                            partira à la finance sans rien à facturer.
                          </p>
                        )}
                      </TableCell>
                      {/* LE SOLDE, sur la ligne : c'est lui qui décide si le
                          départ passera. Le lire ici évite d'ouvrir un dossier
                          pour apprendre qu'il est bloqué. Un élève soldé porte
                          un tiret discret — seul l'impayé doit sauter aux yeux. */}
                      <TableCell className="whitespace-nowrap text-right">
                        {r.solde > 0.005 ? (
                          // La pastille EST le raccourci vers la caisse. On lit
                          // cette colonne pour savoir qui bloque ; y cliquer doit
                          // mener à ce qui débloque, pas obliger à retrouver la
                          // famille dans un autre écran.
                          <Link
                            to={r.dossierId
                              ? `/finance/encaissements?dossier=${r.dossierId}`
                              : '/finance/encaissements'}
                            className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white transition hover:bg-red-700"
                            title={`${
                              r.echeancesDues
                                ? `${r.echeancesDues} échéance(s) non réglée(s)`
                                : "Facture d'inscription non soldée"
                            } — cliquer pour encaisser`}
                          >
                            <Wallet className="h-3 w-3" /> {fmtDH(r.solde)}
                          </Link>
                        ) : r.derogation ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white"
                            title={`Parti avec ${fmtDH(r.derogation.montant)} d'impayé — ${r.derogation.motif} (${r.derogation.par ?? 'inconnu'})`}
                          >
                            <AlertTriangle className="h-3 w-3" /> dérogation
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white',
                            d.ton
                          )}
                        >
                          <Icone className="h-3 w-3" /> {d.label}
                        </span>
                        {r.decision === 'departed' && r.motif && (
                          <span className="ml-1.5 text-xs text-muted-foreground">({r.motif})</span>
                        )}
                      </TableCell>
                      {canWrite && (
                        <TableCell className="text-right">
                          {decided ? (
                            <div className="flex justify-end gap-1">
                              {r.decision === 'departed' && (
                                <Button size="sm" variant="outline" onClick={() => setDepartFor(r)}>
                                  <LogOut className="h-4 w-4" /> Documents de sortie
                                </Button>
                              )}
                              <Button variant="ghost" size="icon" title="Annuler la décision" onClick={() => doReset(r)}>
                                <RotateCw className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-1">
                              <Button size="sm" disabled={decide.isPending} onClick={() => doDecide(r, 'passed')} title="Passe au niveau suivant">
                                <ArrowRight className="h-4 w-4" /> Passe
                              </Button>
                              <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => doDecide(r, 'repeat')} title="Redouble le même niveau">
                                <RotateCw className="h-4 w-4" /> Redouble
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setDepartFor(r)} title="Quitte l'école">
                                <LogOut className="h-4 w-4" /> Départ
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Ce que chaque décision DÉCLENCHE — l'information qui manque le plus au
          moment de cliquer, et qu'aucun libellé de bouton ne peut porter. */}
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Passe</strong> (niveau suivant) et <strong>Redouble</strong> (même niveau) créent
          une réinscription qui part à la finance avec les services obligatoires du{' '}
          <strong>niveau cible</strong> ; elle attend dans la file ci-dessous, et l'élève n'est
          réinscrit qu'une fois validée et facturée. <strong>Départ</strong> demande les documents
          de sortie <em>et</em> une année soldée : un impayé bloque l'archivage, et seul un compte
          autorisé à émettre un avoir peut passer outre, en motivant.{' '}
          <strong>En attente</strong> ne déclenche rien et reste toujours réversible.
        </span>
      </p>

      {departFor && (
        <DepartDialog
          student={departFor}
          fromYearId={fromYearId}
          startDepart={startDepart}
          onClose={() => setDepartFor(null)}
          onChanged={() => boardQ.refetch()}
        />
      )}
    </section>
  );
}

/* --------------------------------------------------------------- départ ----- */

/**
 * Le départ : marquer le départ, remettre les documents de sortie, puis archiver.
 *
 * Les deux temps ne sont JAMAIS montrés ensemble : tant que le départ n'est pas
 * enregistré, il n'existe pas de dossier auquel accrocher une case à cocher.
 */
function DepartDialog({ student, fromYearId, startDepart, onClose, onChanged }) {
  const [motif, setMotif] = useState(student.motif ?? '');
  const [decisionId, setDecisionId] = useState(student.decision === 'departed' ? student.decisionId : null);
  // La dérogation : cochée puis motivée. Deux états et non un seul, pour que
  // décocher n'efface pas un motif déjà écrit — on recoche souvent après avoir
  // vérifié le montant dans un autre onglet.
  const [deroge, setDeroge] = useState(false);
  const [motifDerogation, setMotifDerogation] = useState('');
  const checklistQ = useExitChecklist(decisionId);
  const etatQ = useEtatDepart(decisionId);
  const setDoc = useSetExitDoc(decisionId);
  const confirm = useConfirmDepart();

  const begin = () => {
    startDepart.mutate(
      { studentId: student.studentId, fromYearId, motif: motif.trim() || null },
      {
        onSuccess: (res) => { setDecisionId(res.decision.id); onChanged?.(); toast.success('Départ enregistré — remettez les documents de sortie'); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const finalize = () => {
    confirm.mutate(
      { decisionId, derogation: deroge && motifDerogation.trim() ? { motif: motifDerogation.trim() } : null },
      {
        onSuccess: (res) => {
          toast.success(
            res?.derogation
              ? `Départ autorisé malgré ${fmtDH(res.derogation.montant)} d’impayé — la dérogation est tracée`
              : 'Départ confirmé — élève archivé'
          );
          onChanged?.(); onClose();
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const checklist = checklistQ.data ?? [];
  const remis = checklist.filter((c) => c.handedOver).length;

  // Ce que le serveur dit du blocage. On ne recalcule RIEN ici : la règle vit
  // dans `@boti/core/depart` et c'est elle qui répond, pour que le bouton grisé
  // et le refus de la route ne puissent pas se contredire.
  const etat = etatQ.data;
  const refus = etat?.refus ?? null;
  const impaye = refus?.motif === 'impaye';
  const peutDeroger = Boolean(etat?.canDeroger);
  const bloque = Boolean(refus) && !(impaye && peutDeroger && deroge && motifDerogation.trim().length >= 10);

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title={`Départ — ${student.lastName} ${student.firstName}`}
        description="Indiquez le motif, remettez les documents de sortie, puis confirmez (l’élève sera archivé)."
      />

      <div className="space-y-4">
        {!decisionId ? (
          <>
            <div className="space-y-1">
              <Label>Motif du départ</Label>
              <Input className="h-11" value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Déménagement, transfert…" autoFocus />
            </div>
            <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                En continuant, l’élève est marqué « départ ». Il n’est pas encore archivé : vous
                remettrez d’abord les documents de sortie.
              </span>
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">Documents de sortie à remettre</span>
              {checklist.length > 0 && (
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white',
                    remis === checklist.length ? 'bg-emerald-600' : 'bg-amber-500'
                  )}
                >
                  {remis}/{checklist.length} remis
                </span>
              )}
            </div>
            {!checklist.length ? (
              <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
                Aucun document de sortie n’est configuré : rien n’est donc exigé avant l’archivage.
                La liste se définit dans Paramétrage → Documents requis, catégorie « sortie ».
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border">
                {checklist.map((c) => (
                  <label
                    key={c.documentTypeId}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 border-b px-3 py-2.5 text-sm transition last:border-0',
                      c.handedOver ? 'bg-emerald-50' : 'hover:bg-muted/50'
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={c.handedOver}
                      onChange={(e) => setDoc.mutate({ documentTypeId: c.documentTypeId, handedOver: e.target.checked })}
                    />
                    <span className="flex-1">{c.name}</span>
                    {c.handedOver && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    )}
                  </label>
                ))}
              </div>
            )}

            {/* LE SOLDE. Deuxième verrou, de nature différente des documents :
                un document manquant se remet, une créance s'abandonne. */}
            {impaye && (
              <div className="space-y-3 rounded-xl border-2 border-red-300 bg-red-50 p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-red-900">
                      {fmtDH(refus.montant)} restent dus sur l’année qui se termine
                    </p>
                    <p className="text-xs text-red-800">
                      {refus.echeancesDues > 0
                        ? `${refus.echeancesDues} échéance${refus.echeancesDues > 1 ? 's' : ''} non réglée${refus.echeancesDues > 1 ? 's' : ''}.`
                        : 'Facture d’inscription non soldée.'}
                      {' '}Un règlement remis mais pas encore constaté en banque compte comme payé.
                    </p>
                    {/* Vers LE DOSSIER, pas vers la liste. `?dossier=` est le
                        paramètre que l'écran d'encaissement sait ouvrir ; le
                        déposer sur une liste de familles à parcourir, au moment
                        précis où l'on sait de qui il s'agit, serait le renvoyer
                        chercher ce qu'on vient de lui dire. */}
                    {etat?.dossierId ? (
                      <Link
                        to={`/finance/encaissements?dossier=${etat.dossierId}`}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        Encaisser maintenant <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <Link
                        to="/finance/encaissements"
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        Ouvrir les encaissements <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    <p className="mt-1.5 text-[11px] text-red-800">
                      Le départ se débloquera de lui-même une fois le solde à zéro —
                      revenez ici après l’encaissement.
                    </p>
                  </div>
                </div>

                {/* La dérogation n'existe QUE pour qui peut abandonner une
                    créance. Sans le droit, le bloc n'apparaît pas : proposer un
                    geste qu'on ne peut pas faire n'aide personne. */}
                {peutDeroger ? (
                  <div className="rounded-lg border border-red-300 bg-white p-3">
                    <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4"
                        checked={deroge}
                        onChange={(e) => setDeroge(e.target.checked)}
                      />
                      <span>
                        <strong>Laisser partir malgré l’impayé.</strong>{' '}
                        <span className="text-muted-foreground">
                          La créance est abandonnée : elle ne sera plus réclamée. Le montant, votre
                          nom et la date restent inscrits sur le dossier.
                        </span>
                      </span>
                    </label>
                    {deroge && (
                      <div className="mt-2.5 space-y-1">
                        <Label className="text-xs">Motif — obligatoire</Label>
                        <Input
                          className="h-11"
                          value={motifDerogation}
                          onChange={(e) => setMotifDerogation(e.target.value)}
                          placeholder="Famille partie à l’étranger, dette abandonnée en conseil…"
                          autoFocus
                        />
                        {motifDerogation.trim().length > 0 && motifDerogation.trim().length < 10 && (
                          <p className="text-[11px] text-red-700">
                            Une phrase, pas un mot : c’est ce qu’on relira dans six mois.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="rounded-lg border border-red-200 bg-white p-2.5 text-xs text-muted-foreground">
                    Seul un compte autorisé à <strong>émettre un avoir</strong> peut laisser partir un
                    élève non soldé — abandonner une créance est une décision comptable.
                  </p>
                )}
              </div>
            )}

            {/* Un refus qui n'est ni l'impayé ni les documents déjà listés
                au-dessus : on le dit quand même plutôt que de griser en silence. */}
            {refus && !impaye && refus.motif !== 'documents-manquants' && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{refus.label}</span>
              </p>
            )}
          </>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        {!decisionId ? (
          <Button disabled={startDepart.isPending} onClick={begin}><LogOut className="h-4 w-4" /> Marquer départ</Button>
        ) : (
          <Button
            variant="destructive"
            disabled={confirm.isPending || etatQ.isLoading || bloque}
            title={bloque ? refus?.label : undefined}
            onClick={finalize}
          >
            <Check className="h-4 w-4" />
            {deroge && impaye ? 'Confirmer la dérogation & archiver' : 'Confirmer & archiver'}
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}

/* ----------------------------------------------------------------- queue ---- */

const STATUS_TABS = [
  { value: 'all', label: 'Toutes' },
  { value: 'pending_validation', label: 'En attente' },
  { value: 'validated', label: 'Validées' },
  { value: 'rejected', label: 'Rejetées' },
];

/** Les états de la file, en aplat plein — même vocabulaire que le tableau. */
const QUEUE_STATUS = {
  pending_validation: { label: 'en attente', ton: 'bg-amber-500' },
  validated: { label: 'validée', ton: 'bg-emerald-600' },
  rejected: { label: 'rejetée', ton: 'bg-red-600' },
};

function QueueSection({ canWrite }) {
  const [status, setStatus] = useState('all');
  const { data: list, isLoading } = inscriptionsResource.useList({
    type: 'reinscription',
    ...(status === 'all' ? {} : { status }),
  });
  const validate = useValidateInscription();
  const reject = useRejectInscription();

  return (
    <section className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <ListChecks className="h-4 w-4 text-muted-foreground" />
            File de validation des réinscriptions
            {!isLoading && (
              <span className="text-sm font-normal tabular-nums text-muted-foreground">
                ({list?.length ?? 0})
              </span>
            )}
          </h2>
          <div className="flex flex-wrap gap-1">
            {STATUS_TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setStatus(t.value)}
                className={cn(
                  'rounded-xl px-3.5 py-1.5 text-sm font-semibold transition',
                  status === t.value
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <CardContent className="overflow-x-auto p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-muted/60" />
              ))}
            </div>
          ) : !list?.length ? (
            <div className="flex flex-col items-center gap-2.5 py-16 text-center">
              <Inbox className="h-10 w-10 opacity-40" />
              <p className="text-base font-semibold">
                {status === 'all' ? 'Aucune réinscription' : 'Aucune réinscription dans cet état'}
              </p>
              <p className="max-w-lg text-sm text-muted-foreground">
                {status === 'all'
                  ? 'Cette file se remplit toute seule : chaque « Passe » ou « Redouble » du tableau ci-dessus y dépose une réinscription à valider.'
                  : 'Des réinscriptions existent, mais aucune n’est à cette étape. L’onglet « Toutes » les montre toutes.'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Élève</TableHead>
                  <TableHead>Niveau cible</TableHead>
                  <TableHead>Année</TableHead>
                  <TableHead>Statut</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((ins) => {
                  const st = QUEUE_STATUS[ins.status] ?? { label: ins.status, ton: 'bg-slate-500' };
                  return (
                    <TableRow key={ins.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                            {initiales(ins)}
                          </span>
                          <span className="truncate font-semibold">{ins.lastName} {ins.firstName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{ins.level?.labelFr ?? '—'}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">{ins.academicYear?.label ?? '—'}</TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            'inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white',
                            st.ton
                          )}
                        >
                          {st.label}
                        </span>
                      </TableCell>
                      {canWrite && (
                        <TableCell className="text-right">
                          {ins.status === 'pending_validation' ? (
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" title="Rejeter" disabled={reject.isPending}
                                onClick={() => reject.mutate(ins.id, {
                                  onSuccess: () => toast.success('Réinscription rejetée'),
                                  onError: (e) => toast.error(e.message || 'Échec du rejet'),
                                })}><X className="h-4 w-4 text-red-600" /></Button>
                              <Button size="sm" disabled={validate.isPending}
                                onClick={() => validate.mutate(ins.id, {
                                  onSuccess: () => toast.success('Validée — élève réinscrit'),
                                  onError: (e) => toast.error(e.message || 'Échec de la validation'),
                                })}><Check className="h-4 w-4" /> Valider</Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
