import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { discountsResource, reasonsResource } from './finance.api';

const schema = z.object({
  name: z.string().min(1, 'Nom requis'),
  type: z.enum(['percent', 'fixed']),
  value: z.number({ invalid_type_error: 'Valeur requise' }).min(0),
  reasonId: z.string().optional(),
  isActive: z.boolean().optional(),
});

const columns = [
  { key: 'name', label: 'Remise' },
  {
    key: 'value',
    label: 'Valeur',
    render: (r) => (r.type === 'percent' ? `${r.value} %` : `${r.value} DH`),
  },
  { key: 'reason', label: 'Motif', render: (r) => r.reason?.name || '—' },
  {
    key: 'isActive',
    label: 'Actif',
    render: (r) => (r.isActive === false ? <Badge variant="muted">inactif</Badge> : <Badge variant="success">actif</Badge>),
  },
];

/** Tab 3 — Remises (discounts). */
export default function DiscountsTab() {
  const { data: reasons } = reasonsResource.useList();

  const fields = [
    { name: 'name', label: 'Nom de la remise', type: 'text', required: true, placeholder: 'Remise fratrie…' },
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      required: true,
      options: [
        { value: 'percent', label: 'Pourcentage (%)' },
        { value: 'fixed', label: 'Montant fixe (DH)' },
      ],
    },
    { name: 'value', label: 'Valeur', type: 'number', required: true },
    {
      name: 'reasonId',
      label: 'Motif',
      type: 'select',
      options: (reasons || []).map((r) => ({ value: r.id, label: r.name })),
    },
    { name: 'isActive', label: 'Actif', type: 'checkbox' },
  ];

  return (
    <ResourcePage
      title="Remises"
      description="Les remises applicables (pourcentage ou montant fixe), avec leur motif."
      resource={discountsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.reason?.name ?? ''}`}
      writePerm="finance:write"
      emptyValues={{ name: '', type: 'percent', value: 0, reasonId: '', isActive: true }}
      toFormValues={(r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        value: r.value,
        reasonId: r.reason?.id ?? r.reasonId ?? '',
        isActive: r.isActive !== false,
      })}
      toPayload={(v) => ({
        name: v.name,
        type: v.type,
        value: Number(v.value) || 0,
        reasonId: v.reasonId || null,
        isActive: Boolean(v.isActive),
      })}
    />
  );
}
