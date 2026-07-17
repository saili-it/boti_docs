import { useEffect, useState } from 'react';
import { Save, Info } from 'lucide-react';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import { usePeriodTemplates, useSavePeriodTemplate } from './periods.api';

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

const SLOT_COUNT = { Semestre: 2, Trimestre: 3 };
const DEFAULT_SLOT = { startDay: 1, startMonth: 9, endDay: 30, endMonth: 6 };

/**
 * Gestion des périodes — one template PER CYCLE: 2 semestres or 3 trimestres,
 * each with its day+month bounds. Applies automatically to every année.
 */
export default function PeriodsDialog({ open, onClose }) {
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const { data: templates, isLoading } = usePeriodTemplates();
  const save = useSavePeriodTemplate();

  const [cycle, setCycle] = useState(null);
  const [type, setType] = useState('Semestre');
  const [slots, setSlots] = useState([]);

  // Load the selected cycle's template into the form.
  const loadCycle = (tpl) => {
    setCycle(tpl.cycle);
    setType(tpl.type);
    setSlots(tpl.slots.map((s) => ({
      startDay: s.startDay, startMonth: s.startMonth, endDay: s.endDay, endMonth: s.endMonth,
    })));
  };

  useEffect(() => {
    if (templates?.length && cycle === null) loadCycle(templates[0]);
  }, [templates, cycle]);

  // Switching type grows/shrinks the slot list.
  const changeType = (t) => {
    setType(t);
    const n = SLOT_COUNT[t];
    setSlots((prev) => {
      const next = prev.slice(0, n);
      while (next.length < n) next.push({ ...DEFAULT_SLOT });
      return next;
    });
  };

  const setSlot = (i, k, v) =>
    setSlots((prev) => prev.map((s, idx) => (idx === i ? { ...s, [k]: Number(v) } : s)));

  const submit = () => {
    save.mutate(
      { cycle, type, slots },
      {
        onSuccess: () =>
          toast.success(`Périodes du cycle ${cycle} enregistrées — appliquées à toutes les années`),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const label = (i) => `${type} ${i + 1}`;

  return (
    <Dialog open={open} onClose={onClose} className="max-w-xl">
      <DialogHeader
        title="Gestion des périodes"
        description="Chaque cycle choisit son découpage — 2 semestres ou 3 trimestres. Il s'applique automatiquement à chaque année scolaire."
      />

      {isLoading || cycle === null ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <div className="space-y-5">
          {/* Cycle selector */}
          <div className="flex flex-wrap gap-2">
            {templates.map((tpl) => (
              <button
                key={tpl.cycle}
                type="button"
                onClick={() => loadCycle(tpl)}
                className={cn(
                  'rounded-md border px-3 py-1.5 text-sm font-medium transition',
                  tpl.cycle === cycle
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-input text-muted-foreground hover:bg-muted'
                )}
              >
                {tpl.cycle}
                <span className="ml-1.5 text-xs opacity-70">
                  ({tpl.type === 'Trimestre' ? '3' : '2'})
                </span>
              </button>
            ))}
          </div>

          {/* Découpage toggle */}
          <div className="flex items-center gap-3">
            <Label className="text-xs text-muted-foreground">Découpage</Label>
            <div className="flex gap-1 rounded-md border p-0.5">
              {['Semestre', 'Trimestre'].map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={!canWrite}
                  onClick={() => changeType(t)}
                  className={cn(
                    'rounded px-3 py-1 text-sm font-medium transition',
                    type === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                  )}
                >
                  {t === 'Semestre' ? '2 semestres' : '3 trimestres'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            Seuls le jour et le mois sont définis. L'année est déduite automatiquement (une période
            peut s'étendre sur l'année civile suivante, ex. Sept → Jan).
          </div>

          {/* Slot rows */}
          <div className="space-y-4">
            {slots.map((slot, i) => (
              <div key={i} className="rounded-lg border p-4">
                <div className="mb-3 text-sm font-semibold">{label(i)}</div>
                <div className="grid grid-cols-2 gap-4">
                  <DateField label="Date début" slot={slot} onSet={(k, v) => setSlot(i, k, v)}
                    dayKey="startDay" monthKey="startMonth" disabled={!canWrite} />
                  <DateField label="Date fin" slot={slot} onSet={(k, v) => setSlot(i, k, v)}
                    dayKey="endDay" monthKey="endMonth" disabled={!canWrite} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        {canWrite && (
          <Button onClick={submit} disabled={save.isPending || cycle === null}>
            <Save className="h-4 w-4" /> Enregistrer
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}

function DateField({ label, slot, onSet, dayKey, monthKey, disabled }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-2">
        <Select className="w-20" value={slot[dayKey] ?? ''} disabled={disabled}
          onChange={(e) => onSet(dayKey, e.target.value)}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </Select>
        <Select className="flex-1" value={slot[monthKey] ?? ''} disabled={disabled}
          onChange={(e) => onSet(monthKey, e.target.value)}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </Select>
      </div>
    </div>
  );
}
