import { useState } from 'react';
import { Users, Archive, ArchiveRestore, Trash2, FileText, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArchiveDialog, DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import { employeesResource } from '@/lib/resources';
import { cn, formatDate as fmt } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { employeeSchema as schema } from './hr.schemas';
import { usePostes } from './rh.api';
import { useArchiveEmployee, useRestoreEmployee, useDeleteEmployee } from './hr.api';
import EmployeeAccountsDialog from './EmployeeAccountsDialog';
import EmployeePhoto from './EmployeePhoto';

/**
 * Le personnel de l'établissement.
 *
 * LES ARCHIVÉS SONT UN ONGLET, PAS UN AUTRE ÉCRAN. Un employé parti garde ses
 * contrats, ses classes passées et ses bulletins : le supprimer effacerait
 * l'histoire de l'école. On l'archive avec un motif, et il quitte la liste
 * courante sans quitter la base — d'où deux vues d'une même chose.
 *
 * CE QUE CHAQUE LIGNE DOIT DIRE SANS QU'ON OUVRE LA FICHE : a-t-il un contrat,
 * et a-t-il un compte. Ce sont les deux manques qui produisent les appels de
 * septembre — « il n'apparaît pas dans l'emploi du temps », « il ne peut pas se
 * connecter » — et ils se lisent ici en aplat plein.
 */

const baseColumns = [
  {
    key: 'name',
    label: 'Nom',
    // La vignette donne à chaque ligne un point d'accroche : sur quarante
    // employés, l'œil retrouve la ligne qu'il suivait sans relire. Un visage
    // s'y retrouve encore mieux que deux lettres — d'où la photo dès qu'il y
    // en a une, les initiales sinon.
    //
    // `canWrite={false}` DÉLIBÉRÉMENT : on ne dépose pas une photo depuis une
    // liste. Le petit appareil sur chaque ligne serait un clic de travers à
    // portée de main, et la fiche est à un clic.
    render: (r) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 text-muted-foreground">
          <EmployeePhoto employee={r} canWrite={false} size={36} />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold leading-tight">
            {r.lastName} {r.firstName}
          </span>
          {r.email && (
            <span className="block truncate text-xs text-muted-foreground">{r.email}</span>
          )}
        </span>
      </span>
    ),
  },
  { key: 'poste', label: 'Poste', render: (r) => r.posteLabel || r.jobTitle || <span className="text-muted-foreground">—</span> },
  {
    key: 'contrat',
    label: 'Contrat',
    render: (r) => {
      const c = r.currentContract;
      // Sans contrat, ni paie ni emploi du temps : c'est un manque, pas un vide.
      if (!c) {
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
            <AlertTriangle className="h-3 w-3" /> Aucun
          </span>
        );
      }
      // Un vacataire sans disponibilités sera refusé par l'emploi du temps. Le
      // dire ICI évite de le découvrir en cherchant pourquoi il ne se place pas.
      const manque = c.kind === 'vacataire' && (r._count?.availability ?? 0) === 0;
      return (
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge variant={c.kind === 'vacataire' ? 'secondary' : 'muted'}>
            {c.kind === 'vacataire' ? 'Vacataire' : c.kind.toUpperCase()}
          </Badge>
          {c.weeklyHours ? (
            <span className="text-xs font-medium tabular-nums">{c.weeklyHours} h</span>
          ) : null}
          {manque && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
              <AlertTriangle className="h-3 w-3" /> dispos manquantes
            </span>
          )}
        </span>
      );
    },
  },
];

const fields = [
  { name: 'firstName', label: 'Prénom', type: 'text', required: true },
  { name: 'lastName', label: 'Nom', type: 'text', required: true },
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

  const navigate = useNavigate();
  const [tab, setTab] = useState('active');
  const [accountsFor, setAccountsFor] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const { data: postesData } = usePostes();
  const posteOptions = (postesData?.postes ?? []).map((p) => ({ value: p.id, label: p.label }));

  const archive = useArchiveEmployee();
  const restore = useRestoreEmployee();
  const del = useDeleteEmployee();

  const columns = [
    ...baseColumns,
    tab === 'active'
      ? {
          key: 'accounts',
          label: 'Comptes',
          // Aplat plein pour « il en a un », rien pour « il n'en a pas » : sans
          // compte, l'employé n'ouvre jamais le produit, et c'est ce qui explique
          // la moitié des « il ne reçoit pas ses classes ».
          render: (r) => {
            const n = r._count?.users ?? r.users?.length ?? 0;
            return n > 0 ? (
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-600 px-2 text-xs font-bold text-white tabular-nums">
                {n}
              </span>
            ) : (
              <span className="text-muted-foreground">—</span>
            );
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
      <Button variant="ghost" size="icon" title="Ouvrir la fiche" onClick={() => navigate(`/employees/${row.id}`)}>
        <FileText className="h-4 w-4" />
      </Button>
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
      {/* Actifs / Archivés : deux vues d'une même liste, pas deux écrans. Un
          sélecteur segmenté le dit ; deux boutons côte à côte laissaient croire
          à deux actions. */}
      <div className="mb-4 inline-flex gap-1 rounded-2xl border border-border/60 bg-muted/40 p-1">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition',
              tab === t.value
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ResourcePage
        title="Employés"
        description={tab === 'active'
          ? 'Le personnel de l’établissement. Le poste décide de ce que chacun peut faire : seule une nature « Enseignant » reçoit des classes.'
          : 'Les employés archivés avec le motif de leur départ. L’archivage est réversible ; la suppression, elle, est définitive.'}
        resource={employeesResource}
        schema={schema}
        columns={columns}
        fields={[
          ...fields.slice(0, 2),
          {
            name: 'posteId',
            label: 'Poste',
            type: 'select',
            options: [{ value: '', label: '— Aucun —' }, ...posteOptions],
          },
          ...fields.slice(2),
        ]}
        listParams={{ status: tab }}
        /**
         * Après la création, on OUVRE LA FICHE.
         *
         * La photo et les pièces ne peuvent pas être déposées dans le dialogue :
         * un fichier a besoin d'un identifiant, et il n'existe qu'une fois la
         * fiche enregistrée. Renvoyer à la liste obligerait à retrouver la
         * personne qu'on vient de saisir, puis à rouvrir sa fiche — deux gestes
         * pour reprendre exactement là où l'on était.
         */
        onCreated={(cree) => {
          const id = cree?.id ?? cree?.employee?.id;
          if (id) navigate(`/employees/${id}`);
        }}
        rowActions={rowActions}
        hideDelete
        allowCreate={tab === 'active'}
        searchable={(r) => `${r.firstName} ${r.lastName} ${r.email ?? ''} ${r.posteLabel ?? r.jobTitle ?? ''}`}
        writePerm="employee:write"
        emptyValues={{ firstName: '', lastName: '', email: '', phone: '', posteId: '', hireDate: '', isActive: true }}
        toFormValues={(r) => ({
          id: r.id, firstName: r.firstName, lastName: r.lastName, email: r.email ?? '',
          phone: r.phone ?? '', posteId: r.posteId ?? '', hireDate: fmt(r.hireDate),
          isActive: Boolean(r.isActive),
        })}
        toPayload={(v) => ({
          firstName: v.firstName, lastName: v.lastName, email: v.email || null, phone: v.phone || null,
          // `type` n'est plus saisi : le serveur le déduit de la famille du poste.
          posteId: v.posteId || null, hireDate: v.hireDate || null, isActive: Boolean(v.isActive),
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
