import ResourcePage from '@/components/resource/ResourcePage';
import { groupsResource } from '@/lib/resources';
import { groupSchema as schema } from './structure.schemas';

const fields = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'code', label: 'Code', type: 'text', placeholder: 'e.g. GSA' },
  { name: 'address', label: 'Address', type: 'text' },
  { name: 'phone', label: 'Phone', type: 'text' },
  { name: 'email', label: 'Email', type: 'text' },
];

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'code', label: 'Code' },
  { key: 'phone', label: 'Phone' },
  { key: 'schools', label: 'Schools', render: (r) => r._count?.schools ?? 0 },
];

export default function GroupsPage() {
  return (
    <ResourcePage
      title="Groups"
      description="Groupes scolaires — the top level of the org."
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
