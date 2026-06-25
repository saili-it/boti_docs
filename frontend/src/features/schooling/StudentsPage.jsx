import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { studentsResource } from '@/lib/resources';
import { studentSchema as schema, GENDERS } from './schooling.schemas';

// schoolId is implied by the active établissement.

const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

const columns = [
  { key: 'name', label: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },
  { key: 'dateOfBirth', label: 'Born', render: (r) => fmt(r.dateOfBirth) },
  { key: 'gender', label: 'Gender', render: (r) => r.gender || '—' },
  { key: 'masarCode', label: 'Massar', render: (r) => r.masarCode || '—' },
  {
    key: 'enrollments',
    label: 'Enrollments',
    render: (r) => {
      const n = r._count?.enrollments ?? 0;
      return n > 0 ? (
        <Badge variant="success">{n}</Badge>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  },
];

const fields = [
  { name: 'firstName', label: 'First name', type: 'text', required: true },
  { name: 'lastName', label: 'Last name', type: 'text', required: true },
  { name: 'dateOfBirth', label: 'Date of birth', type: 'date', required: true },
  {
    name: 'gender',
    label: 'Gender',
    type: 'select',
    options: GENDERS.map((g) => ({ value: g, label: g === 'M' ? 'Male' : 'Female' })),
  },
  { name: 'masarCode', label: 'Massar code', type: 'text', placeholder: 'e.g. R130…' },
];

export default function StudentsPage() {
  return (
    <ResourcePage
      title="Students"
      description="Élèves of the current établissement. Enrollment into a niveau is managed in Inscriptions."
      resource={studentsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.firstName} ${r.lastName} ${r.masarCode ?? ''}`}
      writePerm="student:write"
      emptyValues={{
        firstName: '',
        lastName: '',
        dateOfBirth: '',
        gender: '',
        masarCode: '',
      }}
      toFormValues={(r) => ({
        id: r.id,
        firstName: r.firstName,
        lastName: r.lastName,
        dateOfBirth: fmt(r.dateOfBirth),
        gender: r.gender ?? '',
        masarCode: r.masarCode ?? '',
      })}
      toPayload={(v) => ({
        firstName: v.firstName,
        lastName: v.lastName,
        dateOfBirth: v.dateOfBirth,
        gender: v.gender || null,
        masarCode: v.masarCode || null,
      })}
    />
  );
}
