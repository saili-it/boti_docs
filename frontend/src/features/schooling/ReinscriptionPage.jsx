import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Users, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { inscriptionsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import {
  useReinscriptionCohort,
  useCreateReinscriptions,
  useValidateInscription,
  useRejectInscription,
} from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Réinscription — re-enroll EXISTING students into a new année, fully separate
 * from new inscriptions. Workflow:
 *   1. pick the FROM année (+ optional niveau) and TO année.
 *   2. for each student choose Passed (-> next niveau) or Repeat (-> same), with
 *      a manual niveau override. (The notes/bulletins module will auto-decide later.)
 *   3. select students -> "Réinscrire" -> creates réinscriptions (pending validation).
 *   4. validate / reject them in this page's own queue.
 */
export default function ReinscriptionPage() {
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Réinscription</h1>
        <p className="text-sm text-muted-foreground">
          Re-enroll existing students into a new année. Mark each as passed or repeating;
          the target niveau fills in automatically (and can be overridden). Réinscriptions
          then wait for validation below — separate from new inscriptions.
        </p>
      </div>

      <CreateSection levels={levels} years={years} canWrite={canWrite} />
      <QueueSection canWrite={canWrite} />
    </div>
  );
}

/* ---------------------------------------------------------------- create ---- */

function CreateSection({ levels, years, canWrite }) {
  const [fromYearId, setFromYearId] = useState('');
  const [toYearId, setToYearId] = useState('');
  const [fromLevelId, setFromLevelId] = useState('');
  const [loaded, setLoaded] = useState(false);

  const cohortQ = useReinscriptionCohort({ fromYearId, toYearId, fromLevelId }, loaded);
  const createMut = useCreateReinscriptions();

  // Per-student local state: selected + decision ('passed' | 'repeat') + manual target.
  const [selected, setSelected] = useState(() => new Set());
  const [decisions, setDecisions] = useState(() => ({}));
  const [targets, setTargets] = useState(() => ({}));

  // Seed when cohort loads: default passed, target = suggested (next niveau).
  useEffect(() => {
    if (!cohortQ.data) return;
    const dec = {}, tgt = {}, sel = new Set();
    for (const c of cohortQ.data) {
      dec[c.studentId] = 'passed';
      tgt[c.studentId] = c.suggestedLevelId ?? c.currentLevel?.id ?? '';
      if (!c.alreadyHandled) sel.add(c.studentId);
    }
    setDecisions(dec);
    setTargets(tgt);
    setSelected(sel);
  }, [cohortQ.data]);

  const cohortById = useMemo(
    () => new Map((cohortQ.data || []).map((c) => [c.studentId, c])),
    [cohortQ.data]
  );

  // Changing the decision recomputes the target (passed -> next, repeat -> same),
  // unless the admin has manually overridden it (handled by direct target edits).
  const setDecision = (studentId, decision) => {
    setDecisions((d) => ({ ...d, [studentId]: decision }));
    const c = cohortById.get(studentId);
    const next =
      decision === 'repeat'
        ? c?.currentLevel?.id ?? ''
        : c?.suggestedLevelId ?? c?.currentLevel?.id ?? '';
    setTargets((t) => ({ ...t, [studentId]: next }));
  };

  const rows = cohortQ.data || [];
  const eligible = rows.filter((r) => !r.alreadyHandled);
  const allChecked = eligible.length > 0 && eligible.every((r) => selected.has(r.studentId));

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const toggleAll = () =>
    setSelected(allChecked ? new Set() : new Set(eligible.map((r) => r.studentId)));

  const load = () => {
    if (!fromYearId || !toYearId) return toast.error('Pick both a source and target année');
    if (fromYearId === toYearId) return toast.error('Source and target année must differ');
    setLoaded(true);
  };

  const submit = () => {
    const items = [...selected]
      .map((studentId) => ({ studentId, levelId: targets[studentId] }))
      .filter((i) => i.levelId);
    if (!items.length) return toast.error('Select students and ensure each has a target niveau');
    createMut.mutate(
      { toYearId, items },
      {
        onSuccess: (res) => {
          toast.success(
            `Re-enrolled ${res.created} student(s)` +
              (res.skipped ? `, skipped ${res.skipped} already handled` : '')
          );
          cohortQ.refetch();
        },
        onError: (e) => toast.error(e.message || 'Réinscription failed'),
      }
    );
  };

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">1. Re-enroll students</h2>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <div className="space-y-1">
            <Label>From année</Label>
            <Select className="w-40" value={fromYearId} onChange={(e) => { setFromYearId(e.target.value); setLoaded(false); }}>
              <option value="">Select…</option>
              {(years || []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>To année</Label>
            <Select className="w-40" value={toYearId} onChange={(e) => { setToYearId(e.target.value); setLoaded(false); }}>
              <option value="">Select…</option>
              {(years || []).map((y) => <option key={y.id} value={y.id}>{y.label}{y.isCurrent ? ' (current)' : ''}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Source niveau (optional)</Label>
            <Select className="w-44" value={fromLevelId} onChange={(e) => { setFromLevelId(e.target.value); setLoaded(false); }}>
              <option value="">All niveaux</option>
              {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
          </div>
          <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /> Load students</Button>
        </CardContent>
      </Card>

      {loaded && (
        cohortQ.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No students in the source année / niveau.</CardContent></Card>
        ) : (
          <>
            {canWrite && (
              <div className="flex items-center gap-3">
                <Badge variant="secondary">{selected.size} selected</Badge>
                <Button disabled={createMut.isPending || selected.size === 0} onClick={submit}>
                  <Users className="h-4 w-4" /> Réinscrire selected
                </Button>
              </div>
            )}
            <Card>
              <CardContent className="pt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {canWrite && <TableHead className="w-8"><input type="checkbox" checked={allChecked} onChange={toggleAll} /></TableHead>}
                      <TableHead>Student</TableHead>
                      <TableHead>Current niveau</TableHead>
                      <TableHead>Decision</TableHead>
                      <TableHead>Target niveau</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((c) => (
                      <TableRow key={c.studentId} className={c.alreadyHandled ? 'opacity-50' : ''}>
                        {canWrite && (
                          <TableCell>
                            <input type="checkbox" disabled={c.alreadyHandled}
                              checked={selected.has(c.studentId)} onChange={() => toggle(c.studentId)} />
                          </TableCell>
                        )}
                        <TableCell className="font-medium">{c.lastName} {c.firstName}</TableCell>
                        <TableCell>{c.currentLevel?.labelFr ?? '—'}</TableCell>
                        <TableCell>
                          {c.alreadyHandled ? (
                            <Badge variant="muted">re-enrolled</Badge>
                          ) : (
                            <div className="flex gap-1">
                              <Button size="sm" variant={decisions[c.studentId] === 'passed' ? 'default' : 'outline'}
                                onClick={() => setDecision(c.studentId, 'passed')}>Passed</Button>
                              <Button size="sm" variant={decisions[c.studentId] === 'repeat' ? 'default' : 'outline'}
                                onClick={() => setDecision(c.studentId, 'repeat')}>Repeat</Button>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {c.alreadyHandled ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <Select className="h-8 w-44" value={targets[c.studentId] ?? ''}
                              onChange={(e) => setTargets((t) => ({ ...t, [c.studentId]: e.target.value }))}>
                              <option value="">Select niveau…</option>
                              {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
                            </Select>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )
      )}
    </section>
  );
}

/* ----------------------------------------------------------------- queue ---- */

const STATUS_TABS = [
  { value: 'all', label: 'Tous' },
  { value: 'pending_validation', label: 'En attente' },
  { value: 'validated', label: 'Validated' },
  { value: 'rejected', label: 'Rejected' },
];

const statusBadge = (s) => (s === 'validated' ? 'success' : s === 'rejected' ? 'muted' : 'secondary');

function QueueSection({ canWrite }) {
  const [status, setStatus] = useState('all'); // default: show ALL réinscriptions
  const { data: list, isLoading } = inscriptionsResource.useList({
    type: 'reinscription',
    ...(status === 'all' ? {} : { status }),
  });
  const validate = useValidateInscription();
  const reject = useRejectInscription();

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">
        2. Validation queue
        {!isLoading && (
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            ({list?.length ?? 0})
          </span>
        )}
      </h2>

      <div className="flex gap-2">
        {STATUS_TABS.map((t) => (
          <Button key={t.value} size="sm" variant={status === t.value ? 'default' : 'outline'}
            onClick={() => setStatus(t.value)}>{t.label}</Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !list?.length ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
          {status === 'all' ? 'No réinscriptions yet.' : 'No réinscriptions with this status.'}
        </CardContent></Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Target niveau</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Status</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((ins) => (
                  <TableRow key={ins.id}>
                    <TableCell className="font-medium">{ins.lastName} {ins.firstName}</TableCell>
                    <TableCell>{ins.level?.labelFr ?? '—'}</TableCell>
                    <TableCell>{ins.academicYear?.label ?? '—'}</TableCell>
                    <TableCell><Badge variant={statusBadge(ins.status)}>{ins.status === 'pending_validation' ? 'en attente' : ins.status}</Badge></TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        {ins.status === 'pending_validation' ? (
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" title="Reject" disabled={reject.isPending}
                              onClick={() => reject.mutate(ins.id, {
                                onSuccess: () => toast.success('Réinscription rejected'),
                                onError: (e) => toast.error(e.message || 'Reject failed'),
                              })}><X className="h-4 w-4 text-red-600" /></Button>
                            <Button size="sm" disabled={validate.isPending}
                              onClick={() => validate.mutate(ins.id, {
                                onSuccess: () => toast.success('Validated — student re-enrolled'),
                                onError: (e) => toast.error(e.message || 'Validation failed'),
                              })}><Check className="h-4 w-4" /> Validate</Button>
                          </div>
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
    </section>
  );
}
