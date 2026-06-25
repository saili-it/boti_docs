import { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2, X, GraduationCap, Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { levelsResource } from '@/lib/resources';
import { LEVEL_CYCLES, EVALUATION_TYPES } from './structure.schemas';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

// Each cycle gets a distinct accent for quick visual grouping.
const CYCLE_STYLES = {
  Préscolaire: { bar: 'bg-pink-500', chip: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' },
  Primaire: { bar: 'bg-sky-500', chip: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  Collège: { bar: 'bg-violet-500', chip: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
  Lycée: { bar: 'bg-amber-500', chip: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
};
const cycleStyle = (c) => CYCLE_STYLES[c] || { bar: 'bg-muted-foreground/40', chip: 'bg-muted text-muted-foreground' };

let tmpId = 0;
const blankRow = () => ({
  _tmp: `new-${++tmpId}`,
  cycle: '', code: '', labelFr: '', labelAr: '',
  nextLevelId: '', evaluationTypes: [], admissionTest: false, isActive: true,
});
const toRow = (l) => ({
  id: l.id,
  cycle: l.cycle ?? '', code: l.code ?? '', labelFr: l.labelFr ?? '', labelAr: l.labelAr ?? '',
  nextLevelId: l.nextLevel?.id ?? l.nextLevelId ?? '',
  evaluationTypes: l.evaluationTypes ?? [],
  admissionTest: Boolean(l.admissionTest),
  isActive: l.isActive !== false,
  order: l.order ?? 0,
});

/** Gestion des niveaux d'enseignement — polished inline-editable grid. */
export default function LevelsPage() {
  const canWrite = useAuthStore((s) => s.can('level:write'));
  const { data: levels, isLoading } = levelsResource.useList();
  const create = levelsResource.useCreate();
  const update = levelsResource.useUpdate();
  const remove = levelsResource.useRemove();

  const [rows, setRows] = useState([]);
  const [savingKey, setSavingKey] = useState(null);

  useEffect(() => {
    if (!levels) return;
    setRows((prev) => [...levels.map(toRow), ...prev.filter((r) => r._tmp)]);
  }, [levels]);

  // Snapshot of saved rows to detect "dirty" (unsaved edits).
  const savedById = useMemo(
    () => Object.fromEntries((levels || []).map((l) => [l.id, toRow(l)])),
    [levels]
  );
  const levelOptions = useMemo(
    () => (levels || []).map((l) => ({ id: l.id, label: l.labelFr })),
    [levels]
  );

  const keyOf = (r) => r.id || r._tmp;
  const setField = (key, field, value) =>
    setRows((rs) => rs.map((r) => (keyOf(r) === key ? { ...r, [field]: value } : r)));
  const addRow = () => setRows((rs) => [...rs, blankRow()]);

  const isDirty = (r) => {
    if (r._tmp) return true;
    const s = savedById[r.id];
    if (!s) return true;
    return (
      r.cycle !== s.cycle || r.code !== s.code || r.labelFr !== s.labelFr ||
      r.labelAr !== s.labelAr || r.nextLevelId !== s.nextLevelId ||
      r.admissionTest !== s.admissionTest || r.isActive !== s.isActive ||
      JSON.stringify(r.evaluationTypes) !== JSON.stringify(s.evaluationTypes)
    );
  };

  const payload = (r, index) => ({
    cycle: r.cycle, code: r.code || null, labelFr: r.labelFr, labelAr: r.labelAr || null,
    order: r.order ?? index, nextLevelId: r.nextLevelId || null,
    evaluationTypes: r.evaluationTypes, admissionTest: Boolean(r.admissionTest), isActive: Boolean(r.isActive),
  });

  const saveRow = async (r, index) => {
    if (!r.cycle || !r.labelFr) return toast.error('Cycle et Titre sont requis');
    setSavingKey(keyOf(r));
    try {
      if (r.id) await update.mutateAsync({ id: r.id, ...payload(r, index) });
      else {
        await create.mutateAsync(payload(r, index));
        setRows((rs) => rs.filter((x) => x._tmp !== r._tmp));
      }
      toast.success('Niveau enregistré');
    } catch (e) {
      toast.error(e?.message || 'Échec');
    } finally {
      setSavingKey(null);
    }
  };

  const deleteRow = async (r) => {
    if (r._tmp) return setRows((rs) => rs.filter((x) => x._tmp !== r._tmp));
    try {
      await remove.mutateAsync(r.id);
      toast.success('Niveau supprimé');
    } catch (e) {
      toast.error(e?.message || 'Suppression impossible');
    }
  };

  const count = rows.filter((r) => !r._tmp).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Niveaux d'enseignement</h1>
            <p className="text-sm text-muted-foreground">
              {count} niveau{count > 1 ? 'x' : ''} · modifiable directement, enregistrement par ligne.
            </p>
          </div>
        </div>
        {canWrite && (
          <Button onClick={addRow}>
            <Plus className="h-4 w-4" /> Ajouter un niveau
          </Button>
        )}
      </div>

      <Card className="overflow-hidden border-border/60 shadow-sm">
        <CardContent className="p-0">
          <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
            <colgroup>
              <col className="w-[12%]" /> {/* Cycle */}
              <col className="w-[7%]" />  {/* Code */}
              <col className="w-[15%]" /> {/* Titre */}
              <col className="w-[13%]" /> {/* Titre arabe */}
              <col className="w-[14%]" /> {/* Niveau supérieur */}
              <col className="w-[16%]" /> {/* Type d'évaluation */}
              <col className="w-[9%]" />  {/* Test admission */}
              <col className="w-[7%]" />  {/* Active */}
              <col className="w-[7%]" />  {/* Actions */}
            </colgroup>
            <thead>
              <tr className="[&>th]:border-b [&>th]:bg-muted/60 [&>th]:px-2 [&>th]:py-3 [&>th]:text-left [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                <th className="pl-3">Cycle</th>
                <th>Code</th>
                <th>Titre</th>
                <th>Titre arabe</th>
                <th>Niveau supérieur</th>
                <th>Type d'évaluation</th>
                <th className="text-center">Test admission</th>
                <th className="text-center">Active</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={9} className="py-12 text-center text-muted-foreground">Chargement…</td></tr>
              )}
              {!isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={9}>
                    <div className="flex flex-col items-center gap-2 py-14 text-muted-foreground">
                      <GraduationCap className="h-8 w-8 opacity-40" />
                      <p className="text-sm">Aucun niveau pour le moment.</p>
                      {canWrite && (
                        <Button variant="outline" size="sm" onClick={addRow}>
                          <Plus className="h-4 w-4" /> Ajouter le premier niveau
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {rows.map((r, i) => {
                const key = keyOf(r);
                const disabled = !canWrite;
                const dirty = isDirty(r);
                const cs = cycleStyle(r.cycle);
                return (
                  <tr
                    key={key}
                    className={cn(
                      'group border-b transition-colors hover:bg-muted/30',
                      r._tmp && 'bg-primary/[0.04]'
                    )}
                  >
                    {/* Cycle — colored left bar + select */}
                    <td className="py-2.5 pl-3 pr-2">
                      <div className="flex items-center gap-2">
                        <span className={cn('h-9 w-1.5 shrink-0 rounded-full', cs.bar)} />
                        <Select className="h-9 w-full min-w-0" value={r.cycle} disabled={disabled}
                          onChange={(e) => setField(key, 'cycle', e.target.value)}>
                          <option value="">Cycle…</option>
                          {LEVEL_CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </Select>
                      </div>
                    </td>
                    <td className="px-2 py-2.5">
                      <Input className="h-9 w-full min-w-0 font-mono" placeholder="—" value={r.code} disabled={disabled}
                        onChange={(e) => setField(key, 'code', e.target.value)} />
                    </td>
                    <td className="px-2 py-2.5">
                      <Input className="h-9 w-full min-w-0 font-medium" placeholder="Titre" value={r.labelFr} disabled={disabled}
                        onChange={(e) => setField(key, 'labelFr', e.target.value)} />
                    </td>
                    <td className="px-2 py-2.5">
                      <Input className="h-9 w-full min-w-0 text-right" dir="rtl" placeholder="بالعربية" value={r.labelAr} disabled={disabled}
                        onChange={(e) => setField(key, 'labelAr', e.target.value)} />
                    </td>
                    <td className="px-2 py-2.5">
                      <Select className="h-9 w-full min-w-0" value={r.nextLevelId} disabled={disabled}
                        onChange={(e) => setField(key, 'nextLevelId', e.target.value)}>
                        <option value="">—</option>
                        {levelOptions.filter((o) => o.id !== r.id).map((o) => (
                          <option key={o.id} value={o.id}>{o.label}</option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-2 py-2.5">
                      <TagField value={r.evaluationTypes} options={EVALUATION_TYPES} disabled={disabled}
                        onChange={(v) => setField(key, 'evaluationTypes', v)} />
                    </td>
                    <td className="px-2 py-2.5">
                      <Toggle checked={r.admissionTest} disabled={disabled}
                        onChange={(v) => setField(key, 'admissionTest', v)} label="obligatoire" />
                    </td>
                    <td className="px-2 py-2.5">
                      <Toggle checked={r.isActive} disabled={disabled}
                        onChange={(v) => setField(key, 'isActive', v)} />
                    </td>
                    <td className="px-3 py-2.5">
                      {canWrite && (
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="icon"
                            variant={dirty ? 'default' : 'outline'}
                            title={dirty ? 'Enregistrer' : 'Enregistré'}
                            disabled={savingKey === key}
                            onClick={() => saveRow(r, i)}
                          >
                            {dirty ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Supprimer"
                            className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                            onClick={() => deleteRow(r)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Cycle legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>Cycles :</span>
        {LEVEL_CYCLES.map((c) => (
          <span key={c} className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-full', cycleStyle(c).bar)} />
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Tag field: pick from options → removable chips. */
function TagField({ value, options, onChange, disabled }) {
  const add = (v) => {
    const t = v.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
  };
  const remaining = options.filter((o) => !value.includes(o));
  return (
    <div className="w-full min-w-0 space-y-1.5">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((t, i) => (
            <span
              key={t}
              className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary"
            >
              {t}
              {!disabled && (
                <button type="button" onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                  className="rounded-full hover:bg-primary/20">
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {!disabled && remaining.length > 0 && (
        <Select className="h-8 text-xs" value="" onChange={(e) => { if (e.target.value) add(e.target.value); }}>
          <option value="">+ ajouter…</option>
          {remaining.map((o) => <option key={o} value={o}>{o}</option>)}
        </Select>
      )}
    </div>
  );
}

/** A small on/off toggle switch. With a label it stacks vertically (compact). */
function Toggle({ checked, onChange, disabled, label }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
          checked ? 'bg-green-500' : 'bg-zinc-300 dark:bg-zinc-600',
          disabled && 'cursor-not-allowed opacity-50'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-4' : 'translate-x-0.5'
          )}
        />
      </button>
      {label && <span className="text-[10px] leading-tight text-muted-foreground">{label}</span>}
    </div>
  );
}
