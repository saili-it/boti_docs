import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useState } from 'react';
import { Link2Off } from 'lucide-react';
import { usersResource } from '@/lib/resources';
import { toast } from '@/stores/toast.store';

/**
 * Manage the login accounts linked to an employee.
 * - lists currently-linked users (detach each)
 * - attach an existing standalone user (no employee) from the active école
 * Account creation lives on the Users page; this only links/unlinks.
 */
export default function EmployeeAccountsDialog({ employee, open, onClose }) {
  const { data: users } = usersResource.useList();
  const update = usersResource.useUpdate();
  const [pick, setPick] = useState('');
  const [error, setError] = useState(null);

  const linked = (users || []).filter((u) => u.employee?.id === employee?.id);
  const attachable = (users || []).filter((u) => !u.employee); // standalone only

  const attach = async () => {
    if (!pick) return;
    setError(null);
    try {
      await update.mutateAsync({ id: pick, employeeId: employee.id });
      setPick('');
      toast.success('Account linked');
    } catch (e) {
      setError(e?.message || 'Could not attach user');
    }
  };

  const detach = async (userId) => {
    setError(null);
    try {
      await update.mutateAsync({ id: userId, employeeId: null });
      toast.success('Account detached');
    } catch (e) {
      setError(e?.message || 'Could not detach user');
    }
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader
        title="Linked accounts"
        description={employee ? `${employee.firstName} ${employee.lastName}` : ''}
      />

      {/* Linked accounts */}
      <div className="space-y-2">
        {linked.length === 0 && (
          <p className="text-sm text-muted-foreground">No accounts linked yet.</p>
        )}
        {linked.map((u) => (
          <div
            key={u.id}
            className="flex items-center justify-between rounded-md border px-3 py-2"
          >
            <div className="min-w-0">
              <div className="text-sm font-medium text-gray-900 truncate">{u.email}</div>
              <div className="text-xs text-gray-500">
                {u.firstName} {u.lastName} <Badge variant="muted">{u.role}</Badge>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => detach(u.id)}
              disabled={update.isPending}
            >
              <Link2Off className="h-4 w-4" /> Detach
            </Button>
          </div>
        ))}
      </div>

      {/* Attach an existing standalone user */}
      <div className="mt-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
          Attach an existing account
        </div>
        <div className="flex gap-2">
          <Select value={pick} onChange={(e) => setPick(e.target.value)} className="flex-1">
            <option value="">
              {attachable.length ? '— select a standalone user —' : 'No unlinked users available'}
            </option>
            {attachable.map((u) => (
              <option key={u.id} value={u.id}>
                {u.email} ({u.firstName} {u.lastName})
              </option>
            ))}
          </Select>
          <Button onClick={attach} disabled={!pick || update.isPending}>
            Attach
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Only users with no employee can be attached. Create accounts on the Users page.
        </p>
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
