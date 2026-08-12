import { useState } from 'react';
import { KeyRound, Link2Off, Mail } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Button } from '@/components/ui/button';
import { employeesResource, usersResource } from '@/lib/resources';
import { userSchema as schema } from './users.schemas';
import UserMembershipsDialog from './UserMembershipsDialog';

/**
 * Les comptes de connexion.
 *
 * UN UTILISATEUR N'EST PAS UN EMPLOYÉ : c'est un identifiant, généralement
 * rattaché à une fiche du personnel, parfois autonome (un compte de service, un
 * parent). D'où la colonne « Employé lié » qui dit franchement « accès
 * autonome » plutôt que de laisser un tiret qu'on prendrait pour un oubli.
 *
 * CRÉER LE COMPTE NE SUFFIT PAS. Tant qu'aucun rôle ne lui est attribué dans un
 * établissement, l'utilisateur se connecte sur un produit vide — c'est le
 * scénario de support numéro un. Le dialogue des accès s'ouvre donc tout seul
 * après la création, et l'icône clé le rouvre ensuite.
 */

const columns = [
  {
    key: 'email',
    label: 'Email',
    render: (r) => (
      <span className="flex min-w-0 items-center gap-2">
        <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium">{r.email}</span>
      </span>
    ),
  },
  {
    key: 'employee',
    label: 'Employé lié',
    render: (r) =>
      r.employee ? (
        `${r.employee.firstName} ${r.employee.lastName}`
      ) : (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Link2Off className="h-3.5 w-3.5" /> Accès autonome
        </span>
      ),
  },
  {
    key: 'isActive',
    label: 'Statut',
    // Aplat plein : un compte désactivé ne se connecte plus du tout, et cette
    // colonne est la seule qui le dise. Une teinte pâle se lit mal en diagonale.
    render: (r) =>
      r.isActive ? (
        <span className="inline-flex rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
          Actif
        </span>
      ) : (
        <span className="inline-flex rounded-full bg-muted-foreground px-2.5 py-0.5 text-xs font-bold text-white">
          Inactif
        </span>
      ),
  },
];

export default function UsersPage() {
  const { data: employees } = employeesResource.useList();
  const [accessFor, setAccessFor] = useState(null);

  const rowActions = (row) => (
    <Button
      variant="ghost"
      size="icon"
      title="Rôles par établissement"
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
      title="Utilisateurs"
      description="Un utilisateur, ce sont des identifiants de connexion — le plus souvent liés à un employé. Créer le compte ne donne aucun accès : attribuez-lui son rôle par établissement avec l’icône clé."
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
          employeeId: v.employeeId || null, // null = compte autonome / détacher
          email: v.email,
          isActive: Boolean(v.isActive),
        };
        if (v.password) payload.password = v.password; // omis si vide (édition)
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
