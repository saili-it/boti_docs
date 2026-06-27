import { useEffect, useMemo, useState } from 'react';
import { Save, Target, Users, School, TrendingUp, Wand2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import { usePlanificationGrid, useSaveTarget, useGenerateFromPlan } from './planification.api';

/**
 * Objectifs d'inscriptions par niveau (planification — module_01 §5.4).
 * Left = current année actuals (réel). Right = next année targets (editable):
 * Classes ciblées × Moyenne par classe → Effectif cible (auto). Save per row.
 * Progrès = validated inscriptions for next year vs. the target.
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

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  const setField = (levelId, key, value) =>
    setDraft((d) => ({ ...d, [levelId]: { ...d[levelId], [key]: value } }));

  const dirty = (r) =>
    (Number(draft[r.level.id]?.classes) || 0) !== (r.target.targetClasses ?? 0) ||
    (Number(draft[r.level.id]?.avg) || 0) !== (r.target.targetAvgPerClass ?? 0);

  const generateRow = (levelId) => {
    if (!data?.nextYear) return toast.error('Aucune année à planifier');
    const target = effectif(levelId);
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Objectifs d'inscriptions par niveau</h1>
        <p className="text-sm text-muted-foreground">
          Planifiez la capacité de l'année prochaine par niveau. <span className="text-foreground">Effectif cible</span> ={' '}
          Classes ciblées × Moyenne par classe.
        </p>
      </div>

      {/* Summary cards: this year vs. the plan */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard icon={Users} tone="current" label={`Inscrits ${data?.currentYear?.label ?? ''}`} value={totals.inscriptions} />
        <StatCard icon={School} tone="current" label="Classes ouvertes" value={totals.classes} />
        <StatCard icon={Target} tone="target" label={`Effectif cible ${data?.nextYear?.label ?? ''}`} value={totals.targetHeadcount} />
        <StatCard icon={TrendingUp} tone="target" label="Classes ciblées" value={totals.targetClasses} />
      </div>

      {/* The grid */}
      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="bg-muted/40 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Niveau
                </th>
                <th colSpan={3} className="border-l bg-orange-500/10 py-2 text-center text-sm font-bold text-orange-600 dark:text-orange-400">
                  {data?.currentYear?.label ?? 'Actuelle'}
                  <span className="ml-1 text-xs font-normal opacity-70">réel</span>
                </th>
                <th colSpan={5} className="border-l bg-primary/10 py-2 text-center text-sm font-bold text-primary">
                  {data?.nextYear?.label ?? 'Suivante'}
                  <span className="ml-1 text-xs font-normal opacity-70">objectifs</span>
                </th>
              </tr>
              <tr className="text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2 text-left" />
                <th className="px-3 py-2 text-center font-medium">Inscrits</th>
                <th className="px-3 py-2 text-center font-medium">Classes</th>
                <th className="px-3 py-2 text-center font-medium">Moy/classe</th>
                <th className="border-l px-3 py-2 text-center font-medium">Classes ciblées</th>
                <th className="px-3 py-2 text-center font-medium">Moy/classe</th>
                <th className="px-3 py-2 text-center font-medium">Effectif cible</th>
                <th className="px-3 py-2 text-center font-medium">Progrès</th>
                <th className="px-3 py-2 text-center font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-muted-foreground">
                    Aucun niveau pour le moment.
                  </td>
                </tr>
              )}
              {rows.map((r) => {
                const d = draft[r.level.id] || { classes: 0, avg: 0 };
                const target = effectif(r.level.id);
                const isDirty = dirty(r);
                const delta = target - r.actual.inscriptions;
                return (
                  <tr key={r.level.id} className="border-t hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{r.level.labelFr}</div>
                      <div className="text-xs text-muted-foreground">{r.level.cycle}</div>
                    </td>

                    {/* Actuals (réel) */}
                    <td className="px-3 py-2.5 text-center tabular-nums">{r.actual.inscriptions}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{r.actual.classes}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums text-muted-foreground">
                      {r.actual.avgPerClass || '—'}
                    </td>

                    {/* Targets (editable) */}
                    <td className="border-l px-2 py-2">
                      <Input
                        type="number"
                        min={0}
                        className="mx-auto h-9 w-16 text-center"
                        value={d.classes}
                        disabled={!canWrite}
                        onChange={(e) => setField(r.level.id, 'classes', e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        type="number"
                        min={0}
                        className="mx-auto h-9 w-16 text-center"
                        value={d.avg}
                        disabled={!canWrite}
                        onChange={(e) => setField(r.level.id, 'avg', e.target.value)}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <div className="flex flex-col items-center">
                        <span className="text-base font-semibold tabular-nums">{target}</span>
                        {target > 0 && (
                          <span
                            className={cn(
                              'text-[11px] tabular-nums',
                              delta > 0 ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'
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

      {!data?.nextYear && (
        <p className="text-sm text-amber-600">
          Aucune année suivante trouvée — ouvrez « Années scolaires » pour que l'année suivante soit créée, puis planifiez ici.
        </p>
      )}
    </div>
  );
}

/** Progress toward the effectif cible: a bar + "enrolled / target" + shortfall. */
function ProgressCell({ enrolled, target, remaining, pct }) {
  if (!target) return <div className="text-center text-xs text-muted-foreground">—</div>;
  const reached = enrolled >= target;
  const barColor = reached
    ? 'bg-green-500'
    : pct >= 75
    ? 'bg-primary'
    : pct >= 40
    ? 'bg-amber-500'
    : 'bg-red-500';
  return (
    <div className="mx-auto w-32 space-y-1">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className="font-medium">
          {enrolled}
          <span className="text-muted-foreground"> / {target}</span>
        </span>
        {reached ? (
          <span className="text-green-600 dark:text-green-400">✓</span>
        ) : (
          <span className="text-red-600 dark:text-red-400">−{remaining}</span>
        )}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 py-4">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
            tone === 'target'
              ? 'bg-primary/10 text-primary'
              : 'bg-orange-500/10 text-orange-600 dark:text-orange-400'
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-2xl font-bold tabular-nums leading-none">{value}</div>
          <div className="truncate text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}
