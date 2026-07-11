import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { rubriquesResource, EXPENSE_CATEGORIES, CATEGORY_LABEL } from './expenses.api';

const schema = z.object({
  category: z.enum(EXPENSE_CATEGORIES.map((c) => c.code)),
  name: z.string().min(1, 'Nom requis'),
  isActive: z.boolean().optional(),
});

const columns = [
  { key: 'category', label: 'Catégorie', render: (r) => <Badge variant="secondary">{CATEGORY_LABEL[r.category] ?? r.category}</Badge> },
  { key: 'name', label: 'Rubrique' },
  {
    key: 'isActive',
    label: 'Actif',
    render: (r) => (r.isActive === false ? <Badge variant="muted">inactif</Badge> : <Badge variant="success">actif</Badge>),
  },
];

const fields = [
  {
    name: 'category',
    label: 'Catégorie',
    type: 'select',
    required: true,
    options: EXPENSE_CATEGORIES.map((c) => ({ value: c.code, label: c.label })),
  },
  { name: 'name', label: 'Rubrique', type: 'text', required: true, placeholder: 'Loyer, Électricité, Salaires…' },
  { name: 'isActive', label: 'Actif', type: 'checkbox' },
];

/**
 * Rubriques tab — the free-text labels the école adds under each of the 4 fixed
 * catégories. Simple CRUD; the create/edit dialog picks a catégorie + name.
 */
export default function ExpenseRubriquesTab() {
  return (
    <ResourcePage
      title="Rubriques de dépenses"
      description="Les libellés que vous utilisez sous chaque grande catégorie (Loyer, Salaires, Fournitures…)."
      resource={rubriquesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${CATEGORY_LABEL[r.category] ?? ''} ${r.name}`}
      writePerm="finance:write"
      emptyValues={{ category: '', name: '', isActive: true }}
      toFormValues={(r) => ({ id: r.id, category: r.category, name: r.name, isActive: r.isActive !== false })}
      toPayload={(v) => ({ category: v.category, name: v.name, isActive: Boolean(v.isActive) })}
    />
  );
}
