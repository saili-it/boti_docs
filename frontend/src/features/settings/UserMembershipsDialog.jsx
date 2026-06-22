import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useRoles } from './roles.api';
import {
  useGrantableSchools,
  useUserMemberships,
  useAddMembership,
  useUpdateMembershipRole,
  useRemoveMembership,
} from './memberships.api';
import { toast } from '@/stores/toast.store';

/**
 * Manage which établissements a user can access and their role in each.
 * Roles can differ per école.
 */
export default function UserMembershipsDialog({ user, open, onClose }) {
  const userId = user?.id;
  const { data: roles } = useRoles();
  const { data: schools } = useGrantableSchools();
  const { data: memberships } = useUserMemberships(open ? userId : null);

  const add = useAddMembership(userId);
  const updateRole = useUpdateMembershipRole(userId);
  const remove = useRemoveMembership(userId);

  const [newSchool, setNewSchool] = useState('');
  const [newRole, setNewRole] = useState('');
  const [error, setError] = useState(null);

  const run = (p, ok) =>
    p
      .then((r) => {
        if (ok) toast.success(ok);
        return r;
      })
      .catch((e) => setError(e?.message || 'Action failed'));

  // Écoles not yet granted to this user.
  const grantedIds = new Set((memberships || []).map((m) => m.schoolId));
  const available = (schools || []).filter((s) => !grantedIds.has(s.id));

  const onAdd = () => {
    if (!newSchool || !newRole) return;
    setError(null);
    run(add.mutateAsync({ schoolId: newSchool, role: newRole }), 'Access granted').then(() => {
      setNewSchool('');
      setNewRole('');
    });
  };

  const busy = add.isPending || updateRole.isPending || remove.isPending;

  return (
    <Dialog open={open} onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Établissement access"
        description={user ? `${user.firstName} ${user.lastName} — ${user.email}` : ''}
      />

      <div className="space-y-2">
        {(memberships || []).length === 0 && (
          <p className="text-sm text-muted-foreground">No établissement access yet.</p>
        )}
        {(memberships || []).map((m) => (
          <div key={m.schoolId} className="flex items-center gap-2 rounded-md border px-3 py-2">
            <div className="flex-1 min-w-0 text-sm font-medium text-gray-900 truncate">
              {m.school?.name ?? m.schoolId}
            </div>
            <Select
              value={m.role}
              disabled={busy}
              onChange={(e) => {
                setError(null);
                run(updateRole.mutateAsync({ schoolId: m.schoolId, role: e.target.value }), 'Role updated');
              }}
              className="h-8 w-40"
            >
              {(roles || []).map((r) => (
                <option key={r.id} value={r.name}>
                  {r.label}
                </option>
              ))}
            </Select>
            <Button
              variant="ghost"
              size="icon"
              disabled={busy}
              onClick={() => {
                setError(null);
                run(remove.mutateAsync(m.schoolId), 'Access revoked');
              }}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
      </div>

      {/* Add access */}
      <div className="mt-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
          Grant access
        </div>
        <div className="flex gap-2">
          <Select value={newSchool} onChange={(e) => setNewSchool(e.target.value)} className="flex-1">
            <option value="">
              {available.length ? '— établissement —' : 'No more écoles to grant'}
            </option>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="w-40">
            <option value="">— role —</option>
            {(roles || []).map((r) => (
              <option key={r.id} value={r.name}>
                {r.label}
              </option>
            ))}
          </Select>
          <Button onClick={onAdd} disabled={!newSchool || !newRole || busy}>
            Add
          </Button>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Done
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
