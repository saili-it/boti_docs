import { useEffect, useMemo, useState } from 'react';
import { Check, X, ArrowRight, RotateCw, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { inscriptionsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import {
  useEoyBoard, useEoyDecide, useEoyStartDepart, useEoyReset,
  useExitChecklist, useSetExitDoc, useConfirmDepart,
} from './end-of-year.api';
import { useValidateInscription, useRejectInscription } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Gestion de fin d'année — decision board. For each student of the closing année,
 * the admin chooses: ✅ Passe / 🔄 Redouble / 🚪 Départ / ⏳ En attente.
 * Passe & Redouble create a réinscription (validated in the queue below).
 * Départ opens an exit-documents workflow, then archives the student.
 */
export default function ReinscriptionPage() {
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted-foreground">
          Pour chaque élève de l’année qui se termine, décidez : <strong>Passe</strong> (niveau suivant),
          <strong> Redouble</strong> (même niveau), <strong>Départ</strong> (quitte l’école) ou laissez
          <strong> En attente</strong>. Passe/Redouble créent une réinscription validée ci-dessous.
        </p>
      </div>

      <BoardSection levels={levels} years={years} canWrite={canWrite} />
      <QueueSection canWrite={canWrite} />
    </div>
  );
}

/* ----------------------------------------------------------------- board ---- */

const DECISION_BADGE = {
  pending: { variant: 'muted', label: '⏳ En attente' },
  passed: { variant: 'success', label: '✅ Passe' },
  repeat: { variant: 'warning', label: '🔄 Redouble' },
  departed: { variant: 'secondary', label: '🚪 Départ' },
};

function BoardSection({ levels, years, canWrite }) {
  const [fromLevelId, setFromLevelId] = useState('');
  const [targets, setTargets] = useState({}); // per-student chosen target level
  const [departFor, setDepartFor] = useState(null); // student row for the départ dialog

  // Auto-determine the closing année (current) and the target année (next by
  // startDate, falling back to the most recent). No manual selection needed.
  const { fromYear, toYear } = useMemo(() => {
    const sorted = [...(years || [])].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    const current = sorted.find((y) => y.isCurrent) ?? sorted[sorted.length - 1] ?? null;
    const next = current
      ? sorted.find((y) => new Date(y.startDate) > new Date(current.startDate)) ?? null
      : null;
    return { fromYear: current, toYear: next };
  }, [years]);

  const fromYearId = fromYear?.id ?? '';
  const toYearId = toYear?.id ?? '';

  const boardQ = useEoyBoard(
    { fromYearId, toYearId, fromLevelId },
    Boolean(fromYearId && toYearId)
  );
  const decide = useEoyDecide();
  const startDepart = useEoyStartDepart();
  const reset = useEoyReset();

  // Mémoïsé pour le `useEffect` plus bas : `?? []` fabrique un tableau neuf à
  // chaque rendu tant que la requête n'a rien retourné, ce qui relançait
  // l'effet en boucle pendant le chargement.
  const rows = useMemo(() => boardQ.data?.rows ?? [], [boardQ.data]);
  const summary = boardQ.data?.summary;

  // Seed target levels (passed → suggested next) once the board loads.
  useEffect(() => {
    if (!rows.length) return;
    setTargets((prev) => {
      const next = { ...prev };
      for (const r of rows) {
        if (next[r.studentId] == null) next[r.studentId] = r.suggestedLevelId ?? r.currentLevel?.id ?? '';
      }
      return next;
    });
  }, [rows]);

  const doDecide = (r, decision) => {
    const levelId =
      decision === 'repeat' ? r.currentLevel?.id : (targets[r.studentId] || r.suggestedLevelId || r.currentLevel?.id);
    if (!levelId) return toast.error('Niveau cible manquant');
    decide.mutate(
      { studentId: r.studentId, fromYearId, toYearId, decision, levelId },
      {
        onSuccess: () => toast.success(decision === 'passed' ? 'Passe — réinscription créée' : 'Redouble — réinscription créée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const doReset = (r) =>
    reset.mutate(r.decisionId, {
      onSuccess: () => toast.success('Décision réinitialisée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  // Years not ready, or no next année to plan into.
  if (!fromYear) {
    return <p className="text-sm text-muted-foreground">Chargement des années…</p>;
  }
  if (!toYear) {
    return (
      <Card><CardContent className="py-6 text-center text-sm text-amber-600">
        Aucune année cible (suivante) trouvée. Créez l’année suivante dans « Années scolaires ».
      </CardContent></Card>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Décisions de fin d’année</h2>
          <p className="text-sm text-muted-foreground">
            Année <strong>{fromYear.label}</strong> → <strong>{toYear.label}</strong>
          </p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Niveau</Label>
          <Select className="w-44" value={fromLevelId} onChange={(e) => setFromLevelId(e.target.value)}>
            <option value="">Tous les niveaux</option>
            {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
          </Select>
        </div>
      </div>

      {boardQ.isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Aucun élève actif dans l’année / le niveau sélectionné.</CardContent></Card>
      ) : (
        <>
            {summary && (
              <div className="flex flex-wrap gap-2 text-sm">
                <Badge variant="outline">{summary.total} élève(s)</Badge>
                <Badge variant="muted">⏳ {summary.pending} en attente</Badge>
                <Badge variant="success">✅ {summary.passed} passe</Badge>
                <Badge variant="warning">🔄 {summary.repeat} redouble</Badge>
                <Badge variant="secondary">🚪 {summary.departed} départ</Badge>
              </div>
            )}
            <Card>
              <CardContent className="pt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Élève</TableHead>
                      <TableHead>Niveau actuel</TableHead>
                      <TableHead>Niveau cible (si passe)</TableHead>
                      <TableHead>Décision</TableHead>
                      {canWrite && <TableHead className="text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => {
                      const decided = r.decision !== 'pending';
                      return (
                        <TableRow key={r.studentId}>
                          <TableCell className="font-medium">{r.lastName} {r.firstName}</TableCell>
                          <TableCell>{r.currentLevel?.labelFr ?? '—'}</TableCell>
                          <TableCell>
                            <Select
                              className="h-8 w-44"
                              value={targets[r.studentId] ?? ''}
                              disabled={decided}
                              onChange={(e) => setTargets((t) => ({ ...t, [r.studentId]: e.target.value }))}
                            >
                              <option value="">Sélectionner…</option>
                              {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Badge variant={DECISION_BADGE[r.decision].variant}>{DECISION_BADGE[r.decision].label}</Badge>
                            {r.decision === 'departed' && r.motif && (
                              <span className="ml-1 text-xs text-muted-foreground">({r.motif})</span>
                            )}
                          </TableCell>
                          {canWrite && (
                            <TableCell className="text-right">
                              {decided ? (
                                <div className="flex justify-end gap-1">
                                  {r.decision === 'departed' && (
                                    <Button size="sm" variant="outline" onClick={() => setDepartFor(r)}>
                                      <LogOut className="h-4 w-4" /> Documents de sortie
                                    </Button>
                                  )}
                                  <Button variant="ghost" size="icon" title="Annuler la décision" onClick={() => doReset(r)}>
                                    <RotateCw className="h-4 w-4" />
                                  </Button>
                                </div>
                              ) : (
                                <div className="flex justify-end gap-1">
                                  <Button size="sm" disabled={decide.isPending} onClick={() => doDecide(r, 'passed')} title="Passe au niveau suivant">
                                    <ArrowRight className="h-4 w-4" /> Passe
                                  </Button>
                                  <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => doDecide(r, 'repeat')} title="Redouble">
                                    <RotateCw className="h-4 w-4" /> Redouble
                                  </Button>
                                  <Button size="sm" variant="outline" onClick={() => setDepartFor(r)} title="Départ">
                                    <LogOut className="h-4 w-4" /> Départ
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
        </>
      )}

      {departFor && (
        <DepartDialog
          student={departFor}
          fromYearId={fromYearId}
          startDepart={startDepart}
          onClose={() => setDepartFor(null)}
          onChanged={() => boardQ.refetch()}
        />
      )}
    </section>
  );
}

/* --------------------------------------------------------------- départ ----- */

/** Départ workflow: mark departed, hand over exit documents, then archive. */
function DepartDialog({ student, fromYearId, startDepart, onClose, onChanged }) {
  const [motif, setMotif] = useState(student.motif ?? '');
  const [decisionId, setDecisionId] = useState(student.decision === 'departed' ? student.decisionId : null);
  const checklistQ = useExitChecklist(decisionId);
  const setDoc = useSetExitDoc(decisionId);
  const confirm = useConfirmDepart();

  const begin = () => {
    startDepart.mutate(
      { studentId: student.studentId, fromYearId, motif: motif.trim() || null },
      {
        onSuccess: (res) => { setDecisionId(res.decision.id); onChanged?.(); toast.success('Départ enregistré — remettez les documents de sortie'); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const finalize = () => {
    confirm.mutate(decisionId, {
      onSuccess: () => { toast.success('Départ confirmé — élève archivé'); onChanged?.(); onClose(); },
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  const checklist = checklistQ.data ?? [];

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title={`Départ — ${student.lastName} ${student.firstName}`}
        description="Indiquez le motif, remettez les documents de sortie, puis confirmez (l’élève sera archivé)."
      />

      <div className="space-y-4">
        {!decisionId ? (
          <>
            <div className="space-y-1">
              <Label>Motif du départ</Label>
              <Input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Déménagement, transfert…" />
            </div>
            <p className="text-xs text-muted-foreground">
              En continuant, l’élève est marqué « départ ». Vous remettrez ensuite les documents de sortie.
            </p>
          </>
        ) : (
          <>
            <div className="text-sm font-medium">Documents de sortie à remettre</div>
            {!checklist.length ? (
              <p className="rounded-md border p-3 text-sm text-muted-foreground">
                Aucun document de sortie configuré. (Paramètres → Documents requis → catégorie « sortie »)
              </p>
            ) : (
              <div className="overflow-hidden rounded-md border">
                {checklist.map((c) => (
                  <label key={c.documentTypeId} className="flex items-center gap-2 border-b px-3 py-2 text-sm last:border-0">
                    <input
                      type="checkbox"
                      checked={c.handedOver}
                      onChange={(e) => setDoc.mutate({ documentTypeId: c.documentTypeId, handedOver: e.target.checked })}
                    />
                    {c.name}
                    {c.handedOver && <Check className="h-3.5 w-3.5 text-green-600" />}
                  </label>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        {!decisionId ? (
          <Button disabled={startDepart.isPending} onClick={begin}><LogOut className="h-4 w-4" /> Marquer départ</Button>
        ) : (
          <Button variant="destructive" disabled={confirm.isPending} onClick={finalize}>
            <Check className="h-4 w-4" /> Confirmer & archiver
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}

/* ----------------------------------------------------------------- queue ---- */

const STATUS_TABS = [
  { value: 'all', label: 'Toutes' },
  { value: 'pending_validation', label: 'En attente' },
  { value: 'validated', label: 'Validées' },
  { value: 'rejected', label: 'Rejetées' },
];
const statusBadge = (s) => (s === 'validated' ? 'success' : s === 'rejected' ? 'muted' : 'secondary');

function QueueSection({ canWrite }) {
  const [status, setStatus] = useState('all');
  const { data: list, isLoading } = inscriptionsResource.useList({
    type: 'reinscription',
    ...(status === 'all' ? {} : { status }),
  });
  const validate = useValidateInscription();
  const reject = useRejectInscription();

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">
        2. File de validation des réinscriptions
        {!isLoading && <span className="ml-2 text-sm font-normal text-muted-foreground">({list?.length ?? 0})</span>}
      </h2>

      <div className="flex gap-2">
        {STATUS_TABS.map((t) => (
          <Button key={t.value} size="sm" variant={status === t.value ? 'default' : 'outline'} onClick={() => setStatus(t.value)}>{t.label}</Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !list?.length ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
          {status === 'all' ? 'Aucune réinscription pour le moment.' : 'Aucune réinscription avec ce statut.'}
        </CardContent></Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Élève</TableHead>
                  <TableHead>Niveau cible</TableHead>
                  <TableHead>Année</TableHead>
                  <TableHead>Statut</TableHead>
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
                            <Button variant="ghost" size="icon" title="Rejeter" disabled={reject.isPending}
                              onClick={() => reject.mutate(ins.id, {
                                onSuccess: () => toast.success('Réinscription rejetée'),
                                onError: (e) => toast.error(e.message || 'Échec du rejet'),
                              })}><X className="h-4 w-4 text-red-600" /></Button>
                            <Button size="sm" disabled={validate.isPending}
                              onClick={() => validate.mutate(ins.id, {
                                onSuccess: () => toast.success('Validée — élève réinscrit'),
                                onError: (e) => toast.error(e.message || 'Échec de la validation'),
                              })}><Check className="h-4 w-4" /> Valider</Button>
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
