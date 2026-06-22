import ResourcePage from '@/components/resource/ResourcePage';
import { schoolsResource, groupsResource } from '@/lib/resources';
import { schoolSchema as schema } from './structure.schemas';

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'group', label: 'Group', render: (r) => r.group?.name ?? '—' },
  { key: 'sites', label: 'Sites', render: (r) => r._count?.sites ?? 0 },
  { key: 'classes', label: 'Classes', render: (r) => r._count?.classes ?? 0 },
];

export default function SchoolsPage() {
  const { data: groups } = groupsResource.useList();

  const fields = [
    {
      name: 'groupId',
      label: 'Group',
      type: 'select',
      required: true,
      options: (groups || []).map((g) => ({ value: g.id, label: g.name })),
    },
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'address', label: 'Address', type: 'text' },
    { name: 'phone', label: 'Phone', type: 'text' },
    { name: 'email', label: 'Email', type: 'text' },
  ];

  return (
    <ResourcePage
      title="Schools"
      description="Établissements — each belongs to a group and can have several sites."
      resource={schoolsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.group?.name ?? ''}`}
      writePerm="school:write"
      emptyValues={{ groupId: '', name: '', address: '', phone: '', email: '' }}
      toFormValues={(r) => ({
        id: r.id,
        groupId: r.group?.id ?? r.groupId ?? '',
        name: r.name,
        address: r.address ?? '',
        phone: r.phone ?? '',
        email: r.email ?? '',
      })}
      toPayload={(v) => ({
        groupId: v.groupId,
        name: v.name,
        address: v.address || null,
        phone: v.phone || null,
        email: v.email || null,
      })}
    />
  );
}
