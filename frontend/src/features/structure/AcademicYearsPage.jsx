import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, CalendarCog, LockOpen, Lock, Save } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { academicYearsResource } from '@/lib/resources';
import { formatDate as fmt } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import PeriodsDialog from './PeriodsDialog';

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

/** Lifecycle badge: upcoming → active → archived (with a re-opened hint). */
function StatusBadge({ row }) {
  if (row.status === 'active') return <Badge variant="success">Active</Badge>;
  if (row.status === 'upcoming') return <Badge variant="info">À venir</Badge>;
  return row.reopenedAt ? (
    <Badge variant="warning">Archivée · ré-ouverte</Badge>
  ) : (
    <Badge variant="muted">Archivée</Badge>
  );
}

const columns = [
  { key: 'label', label: 'Année' },
  { key: 'startDate', label: 'Début', render: (r) => fmt(r.startDate) },
  { key: 'endDate', label: 'Fin', render: (r) => fmt(r.endDate) },
  { key: 'status', label: 'Statut', render: (r) => <StatusBadge row={r} /> },
];

export default function AcademicYearsPage() {
  const [periodsOpen, setPeriodsOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const qc = useQueryClient();

  const lockAction = useMutation({
    mutationFn: ({ id, action }) => api.put(`/academic-years/${id}/${action}`),
    onSuccess: (_d, { action }) => {
      qc.invalidateQueries({ queryKey: ['/academic-years'] });
      toast.success(action === 'reopen' ? 'Année ré-ouverte' : 'Année re-verrouillée');
    },
    onError: (e) => toast.error(e.message || 'Échec'),
  });

  const headerActions = (
    <>
      <Button variant="outline" onClick={() => setCalendarOpen(true)}>
        <CalendarCog className="h-4 w-4" /> Calendrier de l'année
      </Button>
      <Button variant="outline" onClick={() => setPeriodsOpen(true)}>
        <CalendarRange className="h-4 w-4" /> Gestion des périodes
      </Button>
    </>
  );

  const rowActions = canWrite
    ? (row) => {
        if (row.status !== 'archived') return null;
        return row.reopenedAt ? (
          <Button variant="ghost" size="icon" title="Re-verrouiller (lecture seule)"
            disabled={lockAction.isPending}
            onClick={() => lockAction.mutate({ id: row.id, action: 'relock' })}>
            <Lock className="h-4 w-4" />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" title="Ré-ouvrir pour corrections"
            disabled={lockAction.isPending}
            onClick={() => lockAction.mutate({ id: row.id, action: 'reopen' })}>
            <LockOpen className="h-4 w-4 text-amber-600" />
          </Button>
        );
      }
    : undefined;

  return (
    <>
      <ResourcePage
        title="Années scolaires"
        description="Entièrement automatique : définissez une seule fois le calendrier (dates de début et de fin) et les années se génèrent d'elles-mêmes. Une année est « active » entre ses dates, puis « archivée » (lecture seule) après sa date de fin. Ré-ouvrez-la ponctuellement pour une correction. Les périodes se définissent via « Gestion des périodes »."
        resource={academicYearsResource}
        columns={columns}
        actions={headerActions}
        allowCreate={false}
        allowEdit={false}
        hideDelete
        rowActions={rowActions}
        writePerm="academicYear:write"
      />

      <PeriodsDialog open={periodsOpen} onClose={() => setPeriodsOpen(false)} />
      <CalendarDialog open={calendarOpen} onClose={() => setCalendarOpen(false)} canWrite={canWrite} />
    </>
  );
}

/** Set the year calendar (start/end day+month) — one pattern, years auto-generate. */
function CalendarDialog({ open, onClose, canWrite }) {
  const qc = useQueryClient();
  const { data: cal, isLoading } = useQuery({
    queryKey: ['/academic-years/calendar'],
    queryFn: async () => (await api.get('/academic-years/calendar')).calendar,
    enabled: open,
  });
  const save = useMutation({
    mutationFn: (body) => api.put('/academic-years/calendar', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/academic-years/calendar'] });
      qc.invalidateQueries({ queryKey: ['/academic-years'] });
      toast.success('Calendrier enregistré — années réalignées');
      onClose();
    },
    onError: (e) => toast.error(e.message || 'Échec'),
  });

  const [form, setForm] = useState(null);
  useEffect(() => {
    if (cal) setForm({
      yearStartDay: cal.yearStartDay, yearStartMonth: cal.yearStartMonth,
      yearEndDay: cal.yearEndDay, yearEndMonth: cal.yearEndMonth,
    });
  }, [cal]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: Number(v) }));

  return (
    <Dialog open={open} onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Calendrier de l'année scolaire"
        description="Définissez le début et la fin de l'année scolaire. Les années sont générées automatiquement à partir de ce modèle — rien à créer à la main."
      />
      {isLoading || !form ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <DayMonth label="Date de début" form={form} set={set}
            dayKey="yearStartDay" monthKey="yearStartMonth" disabled={!canWrite} />
          <DayMonth label="Date de fin" form={form} set={set}
            dayKey="yearEndDay" monthKey="yearEndMonth" disabled={!canWrite} />
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        {canWrite && (
          <Button onClick={() => save.mutate(form)} disabled={save.isPending || !form}>
            <Save className="h-4 w-4" /> Enregistrer
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}

function DayMonth({ label, form, set, dayKey, monthKey, disabled }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-2">
        <Select className="w-24" value={form[dayKey] ?? ''} disabled={disabled}
          onChange={(e) => set(dayKey, e.target.value)}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </Select>
        <Select className="flex-1" value={form[monthKey] ?? ''} disabled={disabled}
          onChange={(e) => set(monthKey, e.target.value)}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </Select>
      </div>
    </div>
  );
}
