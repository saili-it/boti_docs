import { useState } from 'react';
import { Users } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { employeesResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';
import { employeeSchema as schema, EMPLOYEE_TYPES as TYPES } from './people.schemas';
import EmployeeAccountsDialog from './EmployeeAccountsDialog';

// schoolId is implied by the active établissement.

const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

const columns = [
  { key: 'name', label: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },
  { key: 'jobTitle', label: 'Title', render: (r) => r.jobTitle || '—' },
  { key: 'type', label: 'Type', render: (r) => <Badge variant="secondary">{r.type}</Badge> },
  { key: 'email', label: 'Email', render: (r) => r.email || '—' },
  {
    key: 'accounts',
    label: 'Accounts',
    render: (r) => {
      const n = r._count?.users ?? r.users?.length ?? 0;
      return n > 0 ? (
        <Badge variant="success">{n} account{n > 1 ? 's' : ''}</Badge>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  },
  {
    key: 'isActive',
    label: 'Status',
    render: (r) =>
      r.isActive ? <Badge variant="success">active</Badge> : <Badge variant="muted">inactive</Badge>,
  },
];

const fields = [
  { name: 'firstName', label: 'First name', type: 'text', required: true },
  { name: 'lastName', label: 'Last name', type: 'text', required: true },
  { name: 'jobTitle', label: 'Job title', type: 'text', placeholder: 'Professeur de maths' },
  {
    name: 'type',
    label: 'Type',
    type: 'select',
    required: true,
    options: TYPES.map((t) => ({ value: t, label: t })),
  },
  { name: 'email', label: 'Email', type: 'text' },
  { name: 'phone', label: 'Phone', type: 'text' },
  { name: 'hireDate', label: 'Hire date', type: 'date' },
  { name: 'isActive', label: 'Active', type: 'checkbox' },
];

export default function EmployeesPage() {
  const canLinkUsers = useAuthStore((s) => s.can('user:write'));
  const [accountsFor, setAccountsFor] = useState(null);

  // Only users-managers can link accounts; otherwise no row action.
  const rowActions = canLinkUsers
    ? (row) => (
        <Button
          variant="ghost"
          size="icon"
          title="Linked accounts"
          onClick={() => setAccountsFor(row)}
        >
          <Users className="h-4 w-4" />
        </Button>
      )
    : undefined;

  return (
    <>
    <ResourcePage
      title="Employees"
      description="Staff of the current établissement. Login access is managed separately by linking an account."
      resource={employeesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      rowActions={rowActions}
      searchable={(r) => `${r.firstName} ${r.lastName} ${r.email ?? ''} ${r.jobTitle ?? ''}`}
      writePerm="employee:write"
      emptyValues={{
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        jobTitle: '',
        type: 'staff',
        hireDate: '',
        isActive: true,
      }}
      toFormValues={(r) => ({
        id: r.id,
        firstName: r.firstName,
        lastName: r.lastName,
        email: r.email ?? '',
        phone: r.phone ?? '',
        jobTitle: r.jobTitle ?? '',
        type: r.type,
        hireDate: fmt(r.hireDate),
        isActive: Boolean(r.isActive),
      })}
      toPayload={(v) => ({
        firstName: v.firstName,
        lastName: v.lastName,
        email: v.email || null,
        phone: v.phone || null,
        jobTitle: v.jobTitle || null,
        type: v.type,
        hireDate: v.hireDate || null,
        isActive: Boolean(v.isActive),
      })}
    />

    <EmployeeAccountsDialog
      employee={accountsFor}
      open={Boolean(accountsFor)}
      onClose={() => setAccountsFor(null)}
    />
    </>
  );
}
