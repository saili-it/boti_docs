import { useState } from 'react';
import { FilePlus, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  preinscriptionsResource,
  levelsResource,
  academicYearsResource,
} from '@/lib/resources';
import { useAcceptPreinscription, useRejectPreinscription } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const STATUS_TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'converted', label: 'Converted' },
  { value: 'rejected', label: 'Rejected' },
];

const statusBadge = (s) =>
  s === 'converted' ? 'success' : s === 'rejected' ? 'muted' : s === 'accepted' ? 'secondary' : 'secondary';

export default function PreinscriptionsPage() {
  const canWrite = useAuthStore((s) => s.can('preinscription:write'));
  const [status, setStatus] = useState('pending');
  const [createOpen, setCreateOpen] = useState(false);
  const [acceptFor, setAcceptFor] = useState(null);

  const { data: preinscriptions, isLoading } = preinscriptionsResource.useList({ status });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Préinscriptions</h1>
          <p className="text-sm text-muted-foreground">
            Optional front-door applications. Accepting one creates an inscription (which then
            goes through validation).
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => setCreateOpen(true)}>
            <FilePlus className="h-4 w-4" /> New préinscription
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        {STATUS_TABS.map((t) => (
          <Button
            key={t.value}
            variant={status === t.value ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatus(t.value)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !preinscriptions?.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No préinscriptions with this status.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Desired niveau</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {preinscriptions.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      {p.lastName} {p.firstName}
                    </TableCell>
                    <TableCell>{p.level?.labelFr ?? '—'}</TableCell>
                    <TableCell>{p.academicYear?.label ?? '—'}</TableCell>
                    <TableCell>{p.contactName || p.contactPhone || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadge(p.status)}>{p.status}</Badge>
                    </TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        {p.status === 'pending' ? (
                          <PendingActions pre={p} onAccept={() => setAcceptFor(p)} />
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {createOpen && (
        <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      )}
      {acceptFor && (
        <AcceptDialog pre={acceptFor} open onClose={() => setAcceptFor(null)} />
      )}
    </div>
  );
}

function PendingActions({ pre, onAccept }) {
  const reject = useRejectPreinscription();
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        title="Reject"
        disabled={reject.isPending}
        onClick={() =>
          reject.mutate(pre.id, {
            onSuccess: () => toast.success('Préinscription rejected'),
            onError: (e) => toast.error(e.message || 'Reject failed'),
          })
        }
      >
        <X className="h-4 w-4 text-red-600" />
      </Button>
      <Button size="sm" onClick={onAccept}>
        <Check className="h-4 w-4" /> Accept
      </Button>
    </div>
  );
}

/** Accept requires choosing the target niveau (it spawns an inscription). */
function AcceptDialog({ pre, open, onClose }) {
  const { data: levels } = levelsResource.useList();
  const accept = useAcceptPreinscription();
  const [levelId, setLevelId] = useState(pre.level?.id ?? pre.levelId ?? '');

  const submit = () => {
    if (!levelId) {
      toast.error('Choose a niveau');
      return;
    }
    accept.mutate(
      { id: pre.id, levelId },
      {
        onSuccess: () => {
          toast.success('Accepted — inscription created (en attente de validation)');
          onClose();
        },
        onError: (e) => toast.error(e.message || 'Accept failed'),
      }
    );
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader
        title={`Accept ${pre.firstName} ${pre.lastName}`}
        description="Creates an inscription for the chosen niveau. It will wait en attente de validation."
      />
      <div className="space-y-1">
        <Label>Target niveau</Label>
        <Select value={levelId} onChange={(e) => setLevelId(e.target.value)}>
          <option value="">Select a niveau…</option>
          {(levels || []).map((l) => (
            <option key={l.id} value={l.id}>
              {l.labelFr} ({l.cycle})
            </option>
          ))}
        </Select>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={accept.isPending}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={accept.isPending}>
          <Check className="h-4 w-4" /> Accept &amp; create inscription
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function CreateDialog({ open, onClose }) {
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const create = preinscriptionsResource.useCreate();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    academicYearId: years?.find((y) => y.isCurrent)?.id ?? '',
    levelId: '',
    contactName: '',
    contactPhone: '',
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.firstName || !form.lastName || !form.academicYearId) {
      toast.error('Name and année are required');
      return;
    }
    create.mutate(
      {
        firstName: form.firstName,
        lastName: form.lastName,
        academicYearId: form.academicYearId,
        levelId: form.levelId || null,
        contactName: form.contactName || null,
        contactPhone: form.contactPhone || null,
      },
      {
        onSuccess: () => {
          toast.success('Préinscription created');
          onClose();
        },
        onError: (e) => toast.error(e.message || 'Save failed'),
      }
    );
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader
        title="New préinscription"
        description="A light application. Desired niveau is optional at this stage."
      />
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>First name</Label>
            <Input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Last name</Label>
            <Input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Academic year</Label>
          <Select value={form.academicYearId} onChange={(e) => set('academicYearId', e.target.value)}>
            <option value="">Select an année…</option>
            {(years || []).map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
                {y.isCurrent ? ' (current)' : ''}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Desired niveau (optional)</Label>
          <Select value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
            <option value="">Decide later</option>
            {(levels || []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.labelFr} ({l.cycle})
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Contact name (optional)</Label>
            <Input value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Contact phone (optional)</Label>
            <Input value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={create.isPending}>
          Create
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
