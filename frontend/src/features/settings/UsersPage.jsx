import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { employeesResource, usersResource } from '@/lib/resources';
import { userSchema as schema } from './settings.schemas';
import UserMembershipsDialog from './UserMembershipsDialog';

const columns = [
  { key: 'email', label: 'Email' },
  {
    key: 'employee',
    label: 'Employé lié',
    render: (r) =>
      r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : <span className="text-muted-foreground">— (accès autonome)</span>,
  },
  {
    key: 'isActive',
    label: 'Statut',
    render: (r) =>
      r.isActive ? <Badge variant="success">actif</Badge> : <Badge variant="muted">inactif</Badge>,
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
      label: 'Employé (optionnel)',
      type: 'select',
      options: (employees || []).map((e) => ({
        value: e.id,
        label: `${e.firstName} ${e.lastName}${e.jobTitle ? ` — ${e.jobTitle}` : ''}`,
      })),
    },
    { name: 'email', label: 'Email', type: 'text', required: true },
    { name: 'password', label: 'Mot de passe (laisser vide pour garder)', type: 'text' },
    { name: 'isActive', label: 'Actif', type: 'checkbox' },
  ];

  return (
    <>
    <ResourcePage
      title="Users"
      description="Accès au système (utilisateurs). Un utilisateur = identifiants de connexion, lié à un employé. Après création, attribuez son rôle par établissement via l'icône clé."
      resource={usersResource}
      schema={schema}
      columns={columns}
      fields={fields}
      rowActions={rowActions}
      searchable={(r) => `${r.email} ${r.employee?.firstName ?? ''} ${r.employee?.lastName ?? ''}`}
      writePerm="user:write"
      onCreated={(user) => setAccessFor(user)}
      emptyValues={{
        employeeId: '',
        email: '',
        password: '',
        isActive: true,
      }}
      toFormValues={(r) => ({
        id: r.id,
        employeeId: r.employee?.id ?? r.employeeId ?? '',
        email: r.email,
        password: '',
        isActive: Boolean(r.isActive),
      })}
      toPayload={(v) => {
        const payload = {
          employeeId: v.employeeId || null, // null = standalone / detach
          email: v.email,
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
