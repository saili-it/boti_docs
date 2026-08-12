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
  { key: 'name', label: 'Document', render: (r) => <span className="font-semibold">{r.name}</span> },
  {
    key: 'category',
    label: 'Catégorie',
    render: (r) => <Badge variant={r.category === 'sortie' ? 'warning' : 'secondary'}>{catLabel(r.category)}</Badge>,
  },
  {
    key: 'required',
    label: 'Obligatoire',
    // « Obligatoire » en aplat plein, « Optionnel » en gris : c'est la colonne
    // qui décide si un dossier peut être validé sans la pièce, et les deux
    // puces de même intensité obligeaient à lire chaque ligne.
    render: (r) => (r.required
      ? <Badge className="bg-slate-800 text-white">Obligatoire</Badge>
      : <Badge variant="muted">Optionnel</Badge>),
  },
  {
    key: 'order',
    label: 'Ordre',
    render: (r) => <span className="tabular-nums text-muted-foreground">{r.order ?? 0}</span>,
  },
  {
    key: 'isActive',
    label: 'Actif',
    render: (r) => (r.isActive === false
      ? <Badge variant="muted">Inactif</Badge>
      : <Badge className="bg-green-600 text-white">Actif</Badge>),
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
      description="Les pièces réclamées à l’inscription et les documents remis au départ. L’ordre fixe celui de la liste à cocher ; « obligatoire » empêche de valider un dossier sans la pièce."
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
