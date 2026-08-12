import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { schoolsResource, groupsResource } from '@/lib/resources';
import { toast } from '@/stores/toast.store';
import { schoolSchema as schema } from './structure.schemas';

/**
 * Human labels for the dependent counts shown in the cascade-delete warning.
 *
 * Singulier ET pluriel : la liste annonçait « 1 sites », et une phrase mal
 * accordée dans un avertissement de suppression définitive fait douter du
 * reste du décompte — c'est le moment où l'on a le plus besoin d'y croire.
 */
const DEP_LABELS = {
  sites: ['site', 'sites'],
  classes: ['classe', 'classes'],
  academicYears: ['année scolaire', 'années scolaires'],
  students: ['élève', 'élèves'],
  employees: ['employé', 'employés'],
  users: ['utilisateur', 'utilisateurs'],
  inscriptions: ['inscription', 'inscriptions'],
  preinscriptions: ['préinscription', 'préinscriptions'],
  bankAccounts: ['compte bancaire', 'comptes bancaires'],
};

const vide = <span className="text-muted-foreground">—</span>;

const columns = [
  { key: 'name', label: 'Titre', render: (r) => <span className="font-semibold">{r.name}</span> },
  {
    key: 'nAutorisation',
    label: 'N° autorisation',
    // « ---- » ressemblait à une valeur saisie. Le tiret cadratin des autres
    // écrans dit « rien », et le dit partout de la même façon.
    render: (r) => (r.nAutorisation
      ? <span className="whitespace-nowrap font-mono text-xs font-semibold">{r.nAutorisation}</span>
      : vide),
  },
  { key: 'ville', label: 'Ville', render: (r) => r.ville || vide },
  {
    key: 'sites',
    label: 'Sites/Bâtiments',
    render: (r) => {
      const n = r._count?.sites ?? 0;
      return (
        <Badge variant={n > 0 ? 'secondary' : 'muted'} className="tabular-nums">
          {n} site{n > 1 ? 's' : ''}
        </Badge>
      );
    },
  },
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
        // Trié du plus lourd au plus léger : « 412 élèves » doit arriver avant
        // « 2 comptes bancaires », c'est lui qui doit faire hésiter.
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => ({ key: k, n, label: (DEP_LABELS[k] ?? [k, k])[n > 1 ? 1 : 0] }))
    : [];

  return (
    <>
      <ResourcePage
        title="Établissements du groupe"
        description="Chaque établissement appartient à un groupe et porte ses propres années scolaires, ses classes et ses élèves. C'est lui que le sélecteur du bandeau fait basculer."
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
        {/* Le décompte en puces chiffrées plutôt qu'en liste à points : ce qui
            doit arrêter la main, c'est le NOMBRE, et un nombre noyé dans une
            phrase se survole. */}
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-bold text-destructive">
            <AlertTriangle className="h-4 w-4" /> Seront définitivement supprimés
          </p>
          <ul className="flex flex-wrap gap-2">
            {blockers.map((b) => (
              <li
                key={b.key}
                className="flex items-baseline gap-1.5 rounded-full bg-destructive px-3 py-1 text-white"
              >
                <span className="text-sm font-bold tabular-nums">{b.n}</span>
                <span className="text-xs font-medium">{b.label}</span>
              </li>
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
