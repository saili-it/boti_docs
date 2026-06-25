import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { sitesResource, schoolsResource } from '@/lib/resources';
// A site is linked to an établissement (chosen here, group-level Paramétrage).
import { siteSchema as schema } from './structure.schemas';

const columns = [
  { key: 'name', label: 'Titre' },
  { key: 'school', label: 'Établissement', render: (r) => r.school?.name ?? '—' },
  { key: 'gsm', label: 'GSM', render: (r) => r.gsm || '-----' },
  { key: 'email', label: 'Email', render: (r) => r.email || '-----' },
  { key: 'description', label: 'Description', render: (r) => r.description || '—' },
  { key: 'classes', label: 'Classes', render: (r) => `${r._count?.classes ?? 0} Classes` },
  {
    key: 'isActive',
    label: 'État',
    render: (r) =>
      r.isActive === false ? (
        <Badge variant="muted">Inactif</Badge>
      ) : (
        <Badge variant="success">Actif</Badge>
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
    { name: 'address', label: 'Address', type: 'text' },
    { name: 'isActive', label: 'Actif', type: 'checkbox' },
  ];

  return (
    <ResourcePage
      title="Sites du groupe"
      description="Sites across the group's établissements. Each site is linked to one établissement."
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
