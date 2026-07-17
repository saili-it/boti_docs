import { useState } from 'react';
import { Users, Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArchiveDialog, DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import { employeesResource } from '@/lib/resources';
import { formatDate as fmt } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { employeeSchema as schema, EMPLOYEE_TYPES as TYPES } from './people.schemas';
import { useArchiveEmployee, useRestoreEmployee, useDeleteEmployee } from './people.api';
import EmployeeAccountsDialog from './EmployeeAccountsDialog';

const baseColumns = [
  { key: 'name', label: 'Nom', render: (r) => `${r.lastName} ${r.firstName}` },
  { key: 'jobTitle', label: 'Poste', render: (r) => r.jobTitle || '—' },
  { key: 'type', label: 'Type', render: (r) => <Badge variant="secondary">{r.type}</Badge> },
  { key: 'email', label: 'Email', render: (r) => r.email || '—' },
];

const fields = [
  { name: 'firstName', label: 'Prénom', type: 'text', required: true },
  { name: 'lastName', label: 'Nom', type: 'text', required: true },
  { name: 'jobTitle', label: 'Poste', type: 'text', placeholder: 'Professeur de maths' },
  { name: 'type', label: 'Type', type: 'select', required: true, options: TYPES.map((t) => ({ value: t, label: t })) },
  { name: 'email', label: 'Email', type: 'text' },
  { name: 'phone', label: 'Téléphone', type: 'text' },
  { name: 'hireDate', label: 'Date d’embauche', type: 'date' },
  { name: 'isActive', label: 'Actif', type: 'checkbox' },
];

const TABS = [
  { value: 'active', label: 'Actifs' },
  { value: 'archived', label: 'Archivés' },
];

export default function EmployeesPage() {
  const can = useAuthStore((s) => s.can);
  const canLinkUsers = can('user:write');
  const canDelete = can('employee:delete');

  const [tab, setTab] = useState('active');
  const [accountsFor, setAccountsFor] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const archive = useArchiveEmployee();
  const restore = useRestoreEmployee();
  const del = useDeleteEmployee();

  const columns = [
    ...baseColumns,
    tab === 'active'
      ? {
          key: 'accounts',
          label: 'Comptes',
          render: (r) => {
            const n = r._count?.users ?? r.users?.length ?? 0;
            return n > 0 ? <Badge variant="success">{n}</Badge> : <span className="text-muted-foreground">—</span>;
          },
        }
      : {
          key: 'archiveReason',
          label: 'Motif',
          render: (r) => <span className="text-sm text-muted-foreground">{r.archiveReason || '—'}</span>,
        },
  ];

  const rowActions = (row) => (
    <>
      {canLinkUsers && tab === 'active' && (
        <Button variant="ghost" size="icon" title="Comptes liés" onClick={() => setAccountsFor(row)}>
          <Users className="h-4 w-4" />
        </Button>
      )}
      {tab === 'active' ? (
        <Button variant="ghost" size="icon" title="Archiver" onClick={() => setArchiving(row)}>
          <Archive className="h-4 w-4" />
        </Button>
      ) : (
        <Button
          variant="ghost" size="icon" title="Restaurer"
          onClick={() => restore.mutate(row.id)}
        >
          <ArchiveRestore className="h-4 w-4" />
        </Button>
      )}
      {canDelete && (
        <Button variant="ghost" size="icon" title="Supprimer définitivement" onClick={() => setDeleting(row)}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      )}
    </>
  );

  return (
    <>
      <div className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <Button key={t.value} variant={tab === t.value ? 'default' : 'outline'} size="sm" onClick={() => setTab(t.value)}>
            {t.label}
          </Button>
        ))}
      </div>

      <ResourcePage
        title="Employés"
        description="Personnel de l’établissement. L’archivage est réversible (avec motif) ; la suppression est définitive."
        resource={employeesResource}
        schema={schema}
        columns={columns}
        fields={fields}
        listParams={{ status: tab }}
        rowActions={rowActions}
        hideDelete
        allowCreate={tab === 'active'}
        searchable={(r) => `${r.firstName} ${r.lastName} ${r.email ?? ''} ${r.jobTitle ?? ''}`}
        writePerm="employee:write"
        emptyValues={{ firstName: '', lastName: '', email: '', phone: '', jobTitle: '', type: 'staff', hireDate: '', isActive: true }}
        toFormValues={(r) => ({
          id: r.id, firstName: r.firstName, lastName: r.lastName, email: r.email ?? '',
          phone: r.phone ?? '', jobTitle: r.jobTitle ?? '', type: r.type, hireDate: fmt(r.hireDate),
          isActive: Boolean(r.isActive),
        })}
        toPayload={(v) => ({
          firstName: v.firstName, lastName: v.lastName, email: v.email || null, phone: v.phone || null,
          jobTitle: v.jobTitle || null, type: v.type, hireDate: v.hireDate || null, isActive: Boolean(v.isActive),
        })}
      />

      <EmployeeAccountsDialog employee={accountsFor} open={Boolean(accountsFor)} onClose={() => setAccountsFor(null)} />

      {archiving && (
        <ArchiveDialog
          title={`Archiver ${archiving.lastName} ${archiving.firstName}`}
          busy={archive.isPending}
          onArchive={(reason) => archive.mutateAsync({ id: archiving.id, reason })}
          onClose={() => setArchiving(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          title={`Supprimer ${deleting.lastName} ${deleting.firstName}`}
          description="Suppression DÉFINITIVE de l’employé. Irréversible."
          busy={del.isPending}
          onDelete={(reason) => del.mutateAsync({ id: deleting.id, reason })}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
