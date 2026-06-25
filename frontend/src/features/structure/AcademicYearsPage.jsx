import { useState } from 'react';
import { CalendarRange } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { academicYearsResource } from '@/lib/resources';
// schoolId is implied by the active établissement.
import { academicYearSchema as schema } from './structure.schemas';
import PeriodsDialog from './PeriodsDialog';

const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

// Compute the current année's label (start 01/09) to also tag "next" in the list.
function currentLabel() {
  const now = new Date();
  const startThisYear = Date.UTC(now.getUTCFullYear(), 8, 1); // month 8 = September
  const y = now.getTime() >= startThisYear ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return `${y}/${y + 1}`;
}
const nextLabel = () => {
  const [a] = currentLabel().split('/').map(Number);
  return `${a + 1}/${a + 2}`;
};

const columns = [
  { key: 'label', label: 'Année' },
  { key: 'startDate', label: 'Start', render: (r) => fmt(r.startDate) },
  { key: 'endDate', label: 'End', render: (r) => fmt(r.endDate) },
  {
    key: 'isCurrent',
    label: 'Status',
    render: (r) => {
      if (r.isCurrent) return <Badge variant="success">Current</Badge>;
      if (r.label === nextLabel()) return <Badge variant="secondary">Next</Badge>;
      return <span className="text-muted-foreground">—</span>;
    },
  },
];

const fields = [
  { name: 'label', label: 'Label', type: 'text', required: true, placeholder: '2025/2026' },
  { name: 'startDate', label: 'Start date', type: 'date', required: true },
  { name: 'endDate', label: 'End date', type: 'date', required: true },
  { name: 'isCurrent', label: 'Set as current year', type: 'checkbox' },
];

export default function AcademicYearsPage() {
  const [periodsOpen, setPeriodsOpen] = useState(false);

  // The semester template applies to ALL years, so it's a single page-level
  // action (not per-row). Rendered into the ResourcePage header via `actions`.
  const headerActions = (
    <Button variant="outline" onClick={() => setPeriodsOpen(true)}>
      <CalendarRange className="h-4 w-4" /> Gestion des périodes
    </Button>
  );

  return (
    <>
      <ResourcePage
        title="Academic Years"
        description="Years run 01 Sept → 30 June and are managed automatically — the current and next year appear on their own, and 'Current' rolls over each September. Semesters (périodes) are defined once via 'Gestion des périodes' and apply to every year."
        resource={academicYearsResource}
        schema={schema}
        columns={columns}
        fields={fields}
        actions={headerActions}
        allowCreate={false}
        writePerm="academicYear:write"
        emptyValues={{ label: '', startDate: '', endDate: '', isCurrent: false }}
        toFormValues={(r) => ({
          id: r.id,
          label: r.label,
          startDate: fmt(r.startDate),
          endDate: fmt(r.endDate),
          isCurrent: Boolean(r.isCurrent),
        })}
        toPayload={(v) => ({
          label: v.label,
          startDate: v.startDate,
          endDate: v.endDate,
          isCurrent: Boolean(v.isCurrent),
        })}
      />

      <PeriodsDialog open={periodsOpen} onClose={() => setPeriodsOpen(false)} />
    </>
  );
}
