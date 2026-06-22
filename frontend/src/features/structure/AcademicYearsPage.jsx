import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { academicYearsResource } from '@/lib/resources';
// schoolId is implied by the active établissement.
import { academicYearSchema as schema } from './structure.schemas';

const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

const columns = [
  { key: 'label', label: 'Label' },
  { key: 'startDate', label: 'Start', render: (r) => fmt(r.startDate) },
  { key: 'endDate', label: 'End', render: (r) => fmt(r.endDate) },
  {
    key: 'isCurrent',
    label: 'Current',
    render: (r) =>
      r.isCurrent ? <Badge variant="success">Current</Badge> : <span className="text-muted-foreground">—</span>,
  },
];

const fields = [
  { name: 'label', label: 'Label', type: 'text', required: true, placeholder: '2025/2026' },
  { name: 'startDate', label: 'Start date', type: 'date', required: true },
  { name: 'endDate', label: 'End date', type: 'date', required: true },
  { name: 'isCurrent', label: 'Set as current year', type: 'checkbox' },
];

export default function AcademicYearsPage() {
  return (
    <ResourcePage
      title="Academic Years"
      description="School years for the current établissement. Only one can be current."
      resource={academicYearsResource}
      schema={schema}
      columns={columns}
      fields={fields}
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
  );
}
