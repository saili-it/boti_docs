import { Building2 } from 'lucide-react';
import { Select } from '@/components/ui/select';
import { useAuthStore } from '@/stores/auth.store';
import { useSelectSchool } from './use-auth';

/**
 * Shows the active établissement. A user who belongs to more than one
 * établissement can always switch between their own — selecting one re-scopes
 * the whole app. With a single membership it just shows the name.
 */
export default function SchoolSwitcher() {
  const memberships = useAuthStore((s) => s.memberships);
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const select = useSelectSchool();

  const active = memberships.find((m) => m.schoolId === activeSchoolId);
  const canSwitch = memberships.length > 1;

  const onChange = (e) => {
    const schoolId = e.target.value;
    if (schoolId && schoolId !== activeSchoolId) {
      // Re-select then hard-reload so every query refetches under the new école.
      select.mutate(schoolId, {
        onSuccess: () => window.location.assign('/'),
      });
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Building2 className="h-4 w-4 text-gray-400" />
      {canSwitch ? (
        <Select
          value={activeSchoolId || ''}
          onChange={onChange}
          disabled={select.isPending}
          className="h-8 w-56"
        >
          {memberships.map((m) => (
            <option key={m.schoolId} value={m.schoolId}>
              {m.school?.name ?? m.schoolId}
            </option>
          ))}
        </Select>
      ) : (
        <span className="text-sm font-medium text-gray-700">
          {active?.school?.name ?? '—'}
        </span>
      )}
    </div>
  );
}
