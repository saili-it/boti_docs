import ResourcePage from '@/components/resource/ResourcePage';
import { levelsResource } from '@/lib/resources';
import { levelSchema as schema, LEVEL_CYCLES } from './structure.schemas';

const fields = [
  {
    name: 'cycle',
    label: 'Cycle',
    type: 'select',
    required: true,
    options: LEVEL_CYCLES.map((c) => ({ value: c, label: c })),
  },
  { name: 'labelFr', label: 'Label (FR)', type: 'text', required: true, placeholder: 'CP' },
  { name: 'labelAr', label: 'Label (AR)', type: 'text' },
  { name: 'order', label: 'Order', type: 'number', required: true },
];

const columns = [
  { key: 'order', label: '#' },
  { key: 'labelFr', label: 'Label (FR)' },
  { key: 'cycle', label: 'Cycle' },
  { key: 'classes', label: 'Classes', render: (r) => r._count?.classes ?? 0 },
];

export default function LevelsPage() {
  return (
    <ResourcePage
      title="Levels"
      description="Grades / cycles used by classes."
      resource={levelsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      writePerm="level:write"
      emptyValues={{ cycle: '', labelFr: '', labelAr: '', order: 0 }}
      toFormValues={(r) => ({
        id: r.id,
        cycle: r.cycle,
        labelFr: r.labelFr,
        labelAr: r.labelAr ?? '',
        order: r.order,
      })}
      toPayload={(v) => ({
        cycle: v.cycle,
        labelFr: v.labelFr,
        labelAr: v.labelAr || null,
        order: v.order,
      })}
    />
  );
}
