import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, LockOpen, Lock } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { academicYearsResource } from '@/lib/resources';
import { formatDate as fmt } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
// schoolId is implied by the active établissement.
import { academicYearSchema as schema } from './structure.schemas';
import PeriodsDialog from './PeriodsDialog';

/** Lifecycle badge: upcoming → active → archived (with a re-opened hint). */
function StatusBadge({ row }) {
  if (row.status === 'active') return <Badge variant="success">Active</Badge>;
  if (row.status === 'upcoming') return <Badge variant="info">À venir</Badge>;
  // archived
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

const fields = [
  { name: 'label', label: 'Libellé', type: 'text', required: true, placeholder: '2025/2026' },
  { name: 'startDate', label: 'Date de début', type: 'date', required: true },
  { name: 'endDate', label: 'Date de fin', type: 'date', required: true },
];

export default function AcademicYearsPage() {
  const [periodsOpen, setPeriodsOpen] = useState(false);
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
    <Button variant="outline" onClick={() => setPeriodsOpen(true)}>
      <CalendarRange className="h-4 w-4" /> Gestion des périodes
    </Button>
  );

  // Archived years get a re-open / re-lock action (writable for corrections).
  const rowActions = canWrite
    ? (row) => {
        if (row.status !== 'archived') return null;
        return row.reopenedAt ? (
          <Button
            variant="ghost"
            size="icon"
            title="Re-verrouiller (lecture seule)"
            disabled={lockAction.isPending}
            onClick={() => lockAction.mutate({ id: row.id, action: 'relock' })}
          >
            <Lock className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            title="Ré-ouvrir pour corrections"
            disabled={lockAction.isPending}
            onClick={() => lockAction.mutate({ id: row.id, action: 'reopen' })}
          >
            <LockOpen className="h-4 w-4 text-amber-600" />
          </Button>
        );
      }
    : undefined;

  return (
    <>
      <ResourcePage
        title="Années scolaires"
        description="Les années vont du 01 sept. au 30 juin et sont gérées automatiquement : l'année en cours et la suivante apparaissent d'elles-mêmes. Une année devient « archivée » (lecture seule) après sa date de fin — plus aucune inscription, paiement ni modification. Ré-ouvrez-la ponctuellement pour une correction. Les périodes se définissent via « Gestion des périodes »."
        resource={academicYearsResource}
        schema={schema}
        columns={columns}
        fields={fields}
        actions={headerActions}
        allowCreate={false}
        rowActions={rowActions}
        writePerm="academicYear:write"
        emptyValues={{ label: '', startDate: '', endDate: '' }}
        toFormValues={(r) => ({
          id: r.id,
          label: r.label,
          startDate: fmt(r.startDate),
          endDate: fmt(r.endDate),
        })}
        toPayload={(v) => ({ label: v.label, startDate: v.startDate, endDate: v.endDate })}
      />

      <PeriodsDialog open={periodsOpen} onClose={() => setPeriodsOpen(false)} />
    </>
  );
}
