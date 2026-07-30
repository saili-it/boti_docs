import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { tierLabel, DISCOUNT_RECURRENCES, isLineDiscountable } from '@/lib/remise';
import { discountsResource, reasonsResource, servicesResource } from './finance.api';

const schema = z
  .object({
    name: z.string().min(1, 'Nom requis'),
    type: z.enum(['percent', 'fixed']),
    value: z.number({ invalid_type_error: 'Valeur requise' }).min(0),
    tier: z.enum(['standard', 'admin']),
    defaultRecurrence: z.enum(['facture', 'monthly', 'both']),
    defaultServiceId: z.string().optional(),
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
  {
    key: 'defaultRecurrence',
    label: 'Application',
    render: (r) =>
      (r.defaultRecurrence ?? 'facture') === 'facture' ? (
        <Badge variant="secondary">Facture</Badge>
      ) : (
        <Badge variant="success">
          {r.defaultRecurrence === 'both' ? 'Facture + chaque mois' : 'Chaque mois'}
        </Badge>
      ),
  },
  {
    key: 'defaultService',
    label: 'Service concerné',
    render: (r) =>
      r.defaultService?.name ? (
        <Badge variant="secondary">{r.defaultService.name}</Badge>
      ) : (
        <span className="text-muted-foreground">Toute la facture</span>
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
  const { data: services } = servicesResource.useList();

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
      // When it applies. A fratrie is inherently monthly: saying so once here
      // spares the clerk re-deciding it on every dossier. Overridable per
      // dossier when the remise is granted.
      name: 'defaultRecurrence',
      label: 'Application',
      type: 'select',
      required: true,
      options: DISCOUNT_RECURRENCES,
      hint: "Une remise « chaque mois » revient sur chaque échéance de scolarité.",
    },
    {
      // WHAT it reduces. Left empty the remise works on the whole facture (every
      // service its tier is allowed to touch, plus the scolarité) — what every
      // remise did before targeting existed. Pick a service and it reduces that
      // line only, so a "remise transport" cannot eat into the scolarité.
      //
      // Services that could never be reduced are left out rather than offered
      // and then refused by the server: "aucune remise" ones always, and the
      // admin-only ones unless this remise is itself an admin remise.
      name: 'defaultServiceId',
      label: 'Service concerné',
      type: 'select',
      emptyLabel: 'Toute la facture (services + scolarité)',
      options: (values) =>
        (services || [])
          .filter((s) => s.isActive !== false)
          .filter((s) => isLineDiscountable(s.discountPolicy, values?.tier ?? 'standard'))
          // A "chaque mois" remise only ever lands on a month, so a service that
          // is not billed monthly could never be reduced by one.
          .filter((s) => values?.defaultRecurrence !== 'monthly' || s.frequency === 'mensuel')
          .map((s) => ({ value: s.id, label: s.name })),
      hint: 'Vide = toute la facture. Sinon la remise ne réduit que ce service.',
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
      searchable={(r) =>
        `${r.name} ${r.reason?.name ?? ''} ${r.defaultService?.name ?? ''} ${tierLabel(r.tier)}`
      }
      writePerm="finance:write"
      emptyValues={{
        name: '', type: 'percent', value: 0, tier: 'standard',
        defaultRecurrence: 'facture', defaultServiceId: '', reasonId: '', isActive: true,
      }}
      toFormValues={(r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        // Prisma serialises Decimal as a string; the number field needs a number.
        value: Number(r.value),
        tier: r.tier ?? 'standard',
        defaultRecurrence: r.defaultRecurrence ?? 'facture',
        defaultServiceId: r.defaultService?.id ?? r.defaultServiceId ?? '',
        reasonId: r.reason?.id ?? r.reasonId ?? '',
        isActive: r.isActive !== false,
      })}
      toPayload={(v) => ({
        name: v.name,
        type: v.type,
        value: Number(v.value) || 0,
        tier: v.tier || 'standard',
        defaultRecurrence: v.defaultRecurrence || 'facture',
        // '' → null: the empty choice means "toute la facture", not a bad id.
        defaultServiceId: v.defaultServiceId || null,
        reasonId: v.reasonId || null,
        isActive: Boolean(v.isActive),
      })}
    />
  );
}
