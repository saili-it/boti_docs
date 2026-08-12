import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { groupsResource } from '@/lib/resources';
import { groupSchema as schema } from './structure.schemas';

const fields = [
  { name: 'name', label: 'Nom', type: 'text', required: true },
  { name: 'code', label: 'Code', type: 'text', placeholder: 'ex. GSA' },
  { name: 'address', label: 'Adresse', type: 'text' },
  { name: 'phone', label: 'Téléphone', type: 'text' },
  { name: 'email', label: 'Email', type: 'text' },
];

/**
 * Un champ vide s'écrit « — », jamais une cellule blanche : une colonne
 * lacunaire ressemblait à un affichage cassé, et l'on rouvrait la fiche pour
 * vérifier qu'on avait bien laissé le téléphone vide.
 */
const columns = [
  { key: 'name', label: 'Nom', render: (r) => <span className="font-semibold">{r.name}</span> },
  {
    key: 'code',
    label: 'Code',
    render: (r) => (r.code
      ? <span className="font-mono text-xs font-semibold">{r.code}</span>
      : <span className="text-muted-foreground">—</span>),
  },
  {
    key: 'phone',
    label: 'Téléphone',
    render: (r) => (r.phone
      ? <span className="whitespace-nowrap tabular-nums">{r.phone}</span>
      : <span className="text-muted-foreground">—</span>),
  },
  {
    key: 'schools',
    label: 'Établissements',
    // Le compte porté par une puce plutôt qu'un nombre nu : c'est la colonne
    // qui dit si un groupe est une coquille vide ou tout un réseau.
    render: (r) => {
      const n = r._count?.schools ?? 0;
      return (
        <Badge variant={n > 0 ? 'secondary' : 'muted'} className="tabular-nums">
          {n} établissement{n > 1 ? 's' : ''}
        </Badge>
      );
    },
  },
];

export default function GroupsPage() {
  return (
    <ResourcePage
      title="Groupes"
      description="Le niveau supérieur de l'organisation : un groupe rassemble des établissements, qui rassemblent eux-mêmes des sites."
      resource={groupsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.code ?? ''}`}
      writePerm="group:write"
      emptyValues={{ name: '', code: '', address: '', phone: '', email: '' }}
      toFormValues={(r) => ({
        id: r.id,
        name: r.name,
        code: r.code ?? '',
        address: r.address ?? '',
        phone: r.phone ?? '',
        email: r.email ?? '',
      })}
      toPayload={(v) => ({
        name: v.name,
        code: v.code || null,
        address: v.address || null,
        phone: v.phone || null,
        email: v.email || null,
      })}
    />
  );
}
