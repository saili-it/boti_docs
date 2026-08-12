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

/**
 * Lifecycle badge: upcoming → active → archived (with a re-opened hint).
 *
 * L'année ACTIVE porte un aplat plein, les autres une teinte : sur une liste
 * de six lignes qui se ressemblent toutes, la seule question qu'on se pose en
 * arrivant est « laquelle tourne en ce moment ».
 */
function StatusBadge({ row }) {
  if (row.status === 'active') return <Badge className="bg-green-600 text-white">Active</Badge>;
  if (row.status === 'upcoming') return <Badge variant="info">À venir</Badge>;
  return row.reopenedAt ? (
    <Badge variant="warning">Archivée · ré-ouverte</Badge>
  ) : (
    <Badge variant="muted">Archivée</Badge>
  );
}

/** « 2026-09-01 » → « 01/09/2026 » : l'école lit ses dates dans cet ordre. */
const frDate = (iso) => {
  const s = fmt(iso);
  return s ? s.split('-').reverse().join('/') : '—';
};

const columns = [
  {
    key: 'label',
    label: 'Année',
    render: (r) => <span className="font-semibold tabular-nums">{r.label}</span>,
  },
  {
    key: 'startDate',
    label: 'Début',
    render: (r) => <span className="whitespace-nowrap tabular-nums">{frDate(r.startDate)}</span>,
  },
  {
    key: 'endDate',
    label: 'Fin',
    render: (r) => <span className="whitespace-nowrap tabular-nums">{frDate(r.endDate)}</span>,
  },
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
      {/* Deux phrases, pas six : le cycle de vie est déjà porté par les badges
          de la colonne « Statut » et par les info-bulles des deux boutons de
          verrouillage. Le répéter en tête d'écran faisait un paragraphe que
          plus personne ne lisait — celui du dialogue compris. */}
      <ResourcePage
        title="Années scolaires"
        description="Rien à créer à la main : le calendrier ci-contre suffit, les années se génèrent d'elles-mêmes. Une année est active entre ses dates, puis archivée (lecture seule) — ré-ouvrez-la ponctuellement pour une correction."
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

  // Le motif relu en une phrase. Quatre listes déroulantes ne disent pas ce
  // qu'elles produisent ensemble : on choisit « 1 » et « Septembre » sans voir
  // l'année qu'on vient de dessiner, et c'est ce qui fait valider un 30 juin
  // pour un 30 juillet.
  const apercu = form
    ? `Du ${form.yearStartDay} ${MONTHS[form.yearStartMonth - 1]?.toLowerCase()} `
      + `au ${form.yearEndDay} ${MONTHS[form.yearEndMonth - 1]?.toLowerCase()}, chaque année.`
    : null;

  return (
    <Dialog open={open} onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Calendrier de l'année scolaire"
        description="Définissez le début et la fin de l'année scolaire. Les années sont générées automatiquement à partir de ce modèle — rien à créer à la main."
      />
      {isLoading || !form ? (
        <div className="grid grid-cols-2 gap-4">
          <div className="h-16 animate-pulse rounded-xl bg-muted/60" />
          <div className="h-16 animate-pulse rounded-xl bg-muted/60" />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DayMonth label="Date de début" form={form} set={set}
              dayKey="yearStartDay" monthKey="yearStartMonth" disabled={!canWrite} />
            <DayMonth label="Date de fin" form={form} set={set}
              dayKey="yearEndDay" monthKey="yearEndMonth" disabled={!canWrite} />
          </div>
          <p className="flex items-start gap-2 rounded-xl bg-muted px-3.5 py-2.5 text-sm font-medium">
            <CalendarRange className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            {apercu}
          </p>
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
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold">{label}</Label>
      <div className="flex min-w-0 gap-2">
        <Select className="h-11 w-20 shrink-0 tabular-nums" aria-label={`${label} — jour`}
          value={form[dayKey] ?? ''} disabled={disabled}
          onChange={(e) => set(dayKey, e.target.value)}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </Select>
        <Select className="h-11 min-w-0 flex-1" aria-label={`${label} — mois`}
          value={form[monthKey] ?? ''} disabled={disabled}
          onChange={(e) => set(monthKey, e.target.value)}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </Select>
      </div>
    </div>
  );
}
