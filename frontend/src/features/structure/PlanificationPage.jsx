import { useEffect, useMemo, useState } from 'react';
import {
  Save, Target, Users, School, TrendingUp, Wand2, AlertTriangle, Layers, Info,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import { usePlanificationGrid, useSaveTarget, useGenerateFromPlan } from './planification.api';

/**
 * Objectifs d'inscriptions par niveau (planification — module_01 §5.4).
 *
 * ------------------------------------------------------------------------
 * DEUX ANNÉES CÔTE À CÔTE, ET ON NE LES CONFOND PAS.
 * ------------------------------------------------------------------------
 *
 * À GAUCHE le RÉEL de l'année en cours, en lecture seule ; à DROITE les
 * OBJECTIFS de l'année suivante, modifiables. C'est la comparaison qui fait
 * l'écran : personne ne décide « 4 classes de CE1 » dans l'absolu, on le décide
 * en regardant qu'il y en a 3 aujourd'hui. Les deux blocs portent donc chacun
 * leur couleur en aplat plein, et la frontière entre eux est une vraie bordure
 * — un dégradé de gris ferait saisir un objectif dans une colonne de constat.
 *
 * Effectif cible = Classes ciblées × Moyenne par classe, recalculé à la frappe.
 * Progrès = les inscriptions déjà validées pour l'année suivante, sur la cible.
 */

export default function PlanificationPage() {
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const canGenerate = useAuthStore((s) => s.can('class:write'));
  const { data, isLoading } = usePlanificationGrid();
  const save = useSaveTarget();
  const generate = useGenerateFromPlan();
  const [genId, setGenId] = useState(null);

  // Local edit buffer per levelId: { classes, avg }.
  const [draft, setDraft] = useState({});
  const [savingId, setSavingId] = useState(null);
  useEffect(() => {
    if (!data?.rows) return;
    const d = {};
    for (const r of data.rows) {
      d[r.level.id] = {
        classes: r.target.targetClasses ?? 0,
        avg: r.target.targetAvgPerClass ?? 0,
      };
    }
    setDraft(d);
  }, [data]);

  const rows = data?.rows ?? [];
  const effectif = (levelId) => {
    const d = draft[levelId];
    if (!d) return 0;
    return (Number(d.classes) || 0) * (Number(d.avg) || 0);
  };

  const totals = useMemo(() => {
    let inscriptions = 0;
    let classes = 0;
    let targetClasses = 0;
    let targetHeadcount = 0;
    for (const r of rows) {
      inscriptions += r.actual.inscriptions;
      classes += r.actual.classes;
      targetClasses += Number(draft[r.level.id]?.classes) || 0;
      targetHeadcount += effectif(r.level.id);
    }
    return { inscriptions, classes, targetClasses, targetHeadcount };
  }, [rows, draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (levelId, key, value) =>
    setDraft((d) => ({ ...d, [levelId]: { ...d[levelId], [key]: value } }));

  const dirty = (r) =>
    (Number(draft[r.level.id]?.classes) || 0) !== (r.target.targetClasses ?? 0) ||
    (Number(draft[r.level.id]?.avg) || 0) !== (r.target.targetAvgPerClass ?? 0);

  const generateRow = (levelId) => {
    if (!data?.nextYear) return toast.error('Aucune année à planifier');
    if (!Number(draft[levelId]?.classes)) return toast.error('Définissez « Classes ciblées » d’abord');
    setGenId(levelId);
    generate.mutate(
      { levelId, academicYearId: data.nextYear.id },
      {
        onSuccess: (res) =>
          toast.success(`${res.classes?.length ?? 0} classe(s) générée(s)${res.affected ? `, ${res.affected} élève(s) affecté(s)` : ''}`),
        onError: (e) => toast.error(e.message || 'Échec de la génération'),
        onSettled: () => setGenId(null),
      }
    );
  };

  const saveRow = (levelId) => {
    if (!data?.nextYear) {
      toast.error('Aucune année suivante à planifier');
      return;
    }
    const d = draft[levelId] || {};
    setSavingId(levelId);
    save.mutate(
      {
        academicYearId: data.nextYear.id,
        levelId,
        targetClasses: Number(d.classes) || 0,
        targetAvgPerClass: Number(d.avg) || 0,
      },
      {
        onSuccess: () => toast.success('Objectif enregistré'),
        onError: (e) => toast.error(e.message || 'Échec de l’enregistrement'),
        onSettled: () => setSavingId(null),
      }
    );
  };

  // Le delta global : c'est le chiffre qu'on vient chercher — « on vise combien
  // de plus que cette année ». Le lire suppose d'avoir les deux totaux, et donc
  // de ne pas le calculer de tête entre deux cartes.
  const deltaTotal = totals.targetHeadcount - totals.inscriptions;
  const enAttente = rows.filter((r) => dirty(r)).length;

  return (
    <div className="space-y-5">
      {/* ============================================= l'en-tête de la campagne */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <Target className="h-4 w-4" /> Planification
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Objectifs d'inscriptions{data?.nextYear?.label ? ` — ${data.nextYear.label}` : ''}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {isLoading ? (
                  'La capacité de l’année prochaine, niveau par niveau.'
                ) : totals.targetHeadcount === 0 ? (
                  'Aucun objectif saisi — Effectif cible = Classes ciblées × Moyenne par classe.'
                ) : (
                  <>
                    <strong className="text-base tabular-nums">{totals.targetHeadcount}</strong> élèves
                    visés en <span className="tabular-nums">{totals.targetClasses}</span> classe
                    {totals.targetClasses > 1 ? 's' : ''}
                    {' · '}
                    <span className="tabular-nums">
                      {deltaTotal > 0 ? `+${deltaTotal}` : deltaTotal}
                    </span>{' '}
                    par rapport aux {totals.inscriptions} inscrits d'aujourd'hui
                  </>
                )}
              </p>
            </div>

            {enAttente > 0 && (
              <span className="rounded-2xl bg-amber-500 px-3.5 py-2 text-sm font-bold text-white">
                {enAttente} objectif{enAttente > 1 ? 's' : ''} non enregistré{enAttente > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Sans année suivante, tout ce qui suit se saisit dans le vide : le dire
          AVANT la grille, pas sous elle. */}
      {!isLoading && !data?.nextYear && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-start gap-2.5 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              <strong>Aucune année suivante trouvée.</strong> Les objectifs se rattachent à l'année
              qu'ils préparent ; ouvrez « Années scolaires » pour qu'elle soit générée, puis revenez
              planifier ici.
            </span>
          </CardContent>
        </Card>
      )}

      {/* Les quatre totaux : deux de constat, deux de projet — appariés deux par
          deux dans le même ordre que les colonnes du tableau. */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {isLoading
          ? [0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-muted/60" />
            ))
          : (
            <>
              <StatCard icon={Users} tone="current" label={`Inscrits ${data?.currentYear?.label ?? ''}`} value={totals.inscriptions} />
              <StatCard icon={School} tone="current" label="Classes ouvertes" value={totals.classes} />
              <StatCard icon={Target} tone="target" label={`Effectif cible ${data?.nextYear?.label ?? ''}`} value={totals.targetHeadcount} />
              <StatCard icon={TrendingUp} tone="target" label="Classes ciblées" value={totals.targetClasses} />
            </>
          )}
      </div>

      {/* ============================================================ la grille */}
      {isLoading ? (
        <div className="h-80 animate-pulse rounded-2xl bg-muted/60" />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            {/* 980px : en dessous, les deux champs de saisie et la barre de
                progrès se chevauchent, et l'on tape dans la mauvaise colonne. */}
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b bg-muted px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Niveau
                  </th>
                  <th colSpan={3} className="border-b border-l bg-orange-100 py-2 text-center text-sm font-bold text-orange-900">
                    {data?.currentYear?.label ?? 'Actuelle'}
                    <span className="ml-1 text-xs font-medium opacity-70">réel</span>
                  </th>
                  <th colSpan={5} className="border-b border-l-2 border-l-primary bg-primary py-2 text-center text-sm font-bold text-primary-foreground">
                    {data?.nextYear?.label ?? 'Suivante'}
                    <span className="ml-1 text-xs font-medium opacity-80">objectifs</span>
                  </th>
                </tr>
                <tr className="text-[11px] uppercase tracking-wider text-muted-foreground [&>th]:border-b [&>th]:bg-muted/60 [&>th]:py-2 [&>th]:font-bold">
                  <th className="px-4 text-left" />
                  <th className="px-3 text-center">Inscrits</th>
                  <th className="px-3 text-center">Classes</th>
                  <th className="px-3 text-center">Moy/classe</th>
                  <th className="border-l-2 border-l-primary px-3 text-center">Classes ciblées</th>
                  <th className="px-3 text-center">Moy/classe</th>
                  <th className="px-3 text-center">Effectif cible</th>
                  <th className="px-3 text-center">Progrès</th>
                  <th className="px-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={9}>
                      <div className="flex flex-col items-center gap-2.5 py-16 text-center">
                        <Layers className="h-10 w-10 opacity-40" />
                        <p className="text-base font-semibold">Aucun niveau à planifier</p>
                        <p className="max-w-lg text-sm text-muted-foreground">
                          Cette grille a une ligne par niveau d'enseignement. Tant qu'aucun n'est
                          défini dans Paramétrage › Niveaux, il n'y a rien à cibler.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
                {rows.map((r) => {
                  const d = draft[r.level.id] || { classes: 0, avg: 0 };
                  const target = effectif(r.level.id);
                  const isDirty = dirty(r);
                  const delta = target - r.actual.inscriptions;
                  return (
                    <tr
                      key={r.level.id}
                      className={cn(
                        'border-t transition-colors hover:bg-muted/30',
                        // Un objectif modifié mais non enregistré, en aplat : le
                        // bouton de sauvegarde est en bout de ligne, à 900px du
                        // champ que l'on vient de changer.
                        isDirty && 'bg-amber-50 hover:bg-amber-100'
                      )}
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold">{r.level.labelFr}</div>
                        <div className="text-xs text-muted-foreground">{r.level.cycle}</div>
                      </td>

                      {/* Actuals (réel) */}
                      <td className="px-3 py-2.5 text-center font-semibold tabular-nums">{r.actual.inscriptions}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{r.actual.classes}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-muted-foreground">
                        {r.actual.avgPerClass || '—'}
                      </td>

                      {/* Targets (editable) */}
                      <td className="border-l-2 border-l-primary/30 px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          aria-label={`Classes ciblées — ${r.level.labelFr}`}
                          className="mx-auto h-11 w-20 text-center font-semibold tabular-nums"
                          value={d.classes}
                          disabled={!canWrite}
                          onChange={(e) => setField(r.level.id, 'classes', e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          aria-label={`Moyenne par classe — ${r.level.labelFr}`}
                          className="mx-auto h-11 w-20 text-center font-semibold tabular-nums"
                          value={d.avg}
                          disabled={!canWrite}
                          onChange={(e) => setField(r.level.id, 'avg', e.target.value)}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="flex flex-col items-center">
                          <span className="text-lg font-bold tabular-nums">{target}</span>
                          {target > 0 && (
                            <span
                              className={cn(
                                'text-[11px] font-medium tabular-nums',
                                delta > 0 ? 'text-green-700' : 'text-muted-foreground'
                              )}
                            >
                              {delta > 0 ? `+${delta}` : delta} vs réel
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Progrès — validated inscriptions for next year vs. target */}
                      <td className="px-3 py-2.5">
                        <ProgressCell
                          enrolled={r.progress.enrolled}
                          target={r.target.targetHeadcount}
                          remaining={r.progress.remaining}
                          pct={r.progress.pct}
                        />
                      </td>

                      <td className="px-2 py-2">
                        <div className="flex items-center justify-center gap-1">
                          {canWrite && (
                            <Button
                              size="icon"
                              variant={isDirty ? 'default' : 'outline'}
                              title={isDirty ? 'Enregistrer' : 'Enregistré'}
                              disabled={save.isPending && savingId === r.level.id}
                              onClick={() => saveRow(r.level.id)}
                            >
                              <Save className="h-4 w-4" />
                            </Button>
                          )}
                          {canGenerate && (
                            <Button
                              size="icon"
                              variant="outline"
                              title="Générer les classes depuis ce plan"
                              disabled={isDirty || !Number(d.classes) || (generate.isPending && genId === r.level.id)}
                              onClick={() => generateRow(r.level.id)}
                            >
                              <Wand2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Effectif cible</strong> = Classes ciblées × Moyenne par classe, recalculé à la
          frappe ; chaque ligne s'enregistre séparément. La baguette ne s'active qu'une fois la
          ligne enregistrée — générer des classes depuis un objectif encore à l'écran créerait une
          grille que personne n'a validée.
        </span>
      </p>
    </div>
  );
}

/** Progress toward the effectif cible: a bar + "enrolled / target" + shortfall. */
function ProgressCell({ enrolled, target, remaining, pct }) {
  if (!target) return <div className="text-center text-xs text-muted-foreground">—</div>;
  const reached = enrolled >= target;
  // Quatre paliers en couleur pleine : à un coup d'œil sur la colonne entière,
  // on voit quels niveaux remplissent et lesquels décrochent.
  const barColor = reached
    ? 'bg-green-600'
    : pct >= 75
    ? 'bg-primary'
    : pct >= 40
    ? 'bg-amber-500'
    : 'bg-red-500';
  return (
    <div className="mx-auto w-32 space-y-1">
      <div className="flex items-center justify-between gap-1 text-xs tabular-nums">
        <span className="font-semibold">
          {enrolled}
          <span className="font-normal text-muted-foreground"> / {target}</span>
        </span>
        {reached ? (
          <span className="rounded-full bg-green-600 px-1.5 text-[10px] font-bold text-white">
            atteint
          </span>
        ) : (
          <span className="font-semibold text-red-600">−{remaining}</span>
        )}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="flex items-center gap-3 py-4">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white',
            tone === 'target' ? 'bg-primary' : 'bg-orange-500'
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-2xl font-bold leading-none tabular-nums">{value}</div>
          <div className="truncate text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}
