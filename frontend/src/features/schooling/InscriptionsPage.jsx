import { useState } from 'react';
import { UserPlus, Check, X, Pencil } from 'lucide-react';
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
  inscriptionsResource,
  levelsResource,
  academicYearsResource,
} from '@/lib/resources';
import { useValidateInscription, useRejectInscription } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const STATUS_TABS = [
  { value: 'all', label: 'Tous' },
  { value: 'pending_validation', label: 'En attente' },
  { value: 'validated', label: 'Validated' },
  { value: 'rejected', label: 'Rejected' },
];

const statusBadge = (s) =>
  s === 'validated' ? 'success' : s === 'rejected' ? 'muted' : 'secondary';

export default function InscriptionsPage() {
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const [status, setStatus] = useState('all'); // default: show ALL inscriptions
  const [formFor, setFormFor] = useState(null); // null | 'new' | inscription (edit)

  // NEW-student inscriptions only (réinscriptions have their own page). "all" =
  // no status filter, so every inscription is listed regardless of status.
  const { data: inscriptions, isLoading } = inscriptionsResource.useList({
    type: 'new',
    ...(status === 'all' ? {} : { status }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Inscriptions
            {!isLoading && (
              <span className="ml-2 text-base font-normal text-muted-foreground">
                ({inscriptions?.length ?? 0})
              </span>
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            Admissions for new students. Each inscription waits <em>en attente de validation</em>;
            validating it creates the élève and enrolls them in the niveau.
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => setFormFor('new')}>
            <UserPlus className="h-4 w-4" /> New inscription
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
      ) : !inscriptions?.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {status === 'all' ? 'No inscriptions yet.' : 'No inscriptions with this status.'}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {inscriptions.map((ins) => (
                  <TableRow key={ins.id}>
                    <TableCell className="font-medium">
                      {ins.lastName} {ins.firstName}
                    </TableCell>
                    <TableCell>{ins.level?.labelFr ?? '—'}</TableCell>
                    <TableCell>{ins.academicYear?.label ?? '—'}</TableCell>
                    <TableCell>{ins.contactName || ins.contactPhone || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadge(ins.status)}>
                        {ins.status === 'pending_validation' ? 'en attente' : ins.status}
                      </Badge>
                    </TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        {ins.status === 'pending_validation' ? (
                          <RowActions inscription={ins} onEdit={() => setFormFor(ins)} />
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

      {formFor && (
        <InscriptionDialog
          inscription={formFor === 'new' ? null : formFor}
          open={Boolean(formFor)}
          onClose={() => setFormFor(null)}
        />
      )}
    </div>
  );
}

function RowActions({ inscription, onEdit }) {
  const validate = useValidateInscription();
  const reject = useRejectInscription();
  const busy = validate.isPending || reject.isPending;

  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        title="Edit"
        disabled={busy}
        onClick={onEdit}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title="Reject"
        disabled={busy}
        onClick={() =>
          reject.mutate(inscription.id, {
            onSuccess: () => toast.success('Inscription rejected'),
            onError: (e) => toast.error(e.message || 'Reject failed'),
          })
        }
      >
        <X className="h-4 w-4 text-red-600" />
      </Button>
      <Button
        size="sm"
        disabled={busy}
        onClick={() =>
          validate.mutate(inscription.id, {
            onSuccess: () => toast.success('Validated — student created & enrolled'),
            onError: (e) => toast.error(e.message || 'Validation failed'),
          })
        }
      >
        <Check className="h-4 w-4" /> Validate
      </Button>
    </div>
  );
}

/** Create a new inscription, or edit a pending one. Minimal applicant data. */
function InscriptionDialog({ inscription, open, onClose }) {
  const isEdit = Boolean(inscription);
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const create = inscriptionsResource.useCreate();
  const update = inscriptionsResource.useUpdate();

  const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
  const [form, setForm] = useState(() => ({
    firstName: inscription?.firstName ?? '',
    lastName: inscription?.lastName ?? '',
    levelId: inscription?.level?.id ?? inscription?.levelId ?? '',
    academicYearId:
      inscription?.academicYear?.id ??
      inscription?.academicYearId ??
      years?.find((y) => y.isCurrent)?.id ??
      '',
    dateOfBirth: fmt(inscription?.dateOfBirth),
    contactName: inscription?.contactName ?? '',
    contactPhone: inscription?.contactPhone ?? '',
  }));

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.firstName || !form.lastName || !form.levelId || !form.academicYearId) {
      toast.error('Name, niveau and année are required');
      return;
    }
    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      levelId: form.levelId,
      academicYearId: form.academicYearId,
      dateOfBirth: form.dateOfBirth || null,
      contactName: form.contactName || null,
      contactPhone: form.contactPhone || null,
    };
    const opts = {
      onSuccess: () => {
        toast.success(isEdit ? 'Inscription updated' : 'Inscription created (en attente)');
        onClose();
      },
      onError: (e) => toast.error(e.message || 'Save failed'),
    };
    if (isEdit) update.mutate({ id: inscription.id, ...payload }, opts);
    else create.mutate(payload, opts);
  };

  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader
        title={isEdit ? 'Edit inscription' : 'New inscription'}
        description="Minimal applicant data — the rest can be completed later. No student is created until validation."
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
          <Label>Niveau</Label>
          <Select value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
            <option value="">Select a niveau…</option>
            {(levels || []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.labelFr} ({l.cycle})
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Academic year</Label>
          <Select
            value={form.academicYearId}
            onChange={(e) => set('academicYearId', e.target.value)}
          >
            <option value="">Select an année…</option>
            {(years || []).map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
                {y.isCurrent ? ' (current)' : ''}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Date of birth (optional)</Label>
            <Input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => set('dateOfBirth', e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Contact phone (optional)</Label>
            <Input value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Contact name (optional)</Label>
          <Input value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={busy}>
          {isEdit ? 'Save' : 'Create'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
