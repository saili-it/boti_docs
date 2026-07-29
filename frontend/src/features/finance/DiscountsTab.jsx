import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { tierLabel } from '@/lib/remise';
import { discountsResource, reasonsResource } from './finance.api';

const schema = z
  .object({
    name: z.string().min(1, 'Nom requis'),
    type: z.enum(['percent', 'fixed']),
    value: z.number({ invalid_type_error: 'Valeur requise' }).min(0),
    tier: z.enum(['standard', 'admin']),
    reasonId: z.string().optional(),
    isActive: z.boolean().optional(),
  })
  // Mirrors the server rule: a percentage over 100 would wipe the whole facture.
  .refine((v) => v.type !== 'percent' || v.value <= 100, {
    message: 'Un pourcentage ne peut pas dépasser 100 %',
    path: ['value'],
  });

const columns = [
  { key: 'name', label: 'Remise' },
  {
    key: 'value',
    label: 'Valeur',
    render: (r) => (r.type === 'percent' ? `${r.value} %` : `${r.value} DH`),
  },
  {
    key: 'tier',
    label: 'Accordée par',
    render: (r) =>
      r.tier === 'admin' ? (
        <Badge variant="warning">{tierLabel('admin')}</Badge>
      ) : (
        <Badge variant="secondary">Finance</Badge>
      ),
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
      // Who may grant it. An "admin" remise needs finance:discountAdmin at
      // facture time, and is the only kind that reduces admin-only services.
      name: 'tier',
      label: 'Accordée par',
      type: 'select',
      required: true,
      options: [
        { value: 'standard', label: 'Finance (remise normale)' },
        { value: 'admin', label: "Administrateur uniquement (remise admin)" },
      ],
    },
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
      description="Les remises applicables (pourcentage ou montant fixe), avec leur motif et qui peut les accorder."
      resource={discountsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.reason?.name ?? ''} ${tierLabel(r.tier)}`}
      writePerm="finance:write"
      emptyValues={{ name: '', type: 'percent', value: 0, tier: 'standard', reasonId: '', isActive: true }}
      toFormValues={(r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        // Prisma serialises Decimal as a string; the number field needs a number.
        value: Number(r.value),
        tier: r.tier ?? 'standard',
        reasonId: r.reason?.id ?? r.reasonId ?? '',
        isActive: r.isActive !== false,
      })}
      toPayload={(v) => ({
        name: v.name,
        type: v.type,
        value: Number(v.value) || 0,
        tier: v.tier || 'standard',
        reasonId: v.reasonId || null,
        isActive: Boolean(v.isActive),
      })}
    />
  );
}
