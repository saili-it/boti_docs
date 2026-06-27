import ResourcePage from '@/components/resource/ResourcePage';
import { groupsResource } from '@/lib/resources';
import { groupSchema as schema } from './structure.schemas';

const fields = [
  { name: 'name', label: 'Nom', type: 'text', required: true },
  { name: 'code', label: 'Code', type: 'text', placeholder: 'ex. GSA' },
  { name: 'address', label: 'Adresse', type: 'text' },
  { name: 'phone', label: 'Téléphone', type: 'text' },
  { name: 'email', label: 'Email', type: 'text' },
];

const columns = [
  { key: 'name', label: 'Nom' },
  { key: 'code', label: 'Code' },
  { key: 'phone', label: 'Téléphone' },
  { key: 'schools', label: 'Établissements', render: (r) => r._count?.schools ?? 0 },
];

export default function GroupsPage() {
  return (
    <ResourcePage
      title="Groupes"
      description="Groupes scolaires — le niveau supérieur de l'organisation."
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
