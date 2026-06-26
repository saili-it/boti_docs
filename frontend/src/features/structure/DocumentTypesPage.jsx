import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { documentTypesResource } from '@/lib/resources';

const schema = z.object({
  name: z.string().min(1, 'Nom requis'),
  required: z.boolean().optional(),
  order: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const columns = [
  { key: 'name', label: 'Document' },
  {
    key: 'required',
    label: 'Obligatoire',
    render: (r) => (r.required ? <Badge variant="secondary">Obligatoire</Badge> : <Badge variant="muted">Optionnel</Badge>),
  },
  { key: 'order', label: 'Ordre', render: (r) => r.order ?? 0 },
  {
    key: 'isActive',
    label: 'Actif',
    render: (r) => (r.isActive === false ? <Badge variant="muted">inactif</Badge> : <Badge variant="success">actif</Badge>),
  },
];

const fields = [
  { name: 'name', label: 'Nom du document', type: 'text', required: true, placeholder: 'Acte de naissance, Photo…' },
  { name: 'required', label: 'Obligatoire', type: 'checkbox' },
  { name: 'order', label: 'Ordre d’affichage', type: 'number' },
  { name: 'isActive', label: 'Actif', type: 'checkbox' },
];

/** Paramètres d'inscription — the document types collected on a dossier. */
export default function DocumentTypesPage() {
  return (
    <ResourcePage
      title="Documents requis"
      description="Les pièces à fournir pour une inscription (acte de naissance, photo, etc.). Configurées par établissement."
      resource={documentTypesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => r.name}
      writePerm="enrollment:write"
      emptyValues={{ name: '', required: true, order: 0, isActive: true }}
      toFormValues={(r) => ({ id: r.id, name: r.name, required: r.required !== false, order: r.order ?? 0, isActive: r.isActive !== false })}
      toPayload={(v) => ({ name: v.name, required: Boolean(v.required), order: Number(v.order) || 0, isActive: Boolean(v.isActive) })}
    />
  );
}
