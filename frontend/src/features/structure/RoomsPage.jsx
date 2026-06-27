import { z } from 'zod';
import ResourcePage from '@/components/resource/ResourcePage';
import { Badge } from '@/components/ui/badge';
import { roomsResource, sitesResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';

const ROOM_TYPES = [
  { value: 'classroom', label: 'Salle de classe' },
  { value: 'lab', label: 'Laboratoire' },
  { value: 'gym', label: 'Gymnase' },
  { value: 'other', label: 'Autre' },
];
const typeLabel = (t) => ROOM_TYPES.find((x) => x.value === t)?.label ?? t;

const schema = z.object({
  name: z.string().min(1, 'Nom requis'),
  code: z.string().optional(),
  capacity: z.coerce.number().int().min(0).optional(),
  type: z.enum(['classroom', 'lab', 'gym', 'other']),
  siteId: z.string().optional(),
  isActive: z.boolean().optional(),
});

const columns = [
  { key: 'name', label: 'Salle' },
  { key: 'code', label: 'Code', render: (r) => r.code || '—' },
  { key: 'type', label: 'Type', render: (r) => <Badge variant="secondary">{typeLabel(r.type)}</Badge> },
  { key: 'capacity', label: 'Capacité', render: (r) => r.capacity ?? '—' },
  { key: 'site', label: 'Site', render: (r) => r.site?.name || '—' },
  {
    key: 'isActive',
    label: 'Active',
    render: (r) => (r.isActive === false ? <Badge variant="muted">inactive</Badge> : <Badge variant="success">active</Badge>),
  },
];

export default function RoomsPage() {
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const { data: sites } = sitesResource.useList(activeSchoolId ? { schoolId: activeSchoolId } : undefined);

  const fields = [
    { name: 'name', label: 'Nom de la salle', type: 'text', required: true, placeholder: 'Salle 12, Labo SVT…' },
    { name: 'code', label: 'Code', type: 'text' },
    { name: 'type', label: 'Type', type: 'select', required: true, options: ROOM_TYPES },
    { name: 'capacity', label: 'Capacité (places)', type: 'number' },
    {
      name: 'siteId',
      label: 'Site',
      type: 'select',
      options: (sites || []).map((s) => ({ value: s.id, label: s.name })),
    },
    { name: 'isActive', label: 'Active', type: 'checkbox' },
  ];

  return (
    <ResourcePage
      title="Salles"
      description="Les salles de l’établissement (gestion des salles). Utilisées par la planification et l’emploi du temps."
      resource={roomsResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.name} ${r.code ?? ''} ${r.site?.name ?? ''}`}
      writePerm="room:write"
      emptyValues={{ name: '', code: '', capacity: 30, type: 'classroom', siteId: '', isActive: true }}
      toFormValues={(r) => ({
        id: r.id, name: r.name, code: r.code ?? '', capacity: r.capacity ?? 0,
        type: r.type, siteId: r.site?.id ?? r.siteId ?? '', isActive: r.isActive !== false,
      })}
      toPayload={(v) => ({
        name: v.name, code: v.code || null, capacity: Number(v.capacity) || 0,
        type: v.type, siteId: v.siteId || null, isActive: Boolean(v.isActive),
      })}
    />
  );
}
