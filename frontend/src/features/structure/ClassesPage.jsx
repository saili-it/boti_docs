import ResourcePage from '@/components/resource/ResourcePage';
import {
  classesResource,
  levelsResource,
  academicYearsResource,
  sitesResource,
} from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';
// schoolId is implied by the active établissement. Level/year/site are within it.
import { classSchema as schema } from './structure.schemas';

const columns = [
  { key: 'displayName', label: 'Name' },
  { key: 'section', label: 'Section' },
  { key: 'level', label: 'Level', render: (r) => r.level?.labelFr ?? '—' },
  { key: 'year', label: 'Year', render: (r) => r.academicYear?.label ?? '—' },
  { key: 'site', label: 'Site', render: (r) => r.site?.name ?? '—' },
  { key: 'capacity', label: 'Capacity' },
];

export default function ClassesPage() {
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  // Levels are global; academic years are token-scoped. Sites are group-level
  // now, so filter them to the active établissement (a class belongs to it).
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const { data: sites } = sitesResource.useList(
    activeSchoolId ? { schoolId: activeSchoolId } : undefined
  );

  const fields = [
    {
      name: 'levelId',
      label: 'Level',
      type: 'select',
      required: true,
      options: (levels || []).map((l) => ({ value: l.id, label: `${l.labelFr} (${l.cycle})` })),
    },
    {
      name: 'academicYearId',
      label: 'Academic Year',
      type: 'select',
      required: true,
      options: (years || []).map((y) => ({ value: y.id, label: y.label })),
    },
    {
      name: 'siteId',
      label: 'Site (optional)',
      type: 'select',
      options: (sites || []).map((s) => ({ value: s.id, label: s.name })),
    },
    { name: 'section', label: 'Section', type: 'text', required: true, placeholder: 'RED' },
    { name: 'displayName', label: 'Display name', type: 'text', required: true, placeholder: 'CP RED' },
    { name: 'capacity', label: 'Capacity', type: 'number' },
  ];

  return (
    <ResourcePage
      title="Classes"
      description="Classrooms in the current établissement."
      resource={classesResource}
      schema={schema}
      columns={columns}
      fields={fields}
      searchable={(r) => `${r.displayName} ${r.section} ${r.level?.labelFr ?? ''}`}
      writePerm="class:write"
      emptyValues={{
        levelId: '',
        academicYearId: '',
        siteId: '',
        section: '',
        displayName: '',
        capacity: 30,
      }}
      toFormValues={(r) => ({
        id: r.id,
        levelId: r.level?.id ?? r.levelId ?? '',
        academicYearId: r.academicYear?.id ?? r.academicYearId ?? '',
        siteId: r.site?.id ?? r.siteId ?? '',
        section: r.section,
        displayName: r.displayName,
        capacity: r.capacity,
      })}
      toPayload={(v) => ({
        levelId: v.levelId,
        academicYearId: v.academicYearId,
        siteId: v.siteId || null,
        section: v.section,
        displayName: v.displayName,
        capacity: v.capacity,
      })}
    />
  );
}
