import { useState } from 'react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { schoolsResource, groupsResource } from '@/lib/resources';
import { toast } from '@/stores/toast.store';
import { schoolSchema as schema } from './structure.schemas';

// Human labels for the dependent counts shown in the cascade-delete warning.
const DEP_LABELS = {
  sites: 'sites',
  classes: 'classes',
  academicYears: 'années scolaires',
  students: 'élèves',
  employees: 'employés',
  users: 'utilisateurs',
  inscriptions: 'inscriptions',
  preinscriptions: 'préinscriptions',
  bankAccounts: 'comptes bancaires',
};

const columns = [
  { key: 'name', label: 'Titre' },
  { key: 'nAutorisation', label: 'N° autorisation', render: (r) => r.nAutorisation || '----' },
  { key: 'ville', label: 'Ville', render: (r) => r.ville || '—' },
  { key: 'sites', label: 'Sites/Bâtiments', render: (r) => `${r._count?.sites ?? 0} Sites` },
];

export default function SchoolsPage() {
  const { data: groups } = groupsResource.useList();
  const qc = useQueryClient();
  const [warn, setWarn] = useState(null); // { school, counts } when blocked
  const [forcing, setForcing] = useState(false);

  const invalidate = () => qc.invalidateQueries({ queryKey: schoolsResource.queryKey });

  // Custom delete: try a normal delete; if blocked (409 with counts), open the
  // cascade-delete warning instead of failing.
  const handleDelete = async (row) => {
    try {
      await api.del(`/schools/${row.id}`);
      toast.success('Établissement supprimé');
      invalidate();
    } catch (e) {
      if (e.status === 409 && e.details) {
        setWarn({ school: row, counts: e.details });
      } else {
        toast.error(e?.message || 'Échec de la suppression');
      }
    }
  };

  // Confirmed cascade: delete the école AND all its data.
  const forceDelete = async () => {
    if (!warn) return;
    setForcing(true);
    try {
      await api.del(`/schools/${warn.school.id}?force=true`);
      toast.success('Établissement et toutes ses données supprimés');
      setWarn(null);
      invalidate();
    } catch (e) {
      toast.error(e?.message || 'Échec de la suppression');
    } finally {
      setForcing(false);
    }
  };

  const fields = [
    {
      name: 'groupId',
      label: 'Groupe',
      type: 'select',
      required: true,
      options: (groups || []).map((g) => ({ value: g.id, label: g.name })),
    },
    { name: 'name', label: 'Titre', type: 'text', required: true },
    { name: 'nAutorisation', label: 'N° autorisation', type: 'text' },
    { name: 'ville', label: 'Ville', type: 'text' },
    { name: 'address', label: 'Adresse', type: 'text' },
    { name: 'phone', label: 'Téléphone', type: 'text' },
    { name: 'email', label: 'Email', type: 'text' },
  ];

  const blockers = warn
    ? Object.entries(warn.counts)
        .filter(([, n]) => n > 0)
        .map(([k, n]) => `${n} ${DEP_LABELS[k] ?? k}`)
    : [];

  return (
    <>
      <ResourcePage
        title="Établissements du groupe"
        description="Établissements — chacun appartient à un groupe et peut comporter plusieurs sites."
        resource={schoolsResource}
        schema={schema}
        columns={columns}
        fields={fields}
        searchable={(r) => `${r.name} ${r.ville ?? ''} ${r.group?.name ?? ''}`}
        writePerm="school:write"
        onDelete={handleDelete}
        emptyValues={{ groupId: '', name: '', nAutorisation: '', ville: '', address: '', phone: '', email: '' }}
        toFormValues={(r) => ({
          id: r.id,
          groupId: r.group?.id ?? r.groupId ?? '',
          name: r.name,
          nAutorisation: r.nAutorisation ?? '',
          ville: r.ville ?? '',
          address: r.address ?? '',
          phone: r.phone ?? '',
          email: r.email ?? '',
        })}
        toPayload={(v) => ({
          groupId: v.groupId,
          name: v.name,
          nAutorisation: v.nAutorisation || null,
          ville: v.ville || null,
          address: v.address || null,
          phone: v.phone || null,
          email: v.email || null,
        })}
      />

      <Dialog open={Boolean(warn)} onClose={() => !forcing && setWarn(null)}>
        <DialogHeader
          title={`Supprimer « ${warn?.school?.name} » et toutes ses données ?`}
          description="Cet établissement n'est pas vide. Le supprimer effacera définitivement tout ce qui est listé ci-dessous. Cette action est irréversible."
        />
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <p className="mb-2 font-medium text-destructive">Les éléments suivants seront supprimés :</p>
          <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setWarn(null)} disabled={forcing}>
            Annuler
          </Button>
          <Button
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={forceDelete}
            disabled={forcing}
          >
            {forcing ? 'Suppression…' : 'Tout supprimer'}
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
