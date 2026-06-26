import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Plus, Pencil, Archive, ArchiveRestore, Trash2, Search, FileText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { studentsResource } from '@/lib/resources';
import { formatDate as fmt } from '@/lib/utils';
import { studentSchema, GENDERS } from './schooling.schemas';
import StudentPhoto from './StudentPhoto';
import DocumentsSection from './DocumentsSection';
import { useArchiveStudent, useRestoreStudent, useDeleteStudent } from './students.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const TABS = [
  { value: 'active', label: 'Actifs' },
  { value: 'archived', label: 'Archivés' },
];

export default function StudentsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('student:write'));
  const canDelete = useAuthStore((s) => s.can('student:delete'));
  const [tab, setTab] = useState('active');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // 'new' | student | null
  const [archiving, setArchiving] = useState(null); // student to archive
  const [deleting, setDeleting] = useState(null); // student to delete
  const [docsFor, setDocsFor] = useState(null); // student whose documents to manage

  const { data: students, isLoading } = studentsResource.useList({ status: tab });
  const restore = useRestoreStudent();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students ?? [];
    return (students ?? []).filter((s) =>
      `${s.firstName} ${s.lastName} ${s.masarCode ?? ''}`.toLowerCase().includes(q)
    );
  }, [students, search]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Élèves</h1>
          <p className="text-sm text-muted-foreground">
            Les élèves de l’établissement. L’archivage est réversible (avec motif) ; la suppression est définitive.
          </p>
        </div>
        {canWrite && tab === 'active' && (
          <Button onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> Nouvel élève
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Button key={t.value} variant={tab === t.value ? 'default' : 'outline'} size="sm" onClick={() => setTab(t.value)}>
            {t.label}
          </Button>
        ))}
        <div className="relative ml-auto">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="w-56 pl-8" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !filtered.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {tab === 'archived' ? 'Aucun élève archivé.' : 'Aucun élève.'}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14">Photo</TableHead>
                  <TableHead>Nom</TableHead>
                  <TableHead>Naissance</TableHead>
                  <TableHead>Genre</TableHead>
                  <TableHead>Massar</TableHead>
                  {tab === 'active' && <TableHead>Classe / Niveau</TableHead>}
                  {tab === 'active' && <TableHead>Documents</TableHead>}
                  {tab === 'active' ? <TableHead>Inscriptions</TableHead> : <TableHead>Motif d’archivage</TableHead>}
                  {(canWrite || canDelete) && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((s) => (
                  <TableRow
                    key={s.id}
                    className="cursor-pointer hover:bg-muted/40"
                    onClick={() => navigate(`/students/${s.id}`)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <StudentPhoto student={s} canWrite={canWrite} />
                    </TableCell>
                    <TableCell className="font-medium">{s.lastName} {s.firstName}</TableCell>
                    <TableCell>{fmt(s.dateOfBirth) || '—'}</TableCell>
                    <TableCell>{s.gender || '—'}</TableCell>
                    <TableCell>{s.masarCode || '—'}</TableCell>
                    {tab === 'active' && (
                      <TableCell>
                        {s.current ? (
                          <div className="flex flex-wrap items-center gap-1">
                            {s.current.className
                              ? <Badge variant="secondary">{s.current.className}</Badge>
                              : <span className="text-xs text-muted-foreground">non affecté</span>}
                            {s.current.levelLabel && <Badge variant="muted">{s.current.levelLabel}</Badge>}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    )}
                    {tab === 'active' && (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DocsBadge student={s} onClick={() => setDocsFor(s)} />
                      </TableCell>
                    )}
                    {tab === 'active' ? (
                      <TableCell>
                        {(s._count?.enrollments ?? 0) > 0
                          ? <Badge variant="success">{s._count.enrollments}</Badge>
                          : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                    ) : (
                      <TableCell className="text-sm text-muted-foreground">
                        {s.archiveReason || '—'}{s.archivedAt && <span className="ml-1">({fmt(s.archivedAt)})</span>}
                      </TableCell>
                    )}
                    {(canWrite || canDelete) && (
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {tab === 'active' ? (
                            <>
                              {canWrite && (
                                <Button variant="ghost" size="icon" title="Modifier" onClick={() => setEditing(s)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {canWrite && (
                                <Button variant="ghost" size="icon" title="Archiver" onClick={() => setArchiving(s)}>
                                  <Archive className="h-4 w-4" />
                                </Button>
                              )}
                            </>
                          ) : (
                            canWrite && (
                              <Button
                                variant="ghost" size="icon" title="Restaurer"
                                onClick={() =>
                                  restore.mutate(s.id, {
                                    onSuccess: () => toast.success('Élève restauré'),
                                    onError: (e) => toast.error(e.message || 'Échec'),
                                  })
                                }
                              >
                                <ArchiveRestore className="h-4 w-4" />
                              </Button>
                            )
                          )}
                          {canDelete && (
                            <Button variant="ghost" size="icon" title="Supprimer définitivement" onClick={() => setDeleting(s)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {editing && <StudentDialog student={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {archiving && <ArchiveDialog student={archiving} onClose={() => setArchiving(null)} />}
      {deleting && <DeleteDialog student={deleting} onClose={() => setDeleting(null)} />}
      {docsFor && <StudentDocsDialog student={docsFor} canWrite={canWrite} onClose={() => setDocsFor(null)} />}
    </div>
  );
}

/* --------------------------------------------------------------- documents -- */

/** Compact documents indicator for a student row. */
function DocsBadge({ student, onClick }) {
  const d = student.documents;
  // No inscription / no required docs configured → nothing to track.
  if (!d) return <span className="text-muted-foreground">—</span>;

  const label =
    d.missing > 0
      ? <Badge variant="warning">{d.missing} manquant(s)</Badge>
      : <Badge variant="success">complet</Badge>;

  return (
    <button
      type="button"
      onClick={onClick}
      title={d.missing > 0 ? `Manquants : ${d.missingNames.join(', ')}` : 'Tous les documents requis sont fournis'}
      className="inline-flex items-center gap-1 hover:opacity-80"
    >
      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
      {label}
    </button>
  );
}

/** Manage a student's documents (reuses the dossier checklist via the student). */
function StudentDocsDialog({ student, canWrite, onClose }) {
  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title={`Documents — ${student.lastName} ${student.firstName}`}
        description="Pièces du dossier. Vous pouvez les ajouter maintenant ou plus tard."
      />
      <DocumentsSection studentId={student.id} canWrite={canWrite} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
      </DialogFooter>
    </Dialog>
  );
}

/* ------------------------------------------------------------ create/edit -- */

function StudentDialog({ student, onClose }) {
  const isEdit = Boolean(student);
  const create = studentsResource.useCreate();
  const update = studentsResource.useUpdate();

  const [form, setForm] = useState(() => ({
    firstName: student?.firstName ?? '',
    lastName: student?.lastName ?? '',
    dateOfBirth: fmt(student?.dateOfBirth),
    gender: student?.gender ?? '',
    masarCode: student?.masarCode ?? '',
  }));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    const parsed = studentSchema.safeParse({ ...form, gender: form.gender || undefined });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message || 'Données invalides');
    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      dateOfBirth: form.dateOfBirth,
      gender: form.gender || null,
      masarCode: form.masarCode || null,
    };
    const opts = {
      onSuccess: () => { toast.success(isEdit ? 'Élève mis à jour' : 'Élève créé'); onClose(); },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isEdit) update.mutate({ id: student.id, ...payload }, opts);
    else create.mutate(payload, opts);
  };

  const busy = create.isPending || update.isPending;
  return (
    <Dialog open onClose={onClose}>
      <DialogHeader title={isEdit ? 'Modifier l’élève' : 'Nouvel élève'} />
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1"><Label>Nom</Label><Input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></div>
          <div className="space-y-1"><Label>Prénom</Label><Input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1"><Label>Date de naissance</Label><Input type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} /></div>
          <div className="space-y-1">
            <Label>Genre</Label>
            <Select value={form.gender} onChange={(e) => set('gender', e.target.value)}>
              <option value="">—</option>
              {GENDERS.map((g) => <option key={g} value={g}>{g === 'M' ? 'Garçon' : 'Fille'}</option>)}
            </Select>
          </div>
        </div>
        <div className="space-y-1"><Label>Code Massar</Label><Input value={form.masarCode} onChange={(e) => set('masarCode', e.target.value)} /></div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>Annuler</Button>
        <Button onClick={submit} disabled={busy}>{isEdit ? 'Enregistrer' : 'Créer'}</Button>
      </DialogFooter>
    </Dialog>
  );
}

/* --------------------------------------------------------------- archive --- */

function ArchiveDialog({ student, onClose }) {
  const archive = useArchiveStudent();
  const [reason, setReason] = useState('');

  const submit = () => {
    if (!reason.trim()) return toast.error('Motif requis');
    archive.mutate(
      { id: student.id, reason: reason.trim() },
      {
        onSuccess: () => { toast.success('Élève archivé'); onClose(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  return (
    <Dialog open onClose={onClose}>
      <DialogHeader
        title={`Archiver ${student.lastName} ${student.firstName}`}
        description="L’élève sera masqué des listes actives. Réversible — indiquez le motif."
      />
      <div className="space-y-1">
        <Label>Motif d’archivage *</Label>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Départ, exclusion, transfert…" autoFocus />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={archive.isPending}>Annuler</Button>
        <Button onClick={submit} disabled={archive.isPending}><Archive className="h-4 w-4" /> Archiver</Button>
      </DialogFooter>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- delete --- */

function DeleteDialog({ student, onClose }) {
  const del = useDeleteStudent();
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState('');

  const submit = () => {
    del.mutate(
      { id: student.id, reason: reason.trim() || null },
      {
        onSuccess: () => { toast.success('Élève supprimé définitivement'); onClose(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  return (
    <Dialog open onClose={onClose}>
      <DialogHeader
        title={`Supprimer ${student.lastName} ${student.firstName}`}
        description="Suppression DÉFINITIVE : l’élève et ses inscriptions/notes/présences seront retirés de la base. Irréversible."
      />
      <div className="space-y-3">
        <div className="space-y-1">
          <Label>Motif (audit)</Label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Raison de la suppression…" />
        </div>
        <div className="space-y-1">
          <Label>Tapez SUPPRIMER pour confirmer</Label>
          <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="SUPPRIMER" />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={del.isPending}>Annuler</Button>
        <Button
          variant="destructive"
          disabled={del.isPending || confirm !== 'SUPPRIMER'}
          onClick={submit}
        >
          <Trash2 className="h-4 w-4" /> Supprimer définitivement
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
