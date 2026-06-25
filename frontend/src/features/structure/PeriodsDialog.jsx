import { useEffect, useState } from 'react';
import { Save, Info } from 'lucide-react';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import { useSemesterTemplate, useSaveSemesterTemplate } from './periods.api';

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

/**
 * Gestion des périodes — edit the ONE semester template (S1 / S2 day+month).
 * It applies automatically to every année; no per-année setup.
 */
export default function PeriodsDialog({ open, onClose }) {
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const { data: tpl, isLoading } = useSemesterTemplate();
  const save = useSaveSemesterTemplate();

  const [form, setForm] = useState(null);
  useEffect(() => {
    if (tpl) {
      const { id, schoolId, createdAt, updatedAt, ...fields } = tpl;
      setForm(fields);
    }
  }, [tpl]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: Number(v) }));

  const submit = () => {
    save.mutate(form, {
      onSuccess: () => toast.success('Périodes enregistrées — appliquées à toutes les années'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <Dialog open={open} onClose={onClose} className="max-w-xl">
      <DialogHeader
        title="Gestion des périodes"
        description="Définissez les semestres une seule fois — ils s'appliquent automatiquement à chaque année scolaire."
      />

      <div className="mb-4 flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        Seuls le jour et le mois sont définis. L'année est déduite automatiquement (Semestre 1
        peut s'étendre sur l'année suivante, ex. Sept → Jan).
      </div>

      {isLoading || !form ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <div className="space-y-5">
          <SemesterRow
            title="Semestre 1"
            form={form}
            set={set}
            keys={{ sd: 's1StartDay', sm: 's1StartMonth', ed: 's1EndDay', em: 's1EndMonth' }}
            disabled={!canWrite}
          />
          <SemesterRow
            title="Semestre 2"
            form={form}
            set={set}
            keys={{ sd: 's2StartDay', sm: 's2StartMonth', ed: 's2EndDay', em: 's2EndMonth' }}
            disabled={!canWrite}
          />
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        {canWrite && (
          <Button onClick={submit} disabled={save.isPending || !form}>
            <Save className="h-4 w-4" /> Enregistrer
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}

function SemesterRow({ title, form, set, keys, disabled }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="mb-3 text-sm font-semibold">{title}</div>
      <div className="grid grid-cols-2 gap-4">
        <DateField label="Date début" form={form} set={set} dayKey={keys.sd} monthKey={keys.sm} disabled={disabled} />
        <DateField label="Date fin" form={form} set={set} dayKey={keys.ed} monthKey={keys.em} disabled={disabled} />
      </div>
    </div>
  );
}

function DateField({ label, form, set, dayKey, monthKey, disabled }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-2">
        <Select
          className="w-20"
          value={form[dayKey] ?? ''}
          disabled={disabled}
          onChange={(e) => set(dayKey, e.target.value)}
        >
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </Select>
        <Select
          className="flex-1"
          value={form[monthKey] ?? ''}
          disabled={disabled}
          onChange={(e) => set(monthKey, e.target.value)}
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </Select>
      </div>
    </div>
  );
}
