import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { reasonsResource } from './finance.api';

const schema = z.object({ name: z.string().min(1, 'Nom requis'), isActive: z.boolean().optional() });

const columns = [
  { key: 'name', label: 'Motif' },
  {
    key: 'isActive',
    label: 'Actif',
    render: (r) => (r.isActive === false ? <Badge variant="muted">inactif</Badge> : <Badge variant="success">actif</Badge>),
  },
];

const fields = [
  { name: 'name', label: 'Motif', type: 'text', required: true, placeholder: 'Fratrie, Bourse, Personnel…' },
  { name: 'isActive', label: 'Actif', type: 'checkbox' },
];

/** Tab 4 — Motif des Remises (discount reasons lookup). */
export default function ReasonsTab() {
  return (
    <ResourcePage
      title="Motif des Remises"
      description="Les raisons pour lesquelles une remise peut être accordée."
      resource={reasonsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => r.name}
      writePerm="finance:write"
      emptyValues={{ name: '', isActive: true }}
      toFormValues={(r) => ({ id: r.id, name: r.name, isActive: r.isActive !== false })}
      toPayload={(v) => ({ name: v.name, isActive: Boolean(v.isActive) })}
    />
  );
}
