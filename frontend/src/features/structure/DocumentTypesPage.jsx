import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { documentTypesResource } from '@/lib/resources';

const CATEGORIES = [
  { value: 'inscription', label: 'Inscription (pièces à fournir)' },
  { value: 'sortie', label: 'Sortie (départ de l’élève)' },
];
const catLabel = (c) => (c === 'sortie' ? 'Sortie' : 'Inscription');

const schema = z.object({
  name: z.string().min(1, 'Nom requis'),
  category: z.enum(['inscription', 'sortie']),
  required: z.boolean().optional(),
  order: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const columns = [
  { key: 'name', label: 'Document' },
  {
    key: 'category',
    label: 'Catégorie',
    render: (r) => <Badge variant={r.category === 'sortie' ? 'warning' : 'secondary'}>{catLabel(r.category)}</Badge>,
  },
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
  { name: 'name', label: 'Nom du document', type: 'text', required: true, placeholder: 'Acte de naissance, Certificat de radiation…' },
  { name: 'category', label: 'Catégorie', type: 'select', required: true, options: CATEGORIES },
  { name: 'required', label: 'Obligatoire', type: 'checkbox' },
  { name: 'order', label: 'Ordre d’affichage', type: 'number' },
  { name: 'isActive', label: 'Actif', type: 'checkbox' },
];

/** Paramètres — document types (inscription pièces + documents de sortie/départ). */
export default function DocumentTypesPage() {
  return (
    <ResourcePage
      title="Documents requis"
      description="Pièces d’inscription (acte de naissance, photo…) et documents de sortie remis à l’élève au départ. Configurés par établissement."
      resource={documentTypesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.category}`}
      writePerm="enrollment:write"
      emptyValues={{ name: '', category: 'inscription', required: true, order: 0, isActive: true }}
      toFormValues={(r) => ({ id: r.id, name: r.name, category: r.category ?? 'inscription', required: r.required !== false, order: r.order ?? 0, isActive: r.isActive !== false })}
      toPayload={(v) => ({ name: v.name, category: v.category, required: Boolean(v.required), order: Number(v.order) || 0, isActive: Boolean(v.isActive) })}
    />
  );
}
