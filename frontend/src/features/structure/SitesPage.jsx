import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { sitesResource, schoolsResource } from '@/lib/resources';
// A site is linked to an établissement (chosen here, group-level Paramétrage).
import { siteSchema as schema } from './structure.schemas';

/** Un vide est un vide : un seul signe pour tous, et le même partout. */
const vide = <span className="text-muted-foreground">—</span>;

const columns = [
  { key: 'name', label: 'Titre', render: (r) => <span className="font-semibold">{r.name}</span> },
  { key: 'school', label: 'Établissement', render: (r) => r.school?.name ?? vide },
  {
    key: 'gsm',
    label: 'GSM',
    render: (r) => (r.gsm ? <span className="whitespace-nowrap tabular-nums">{r.gsm}</span> : vide),
  },
  {
    key: 'email',
    label: 'Email',
    render: (r) => (r.email
      ? <span className="block max-w-[16rem] truncate">{r.email}</span>
      : vide),
  },
  {
    key: 'description',
    label: 'Description',
    render: (r) => (r.description
      ? <span className="block max-w-[18rem] truncate text-muted-foreground">{r.description}</span>
      : vide),
  },
  {
    key: 'classes',
    label: 'Classes',
    // « 1 Classes » se lisait sur toute école neuve : l'accord se fait sur le
    // compte, pas sur le nom de la colonne.
    render: (r) => {
      const n = r._count?.classes ?? 0;
      return (
        <Badge variant={n > 0 ? 'secondary' : 'muted'} className="tabular-nums">
          {n} classe{n > 1 ? 's' : ''}
        </Badge>
      );
    },
  },
  {
    key: 'isActive',
    label: 'État',
    // L'état actif en aplat plein : c'est ce qu'on balaie du regard pour
    // trouver le site fermé au milieu de douze ouverts.
    render: (r) =>
      r.isActive === false ? (
        <Badge variant="muted">Inactif</Badge>
      ) : (
        <Badge className="bg-green-600 text-white">Actif</Badge>
      ),
  },
];

export default function SitesPage() {
  const { data: schools } = schoolsResource.useList();

  const fields = [
    {
      name: 'schoolId',
      label: 'Établissement',
      type: 'select',
      required: true,
      options: (schools || []).map((s) => ({ value: s.id, label: s.name })),
    },
    { name: 'name', label: 'Titre', type: 'text', required: true },
    { name: 'gsm', label: 'GSM', type: 'text' },
    { name: 'email', label: 'Email', type: 'text' },
    { name: 'description', label: 'Description', type: 'text' },
    { name: 'address', label: 'Adresse', type: 'text' },
    { name: 'isActive', label: 'Actif', type: 'checkbox' },
  ];

  return (
    <ResourcePage
      title="Sites du groupe"
      description="Les bâtiments où l'on enseigne. Chaque site appartient à un établissement, et c'est lui que portent les salles et les classes."
      resource={sitesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.school?.name ?? ''} ${r.description ?? ''}`}
      writePerm="site:write"
      emptyValues={{ schoolId: '', name: '', gsm: '', email: '', description: '', address: '', isActive: true }}
      toFormValues={(r) => ({
        id: r.id,
        schoolId: r.school?.id ?? r.schoolId ?? '',
        name: r.name,
        gsm: r.gsm ?? '',
        email: r.email ?? '',
        description: r.description ?? '',
        address: r.address ?? '',
        isActive: r.isActive !== false,
      })}
      toPayload={(v) => ({
        schoolId: v.schoolId,
        name: v.name,
        gsm: v.gsm || null,
        email: v.email || null,
        description: v.description || null,
        address: v.address || null,
        isActive: Boolean(v.isActive),
      })}
    />
  );
}
