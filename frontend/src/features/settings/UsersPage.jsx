import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { employeesResource, usersResource } from '@/lib/resources';
import { userSchema as schema } from './settings.schemas';
import UserMembershipsDialog from './UserMembershipsDialog';

const columns = [
  { key: 'name', label: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },
  { key: 'email', label: 'Email' },
  {
    key: 'employee',
    label: 'Employee',
    render: (r) => (r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : '—'),
  },
  {
    key: 'isActive',
    label: 'Status',
    render: (r) =>
      r.isActive ? <Badge variant="success">active</Badge> : <Badge variant="muted">inactive</Badge>,
  },
];

export default function UsersPage() {
  const { data: employees } = employeesResource.useList();
  const [accessFor, setAccessFor] = useState(null);

  const rowActions = (row) => (
    <Button
      variant="ghost"
      size="icon"
      title="Établissement access"
      onClick={() => setAccessFor(row)}
    >
      <KeyRound className="h-4 w-4" />
    </Button>
  );

  const fields = [
    {
      name: 'employeeId',
      label: 'Employee (optional)',
      type: 'select',
      options: (employees || []).map((e) => ({
        value: e.id,
        label: `${e.firstName} ${e.lastName}${e.jobTitle ? ` — ${e.jobTitle}` : ''}`,
      })),
    },
    { name: 'firstName', label: 'First name', type: 'text', required: true },
    { name: 'lastName', label: 'Last name', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'text', required: true },
    { name: 'password', label: 'Password (leave blank to keep)', type: 'text' },
    { name: 'phone', label: 'Phone', type: 'text' },
    { name: 'isActive', label: 'Active', type: 'checkbox' },
  ];

  return (
    <>
    <ResourcePage
      title="Users"
      description="Login accounts (utilisateurs). After creating a user, assign their role per établissement. The key icon manages that access anytime."
      resource={usersResource}
      schema={schema}
      columns={columns}
      fields={fields}
      rowActions={rowActions}
      searchable={(r) => `${r.firstName} ${r.lastName} ${r.email}`}
      writePerm="user:write"
      onCreated={(user) => setAccessFor(user)}
      emptyValues={{
        employeeId: '',
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        phone: '',
        isActive: true,
      }}
      toFormValues={(r) => ({
        id: r.id,
        employeeId: r.employee?.id ?? r.employeeId ?? '',
        firstName: r.firstName,
        lastName: r.lastName,
        email: r.email,
        password: '',
        phone: r.phone ?? '',
        isActive: Boolean(r.isActive),
      })}
      toPayload={(v) => {
        const payload = {
          employeeId: v.employeeId || null, // null = standalone / detach
          firstName: v.firstName,
          lastName: v.lastName,
          email: v.email,
          phone: v.phone || null,
          isActive: Boolean(v.isActive),
        };
        if (v.password) payload.password = v.password; // omit when blank (edit)
        return payload;
      }}
    />

    <UserMembershipsDialog
      user={accessFor}
      open={Boolean(accessFor)}
      onClose={() => setAccessFor(null)}
    />
    </>
  );
}
