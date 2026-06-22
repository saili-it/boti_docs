import ResourcePage from '@/components/resource/ResourcePage';
import { sitesResource } from '@/lib/resources';
// schoolId is implied by the active établissement — not part of the form.
import { siteSchema as schema } from './structure.schemas';

const fields = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'address', label: 'Address', type: 'text' },
];

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'address', label: 'Address', render: (r) => r.address ?? '—' },
  { key: 'classes', label: 'Classes', render: (r) => r._count?.classes ?? 0 },
];

export default function SitesPage() {
  return (
    <ResourcePage
      title="Sites"
      description="Physical sites of the current établissement."
      resource={sitesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      writePerm="site:write"
      emptyValues={{ name: '', address: '' }}
      toFormValues={(r) => ({ id: r.id, name: r.name, address: r.address ?? '' })}
      toPayload={(v) => ({ name: v.name, address: v.address || null })}
    />
  );
}
