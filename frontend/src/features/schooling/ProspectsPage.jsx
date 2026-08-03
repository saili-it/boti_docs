import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Plus, Search, Users, Contact, Eye, GraduationCap, UserRound,
  Pencil, Archive, ArchiveRestore, Trash2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { ArchiveDialog, DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import { formatDate as fmt } from '@/lib/utils';
import { prospectsResource, academicYearsResource, levelsResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import {
  useUpdateProspect, useArchiveProspect, useRestoreProspect, useDeleteProspect,
} from './prospects.api';

const SOURCE_LABEL = { fb: 'Facebook', ig: 'Instagram', google: 'Google', reco: 'Recommandation', preinscription: 'Préinscription', other: 'Autre' };

const STATUS_META = {
  nouveau: { label: 'Nouveau', variant: 'info' },
  // Some children are with finance, at least one is still waiting — the state a
  // family lands in when an élève is added to an already-converted file.
  partiel: { label: 'Partiellement converti', variant: 'warning' },
  converti: { label: 'Converti', variant: 'success' },
};

/** Initials avatar for a parent. */
function Avatar({ name }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('');
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {initials || <UserRound className="h-4 w-4" />}
    </span>
  );
}

/** One KPI card (parents + élèves counts). */
function StatCard({ title, parents, students }) {
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <div className="flex items-center gap-2 text-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><UserRound className="h-4 w-4" /></span>
          <span className="text-lg font-semibold">{parents}</span>
          <span className="text-muted-foreground">parents</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-100 text-green-600"><GraduationCap className="h-4 w-4" /></span>
          <span className="text-lg font-semibold">{students}</span>
          <span className="text-muted-foreground">élèves</span>
        </div>
      </CardContent>
    </Card>
  );
}

/** Prospects = family admission files (parent + students) — CRM base. */
export default function ProspectsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const canDelete = useAuthStore((s) => s.can('enrollment:delete'));

  // Archived files live in their own view — they are out of the pipeline, not a
  // state of it (the État column stays the derived nouveau/partiel/converti).
  const [view, setView] = useState('active'); // 'active' | 'archived'
  const { data: prospects, isLoading } = prospectsResource.useList({ view });
  const { data: years } = academicYearsResource.useList();
  const { data: levels } = levelsResource.useList();

  const [q, setQ] = useState('');
  const [yearId, setYearId] = useState('');
  const [status, setStatus] = useState('');
  const [levelId, setLevelId] = useState('');
  const [noStudents, setNoStudents] = useState(false);

  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const archive = useArchiveProspect();
  const restore = useRestoreProspect();
  const del = useDeleteProspect();

  const filtered = useMemo(() => {
    let list = prospects || [];
    const s = q.trim().toLowerCase();
    if (s) list = list.filter((p) => `${p.lastName} ${p.firstName} ${p.phone ?? ''}`.toLowerCase().includes(s));
    if (status) list = list.filter((p) => p.status === status);
    if (levelId) list = list.filter((p) => (p.students || []).some((st) => st.level?.id === levelId));
    if (noStudents) list = list.filter((p) => (p._count?.students ?? 0) === 0);
    // (year filter left as a UI control; students carry academicYear per fiche —
    // list rows don't, so this narrows by level/status/search for now.)
    return list;
  }, [prospects, q, status, levelId, noStudents]);

  /**
   * KPI totals (over ALL prospects, not the filtered view).
   *
   * Counted per ÉLÈVE rather than per family, because a family is not all-or-
   * nothing: adding a child to an already-converted file leaves that child
   * waiting while its siblings are with finance. Counting whole families made
   * such a child vanish from "en cours" — the file read "converti", so its four
   * students were all counted as validated.
   */
  const stats = useMemo(() => {
    const all = prospects || [];
    const students = all.flatMap((p) => p.students ?? []);
    const converted = students.filter((s) => s.inscriptionId);
    const waiting = students.filter((s) => !s.inscriptionId);
    // A family counts as "en cours" while ANY of its children is still waiting.
    const familiesWaiting = all.filter((p) => (p.students ?? []).some((s) => !s.inscriptionId));
    const familiesDone = all.filter(
      (p) => (p.students ?? []).length > 0 && (p.students ?? []).every((s) => s.inscriptionId)
    );
    return {
      total: { parents: all.length, students: students.length },
      valides: { parents: familiesDone.length, students: converted.length },
      encours: { parents: familiesWaiting.length, students: waiting.length },
    };
  }, [prospects]);

  const count = prospects?.length ?? 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight">
          CRM — Base de prospects{view === 'archived' && ' (archivés)'}
        </h1>
        <div className="flex gap-2">
          <Button
            variant={view === 'archived' ? 'default' : 'outline'}
            onClick={() => setView((v) => (v === 'archived' ? 'active' : 'archived'))}
          >
            <Archive className="h-4 w-4" /> {view === 'archived' ? 'Voir les actifs' : 'Archivés'}
          </Button>
          {canWrite && view === 'active' && (
            <>
              <Button onClick={() => navigate('/prospects/new')}>
                <Plus className="h-4 w-4" /> Nouveau prospect
              </Button>
              <Button variant="outline" onClick={() => navigate('/prospects/new?existing=1')}>
                Compte existant
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder={`Chercher parmi les ${count} prospects`} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select className="w-40" value={yearId} onChange={(e) => setYearId(e.target.value)}>
            <option value="">Année</option>
            {(years || []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </Select>
          <Select className="w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Statut</option>
            <option value="nouveau">Nouveau</option>
            <option value="partiel">Partiellement converti</option>
            <option value="converti">Converti</option>
          </Select>
          <Select className="w-40" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
            <option value="">Niveaux</option>
            {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
          </Select>
          <label className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={noStudents} onChange={(e) => setNoStudents(e.target.checked)} />
            Parents sans élève
          </label>
        </CardContent>
      </Card>

      {/* KPI cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Total des prospects" parents={stats.total.parents} students={stats.total.students} />
        <StatCard title="Prospects validés" parents={stats.valides.parents} students={stats.valides.students} />
        <StatCard title="Prospects en cours" parents={stats.encours.parents} students={stats.encours.students} />
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Prospect</TableHead>
                <TableHead>Enfants</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Date d'ajout</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>{Array.from({ length: 6 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 max-w-[120px]" /></TableCell>
                  ))}</TableRow>
                ))}

              {!isLoading && !filtered.length && (
                <TableRow>
                  <TableCell colSpan={6} className="py-14">
                    <div className="flex flex-col items-center text-center text-muted-foreground">
                      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <Contact className="h-7 w-7" />
                      </span>
                      <p className="text-sm font-medium text-foreground">
                        {view === 'archived'
                          ? 'Aucun prospect archivé.'
                          : count === 0
                            ? 'Aucun prospect pour le moment.'
                            : 'Aucun prospect pour ces critères.'}
                      </p>
                      {canWrite && view === 'active' && count === 0 && (
                        <Button variant="outline" size="sm" className="mt-4" onClick={() => navigate('/prospects/new')}>
                          <Plus className="h-4 w-4" /> Créer le premier
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!isLoading && filtered.map((p) => {
                const name = `${p.lastName} ${p.firstName}`.trim();
                const meta = STATUS_META[p.status] ?? { label: p.status, variant: 'info' };
                return (
                  <TableRow key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => navigate(`/prospects/${p.id}`)}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={name} />
                        <div>
                          <div className="font-medium">{name}</div>
                          {p.phone && <div className="text-xs text-muted-foreground">{p.phone}</div>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {p.students?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {p.students.map((st) => (
                            <span key={st.id} className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-0.5 text-xs">
                              <Users className="h-3 w-3 text-muted-foreground" />
                              {`${st.lastName} ${st.firstName}`.trim()}
                              {st.level?.labelFr && <Badge variant="secondary" className="ml-0.5">{st.level.labelFr}</Badge>}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{SOURCE_LABEL[p.source] ?? p.source}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmt(p.createdAt)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        {p.archivedAt && (
                          <Badge variant="muted" title={p.archiveReason || undefined}>Archivé</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end">
                        <Button variant="ghost" size="icon" title="Ouvrir la fiche"
                          onClick={() => navigate(`/prospects/${p.id}`)}>
                          <Eye className="h-4 w-4 text-primary" />
                        </Button>
                        {canWrite && !p.archivedAt && (
                          <>
                            <Button variant="ghost" size="icon" title="Modifier" onClick={() => setEditing(p)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Archiver" onClick={() => setArchiving(p)}>
                              <Archive className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        {canWrite && p.archivedAt && (
                          <Button
                            variant="ghost" size="icon" title="Restaurer"
                            disabled={restore.isPending}
                            onClick={() => restore.mutate(p.id, {
                              onSuccess: () => toast.success('Prospect restauré'),
                              onError: (e) => toast.error(e.message || 'Échec'),
                            })}
                          >
                            <ArchiveRestore className="h-4 w-4" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button variant="ghost" size="icon" title="Supprimer définitivement"
                            onClick={() => setDeleting(p)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {editing && <EditProspectDialog prospect={editing} onClose={() => setEditing(null)} />}
      {archiving && (
        <ArchiveDialog
          title={`Archiver ${archiving.lastName} ${archiving.firstName}`.trim()}
          busy={archive.isPending}
          onArchive={(reason) => archive.mutateAsync({ id: archiving.id, reason })}
          onClose={() => setArchiving(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          title={`Supprimer ${deleting.lastName} ${deleting.firstName}`.trim()}
          description="Suppression DÉFINITIVE du dossier famille et de ses élèves. Irréversible — impossible dès qu'un élève est passé à la finance."
          busy={del.isPending}
          onDelete={(reason) => del.mutateAsync({ id: deleting.id, reason })}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/**
 * "Modifier" — the parent side of the family file (coordinates, source, note).
 * The children are edited from the fiche, so this dialog stays the parent form.
 */
function EditProspectDialog({ prospect, onClose }) {
  const update = useUpdateProspect();
  const [form, setForm] = useState(() => ({
    lastName: prospect.lastName ?? '',
    firstName: prospect.firstName ?? '',
    phone: prospect.phone ?? '',
    email: prospect.email ?? '',
    address: prospect.address ?? '',
    source: prospect.source ?? 'reco',
    sourceDetail: prospect.sourceDetail ?? '',
    note: prospect.note ?? '',
  }));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.lastName.trim() || !form.firstName.trim()) return toast.error('Nom et prénom requis');
    if (form.source === 'other' && !form.sourceDetail.trim()) {
      return toast.error('Précisez la source « Autre »');
    }
    try {
      await update.mutateAsync({
        id: prospect.id,
        lastName: form.lastName.trim(),
        firstName: form.firstName.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        source: form.source,
        sourceDetail: form.source === 'other' ? form.sourceDetail.trim() : null,
        note: form.note.trim() || null,
      });
      toast.success('Prospect modifié');
      onClose();
    } catch (e) {
      toast.error(e?.message || 'Échec de l’enregistrement');
    }
  };

  return (
    <Dialog open onClose={onClose}>
      <DialogHeader title="Modifier le prospect" description="Parent / responsable du dossier famille." />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Nom"><Input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></FormField>
        <FormField label="Prénom"><Input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></FormField>
        <FormField label="Téléphone"><Input value={form.phone} onChange={(e) => set('phone', e.target.value)} /></FormField>
        <FormField label="Email"><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></FormField>
        <FormField label="Adresse" full><Input value={form.address} onChange={(e) => set('address', e.target.value)} /></FormField>
        <FormField label="Source">
          <Select value={form.source} onChange={(e) => set('source', e.target.value)}>
            {Object.entries(SOURCE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </FormField>
        {form.source === 'other' && (
          <FormField label="Précisez">
            <Input value={form.sourceDetail} onChange={(e) => set('sourceDetail', e.target.value)} />
          </FormField>
        )}
        <FormField label="Note du secrétaire (visible finance)" full>
          <textarea
            className="min-h-[70px] w-full rounded-lg border border-input bg-muted/40 px-3.5 py-2 text-sm focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            value={form.note} onChange={(e) => set('note', e.target.value)}
          />
        </FormField>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={update.isPending}>Annuler</Button>
        <Button onClick={submit} disabled={update.isPending}>
          {update.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function FormField({ label, children, full }) {
  return (
    <div className={`space-y-1 ${full ? 'sm:col-span-2' : ''}`}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
