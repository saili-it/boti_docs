import { Fragment, useMemo, useState } from 'react';
import {
  Plus, CalendarDays, AlertTriangle, Check, Clock, XCircle, Info, ArrowRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { libelleEtat } from '@boti/core/evaluation';
import { useGrilleEvaluations } from './evaluation.api';

/**
 * La grille de programmation : une classe, une période, matière par matière.
 *
 * ------------------------------------------------------------------------
 * LES COLONNES VIENNENT DU QUOTA, PAS DE CE QUI EST POSÉ.
 * ------------------------------------------------------------------------
 *
 * La programmation dit « 3 contrôles continus et 1 activité intégrée » : la
 * grille affiche CC 1, CC 2, CC 3, AI 1 — même vides. C'est tout l'intérêt par
 * rapport à une liste : ce qui MANQUE se voit d'un regard, et une liste ne
 * montre jamais un manque.
 *
 * Une unité dont les matières s'évaluent devient un EN-TÊTE : ses matières
 * prennent les rangées. Lui laisser une rangée de « + » inviterait à poser une
 * épreuve d'unité là où l'école a choisi la matière.
 *
 * ------------------------------------------------------------------------
 * CE QUE LE DESSIN DOIT FAIRE VOIR EN PREMIER : LE VIDE.
 * ------------------------------------------------------------------------
 *
 * Une case pleine est une bonne nouvelle ; une case vide est du travail. Les
 * vides portent donc un contour tireté et un « + » qui se remplit au survol —
 * ils appellent sans crier —, tandis que les pleines s'effacent en aplat doux.
 * L'inverse — des cases pleines tape-à-l'œil — ferait chercher les trous.
 *
 * La couleur de chaque unité vient du référentiel, comme dans l'emploi du temps
 * et l'appel : c'est le même arabe partout, et le reconnaître à sa couleur
 * évite de lire son nom.
 */

const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
const frCourt = (iso) => (iso ? String(iso).slice(0, 10).split('-').slice(1).reverse().join('/') : '');

const ETAT = {
  proposed: {
    pastille: 'bg-amber-500', bord: 'border-amber-300', fond: 'bg-amber-50/70',
    texte: 'text-amber-800', icone: Clock,
  },
  validated: {
    pastille: 'bg-emerald-600', bord: 'border-emerald-300', fond: 'bg-emerald-50/70',
    texte: 'text-emerald-800', icone: Check,
  },
  refused: {
    pastille: 'bg-muted-foreground/60', bord: 'border-border', fond: 'bg-muted/40',
    texte: 'text-muted-foreground', icone: XCircle,
  },
};

/** Le raccourci d'un type, comme la référence l'écrit : CC 1, AI 2. */
const CODE_COURT = {
  controle_continu: 'CC',
  activite_integree: 'AI',
  examen_local: 'EL',
  examen_regional: 'ER',
  examen_national: 'EN',
};

export default function GrilleEvaluations({
  academicYearId, classId, classes, onChoisirClasse, canWrite, onPlanifier, onOuvrir,
  years, yearId, onChoisirAnnee, enAttente, onVoirFile,
}) {
  const [periodId, setPeriodId] = useState('');
  const { data, isLoading } = useGrilleEvaluations(
    academicYearId && classId
      ? { academicYearId, classId, ...(periodId ? { periodId } : {}) }
      : undefined
  );

  // Mémoïsées : une nouvelle liste à chaque rendu ferait recalculer les
  // colonnes et les groupes à chaque frappe ailleurs sur la page.
  const lignes = useMemo(() => data?.lignes ?? [], [data]);
  const periodes = data?.periodes ?? [];

  const colonnes = useMemo(() => {
    const vues = new Map();
    for (const l of lignes) {
      const toutes = [...l.colonnes, ...(l.matieres ?? []).flatMap((m) => m.colonnes)];
      for (const c of toutes) {
        const cle = `${c.kind}|${c.rang}`;
        if (!vues.has(cle)) vues.set(cle, { kind: c.kind, kindLabel: c.kindLabel, rang: c.rang });
      }
    }
    return [...vues.values()];
  }, [lignes]);

  const groupes = useMemo(() => {
    const out = [];
    for (const c of colonnes) {
      const dernier = out.at(-1);
      if (dernier && dernier.kind === c.kind) dernier.n += 1;
      else out.push({ kind: c.kind, label: c.kindLabel, n: 1 });
    }
    return out;
  }, [colonnes]);

  // Le compte, une fois pour l'en-tête et une fois par unité : c'est
  // l'information qui décide de ce qu'on fait en ouvrant l'écran.
  const compte = useMemo(() => {
    let total = 0;
    let poses = 0;
    for (const l of lignes) {
      const toutes = [...l.colonnes, ...(l.matieres ?? []).flatMap((m) => m.colonnes)];
      total += toutes.length;
      poses += toutes.filter((c) => c.evaluation).length;
    }
    return { total, poses, vides: total - poses };
  }, [lignes]);

  // La période affichée : le formulaire s'en sert pour proposer une date qui
  // TOMBE DEDANS. Proposer « aujourd'hui » un 12 août ferait s'ouvrir chaque
  // création sur un refus « hors période », et il faudrait deviner quelles
  // dates sont acceptables.
  const periodeActive = periodes.find((p) => p.id === data?.periodeId) ?? null;

  const pct = compte.total ? Math.round((compte.poses / compte.total) * 100) : 0;
  const classe = classes?.find((c) => c.id === classId);

  return (
    <div className="space-y-4">
      {/* ================================================= l'en-tête coloré */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                Programmation des évaluations
              </p>
              <h2 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {classe?.displayName ?? '—'}
              </h2>
              <p className="mt-1 text-sm opacity-90">
                {compte.total === 0
                  ? 'La programmation ne prévoit aucune épreuve sur cette période.'
                  : compte.vides === 0
                    ? `Les ${compte.total} épreuves de la période sont datées.`
                    : <><strong className="text-base">{compte.vides}</strong> épreuve
                      {compte.vides > 1 ? 's' : ''} reste{compte.vides > 1 ? 'nt' : ''} à dater
                      sur {compte.total}</>}
              </p>
            </div>

            {/* Les filtres, dans l'en-tête : ils déterminent tout ce qui suit. */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={yearId ?? ''}
                onChange={(e) => onChoisirAnnee?.(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
              <select
                value={classId ?? ''}
                onChange={(e) => onChoisirClasse?.(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {(classes ?? []).map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
              </select>
            </div>
          </div>

          {/* La barre d'avancement : l'essentiel, lisible sans lire un mot. */}
          {compte.total > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${pct}%` }} />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {compte.poses}/{compte.total}
              </span>
            </div>
          )}
        </div>

        {/* Les PÉRIODES en onglets : deux ou trois valeurs, jamais plus — une
            liste déroulante cacherait un choix qui se prend d'un coup d'œil. */}
        {periodes.length > 0 && (
          <div className="flex flex-wrap gap-1 border-b bg-muted/30 px-3 py-2">
            {periodes.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodId(p.id)}
                className={cn(
                  'rounded-xl px-4 py-2 text-sm font-semibold transition',
                  (data?.periodeId ?? '') === p.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* L'alerte des propositions en attente — une carte, pas une ligne de
          texte : c'est une action, et elle doit se cliquer sans viser. */}
      {enAttente > 0 && (
        <button
          type="button"
          onClick={onVoirFile}
          className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-left transition hover:border-amber-400 hover:shadow-md"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
              <Clock className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold text-amber-900">
                {enAttente} évaluation{enAttente > 1 ? 's' : ''} proposée
                {enAttente > 1 ? 's' : ''} par les enseignants
              </span>
              <span className="block text-xs text-amber-800">
                Elles ne sont pas annoncées tant qu'elles ne sont pas validées.
              </span>
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
            Les examiner
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      )}

      {/* ============================================================ la grille */}
      {isLoading ? (
        <div className="h-72 animate-pulse rounded-2xl bg-muted/60" />
      ) : data?.raison === 'aucune-periode' ? (
        <Vide
          ton="amber"
          titre="Aucune période pour ce cycle"
          texte="Une évaluation appartient à une période — sans elles, aucun créneau ne peut être
                 proposé. Elles se définissent dans Paramétrage › Année scolaire."
        />
      ) : !lignes.length ? (
        <Vide
          titre="La programmation ne prévoit aucune évaluation sur cette période"
          texte="Les colonnes de cette grille viennent de la programmation pédagogique : c'est là
                 qu'on déclare combien de contrôles chaque matière comporte."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead className="sticky top-0 z-20">
                <tr className="bg-muted/60">
                  <th rowSpan={2}
                    className="sticky left-0 z-30 w-64 border-b border-r bg-muted/60 px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                    Unité / Matière
                  </th>
                  {groupes.map((g) => (
                    <th key={g.kind} colSpan={g.n}
                      className="border-b border-l px-3 py-2 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {g.label}
                    </th>
                  ))}
                </tr>
                <tr className="bg-muted/40">
                  {colonnes.map((c) => (
                    <th key={`${c.kind}|${c.rang}`}
                      className="border-b border-l px-3 py-2 text-center text-sm font-bold">
                      {CODE_COURT[c.kind] ?? '?'} {c.rang}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {lignes.map((l) => {
                  const matieres = l.matieres ?? [];
                  const propres = l.colonnes.length > 0 || !matieres.length;
                  const toutes = [...l.colonnes, ...matieres.flatMap((m) => m.colonnes)];
                  const poses = toutes.filter((c) => c.evaluation).length;

                  return (
                    <Fragment key={l.unite.id}>
                      {/* La bande de l'unité : sa couleur, son nom, son compte.
                          Elle sépare visuellement les groupes sans ajouter une
                          ligne vide entre eux. */}
                      <tr>
                        <td colSpan={colonnes.length + 1} className="p-0">
                          <div className="flex items-center gap-3 border-y bg-muted/25 px-4 py-2">
                            <span className="h-6 w-1.5 shrink-0 rounded-full"
                              style={{ background: l.unite.colorBg || '#64748b' }} />
                            <span className="text-sm font-bold">{l.unite.labelFr}</span>
                            {l.unite.labelAr && (
                              <span className="text-xs text-muted-foreground" dir="rtl">
                                {l.unite.labelAr}
                              </span>
                            )}
                            <span className={cn(
                              'ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums',
                              poses === toutes.length
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            )}>
                              {poses}/{toutes.length}
                            </span>
                          </div>
                        </td>
                      </tr>

                      {propres && (
                        <Rangee
                          titre={l.unite.labelFr}
                          periode={periodeActive}
                          colonnes={l.colonnes}
                          toutes={colonnes}
                          canWrite={canWrite}
                          cible={{ uniteId: l.unite.id }}
                          onPlanifier={onPlanifier}
                          onOuvrir={onOuvrir}
                        />
                      )}
                      {matieres.map((m) => (
                        <Rangee
                          key={m.subject.id}
                          periode={periodeActive}
                          titre={m.subject.labelFr}
                          sousTitre={m.subject.labelAr}
                          decalee
                          colonnes={m.colonnes}
                          toutes={colonnes}
                          canWrite={canWrite}
                          cible={{ uniteId: l.unite.id, subjectId: m.subject.id }}
                          onPlanifier={onPlanifier}
                          onOuvrir={onOuvrir}
                        />
                      ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Les épreuves sans colonne — au-delà du quota. Montrées, jamais tues. */}
      {lignes.some((l) => l.horsQuota?.length > 0) && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="space-y-1.5 p-4 text-sm text-amber-900">
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" /> Au-delà de ce que la programmation prévoit
            </span>
            {lignes.flatMap((l) => (l.horsQuota ?? []).map((e) => (
              <p key={e.id} className="text-xs">
                {l.unite.labelFr}
                {e.subject?.labelFr ? ` · ${e.subject.labelFr}` : ''}
                {' · '}{e.kindLabel} · {frDate(e.date)} — {e.title}
              </p>
            )))}
            <p className="text-xs opacity-80">
              Ces épreuves existent et comptent ; elles n'ont simplement pas de créneau prévu.
              Ajustez la programmation du niveau, ou retirez-les.
            </p>
          </CardContent>
        </Card>
      )}

      {(data?.refusees ?? []).length > 0 && (
        <Card>
          <CardContent className="space-y-1.5 p-4 text-sm">
            <span className="flex items-center gap-2 font-semibold text-muted-foreground">
              <XCircle className="h-4 w-4" /> Refusées sur cette période
            </span>
            {data.refusees.map((e) => (
              <p key={e.id} className="text-xs text-muted-foreground">
                {e.uniteLabel} · {frDate(e.date)} — {e.title}
                {e.decisionNote && <span className="text-destructive"> · {e.decisionNote}</span>}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Les colonnes viennent de la <strong>programmation pédagogique</strong> du niveau : elle dit
        combien d'épreuves chaque matière comporte, cette grille dit quand. Les matières listées sont
        celles que la programmation a <strong>activées</strong> — une matière désactivée ne pèse pas
        dans la moyenne, et n'appelle donc aucune épreuve.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- pièces -- */

function Rangee({
  titre, sousTitre, decalee, colonnes, toutes, canWrite, cible, periode, onPlanifier, onOuvrir,
}) {
  return (
    <tr className="group/row border-b transition-colors hover:bg-muted/20">
      <td className={cn(
        'sticky left-0 z-10 border-r bg-card px-4 py-3 transition-colors group-hover/row:bg-muted/20',
        decalee && 'pl-9'
      )}>
        <span className={cn('block leading-tight', decalee ? 'text-sm' : 'text-sm font-semibold')}>
          {titre}
        </span>
        {sousTitre && (
          <span className="block text-xs text-muted-foreground" dir="rtl">{sousTitre}</span>
        )}
      </td>

      {toutes.map((col) => {
        const c = colonnes.find((x) => x.kind === col.kind && x.rang === col.rang);
        if (!c) {
          // Créneau non prévu ici : une case neutre, jamais un « + » qui
          // laisserait croire qu'on peut y ajouter une épreuve hors quota.
          return (
            <td key={`${col.kind}|${col.rang}`} className="border-l bg-muted/25 p-2">
              <span className="sr-only">Non prévu</span>
            </td>
          );
        }
        return (
          <td key={`${col.kind}|${col.rang}`} className="border-l p-2 align-middle">
            <Cellule
              creneau={c}
              cible={cible}
              periode={periode}
              canWrite={canWrite}
              onPlanifier={onPlanifier}
              onOuvrir={onOuvrir}
            />
          </td>
        );
      })}
    </tr>
  );
}

/**
 * Une case.
 *
 * VIDE, elle appelle : contour tireté, « + » discret qui se remplit au survol.
 * PLEINE, elle s'efface en aplat doux — une bonne nouvelle n'a pas besoin de
 * crier, et si les cases pleines attiraient l'œil il faudrait chercher les
 * trous, qui sont précisément le travail restant.
 */
function Cellule({ creneau, cible, periode, canWrite, onPlanifier, onOuvrir }) {
  const e = creneau.evaluation;

  if (!e) {
    if (!canWrite) {
      return (
        <div className="flex h-[4.5rem] items-center justify-center rounded-xl border border-dashed border-border/70">
          <span className="text-xs text-muted-foreground">—</span>
        </div>
      );
    }
    return (
      <button
        type="button"
        title={`Planifier ${creneau.kindLabel} ${creneau.rang}`}
        onClick={() => onPlanifier?.({ ...cible, creneaux: [creneau], periode })}
        className="group flex h-[4.5rem] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border transition hover:border-primary hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground transition group-hover:bg-primary group-hover:text-primary-foreground">
          <Plus className="h-4 w-4" strokeWidth={3} />
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">à dater</span>
      </button>
    );
  }

  const style = ETAT[e.state] ?? ETAT.proposed;
  const Icone = style.icone;

  return (
    <button
      type="button"
      onClick={() => onOuvrir?.(e)}
      title={`${libelleEtat(e.state)} — ${e.title}`}
      className={cn(
        'flex h-[4.5rem] w-full flex-col items-center justify-center gap-1 rounded-xl border transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground',
        style.bord, style.fond
      )}
    >
      <span className="flex items-center gap-1.5">
        <span className={cn(
          'flex h-6 w-6 items-center justify-center rounded-full text-white',
          style.pastille
        )}>
          <Icone className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
        <span className="text-sm font-bold tabular-nums">{frCourt(e.date)}</span>
      </span>
      <span className={cn('text-[11px] font-medium', style.texte)}>{libelleEtat(e.state)}</span>
      {e.startTime && (
        <span className="text-[10px] tabular-nums text-muted-foreground">{e.startTime}</span>
      )}
    </button>
  );
}

function Vide({ titre, texte, ton }) {
  const amber = ton === 'amber';
  return (
    <Card className={cn(amber && 'border-amber-300 bg-amber-50')}>
      <CardContent className="px-6 py-16 text-center">
        {amber
          ? <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-700 opacity-70" />
          : <CalendarDays className="mx-auto mb-3 h-10 w-10 opacity-40" />}
        <p className={cn('text-base font-semibold', amber && 'text-amber-900')}>{titre}</p>
        <p className={cn(
          'mx-auto mt-1.5 max-w-lg text-sm text-muted-foreground',
          amber && 'text-amber-900/80'
        )}>
          {texte}
        </p>
      </CardContent>
    </Card>
  );
}
