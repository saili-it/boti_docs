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

const vide = <span className="text-muted-foreground">—</span>;

/**
 * Chaque type de salle porte sa couleur : une grille de quarante lignes se lit
 * alors par blocs — les labos, les gymnases — au lieu de se lire mot à mot.
 */
const TYPE_TONE = {
  classroom: 'bg-sky-100 text-sky-900',
  lab: 'bg-violet-100 text-violet-900',
  gym: 'bg-amber-100 text-amber-900',
  other: 'bg-muted text-muted-foreground',
};

const columns = [
  { key: 'name', label: 'Salle', render: (r) => <span className="font-semibold">{r.name}</span> },
  {
    key: 'code',
    label: 'Code',
    render: (r) => (r.code ? <span className="font-mono text-xs font-semibold">{r.code}</span> : vide),
  },
  {
    key: 'type',
    label: 'Type',
    render: (r) => (
      <Badge className={TYPE_TONE[r.type] ?? TYPE_TONE.other}>{typeLabel(r.type)}</Badge>
    ),
  },
  {
    key: 'capacity',
    label: 'Capacité',
    // Une capacité de 0 n'est pas une capacité inconnue : la salle est déclarée
    // sans place, et l'emploi du temps la refusera. Les deux se disent donc
    // différemment.
    render: (r) => (r.capacity == null
      ? vide
      : <span className="tabular-nums">{r.capacity} place{r.capacity > 1 ? 's' : ''}</span>),
  },
  { key: 'site', label: 'Site', render: (r) => r.site?.name || vide },
  {
    key: 'isActive',
    label: 'Active',
    render: (r) => (r.isActive === false
      ? <Badge variant="muted">Inactive</Badge>
      : <Badge className="bg-green-600 text-white">Active</Badge>),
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
      description="Les salles de l’établissement. L’emploi du temps s’en sert pour placer un cours et refuser deux classes au même endroit à la même heure."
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
