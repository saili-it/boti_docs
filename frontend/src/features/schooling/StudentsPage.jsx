import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Plus, Pencil, Archive, ArchiveRestore, Trash2, Search, ChevronDown, ChevronRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  studentsResource, levelsResource, classesResource,
} from '@/lib/resources';
import { formatDate as fmt } from '@/lib/utils';
import { studentSchema, GENDERS } from './schooling.schemas';
import StudentPhoto from './StudentPhoto';
import DocumentsSection from './DocumentsSection';
import { useArchiveStudent, useRestoreStudent, useDeleteStudent } from './students.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const dateFr = (d) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export default function StudentsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('student:write'));
  const canDelete = useAuthStore((s) => s.can('student:delete'));

  // Filters
  const [tab, setTab] = useState('active'); // active | archived
  const [search, setSearch] = useState('');
  const [levelId, setLevelId] = useState('');
  const [classId, setClassId] = useState('');

  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [docsFor, setDocsFor] = useState(null);

  const { data: levels } = levelsResource.useList();
  const { data: classes } = classesResource.useList();
  const { data: students, isLoading } = studentsResource.useList({
    status: tab,
    levelId: levelId || undefined,
    classId: classId || undefined,
  });
  const restore = useRestoreStudent();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students ?? [];
    return (students ?? []).filter((s) =>
      `${s.firstName} ${s.lastName} ${s.masarCode ?? ''} ${s.inscription?.matricule ?? ''}`
        .toLowerCase().includes(q)
    );
  }, [students, search]);

  const total = students?.length ?? 0;
  const unaffected = (students ?? []).filter((s) => s.unassigned).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Base d’élèves</h1>
        <div className="flex items-center gap-2">
          {canWrite && (
            <Button variant="outline" size="icon" title="Nouvel élève" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" />
            </Button>
          )}
          <StudentsActionsMenu
            tab={tab}
            onTab={setTab}
          />
        </div>
      </div>

      {/* Filter card */}
      <Card>
        <CardContent className="space-y-3 pt-6">
          <p className="text-sm font-semibold">
            {total} élève{total > 1 ? 's' : ''}{' '}
            <span className="font-normal text-muted-foreground">({unaffected} non affecté{unaffected > 1 ? 's' : ''})</span>
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Matricule ou Nom">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-8" placeholder="CIN / Nom" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </Field>
            <Field label="Niveau">
              <Select value={levelId} onChange={(e) => { setLevelId(e.target.value); setClassId(''); }}>
                <option value="">Tous les niveaux</option>
                {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
              </Select>
            </Field>
            <Field label="Classe">
              <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">Toutes les classes</option>
                {(classes || [])
                  .filter((c) => !levelId || (c.level?.id ?? c.levelId) === levelId)
                  .map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
              </Select>
            </Field>
            {(levelId || classId || search) && (
              <div className="flex items-end">
                <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setLevelId(''); setClassId(''); }}>
                  Réinitialiser
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <p className="mb-4 text-sm">
              <span className="font-bold text-primary">{filtered.length}</span> élève{filtered.length > 1 ? 's' : ''} trouvé{filtered.length > 1 ? 's' : ''}.
            </p>

            {!filtered.length ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {tab === 'archived' ? 'Aucun élève archivé.' : 'Aucun élève pour ces filtres.'}
              </p>
            ) : (
              <div className="divide-y">
                {/* Column header */}
                <div className="hidden grid-cols-12 gap-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
                  <div className="col-span-4">Élève</div>
                  <div className="col-span-2 text-center">Nb tuteur</div>
                  <div className="col-span-2 text-center">Groupe</div>
                  <div className="col-span-2 text-center">Date d’inscription</div>
                  <div className="col-span-2 text-right">Actions</div>
                </div>

                {filtered.map((s) => (
                  <StudentRow
                    key={s.id}
                    s={s}
                    tab={tab}
                    canWrite={canWrite}
                    canDelete={canDelete}
                    onOpen={() => navigate(`/students/${s.id}`)}
                    onEdit={() => setEditing(s)}
                    onArchive={() => setArchiving(s)}
                    onRestore={() => restore.mutate(s.id, {
                      onSuccess: () => toast.success('Élève restauré'),
                      onError: (e) => toast.error(e.message || 'Échec'),
                    })}
                    onDelete={() => setDeleting(s)}
                    onDocs={() => setDocsFor(s)}
                  />
                ))}
              </div>
            )}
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

/** A labelled filter field. */
function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

/** One élève row, matching the mockup (avatar + identity + tuteurs + groupe + date + actions). */
function StudentRow({ s, tab, canWrite, canDelete, onOpen, onEdit, onArchive, onRestore, onDelete, onDocs }) {
  const tuteurs = s.parent ? 1 : 0; // placeholder until the Parent/Tuteur module
  return (
    <div className="grid grid-cols-1 items-center gap-3 py-3 md:grid-cols-12">
      {/* Élève */}
      <div className="md:col-span-4">
        <div className="flex items-start gap-3">
          <div onClick={(e) => e.stopPropagation()}>
            <StudentPhoto student={s} canWrite={canWrite} size={44} />
          </div>
          <div className="min-w-0">
            <div className="font-semibold leading-tight">{s.lastName} {s.firstName}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              {s.needsReinscription && <Badge variant="warning">Réinscription</Badge>}
              {s.unassigned && <Badge variant="muted">non affecté</Badge>}
            </div>
            <div className="text-xs text-muted-foreground">
              {s.current?.levelLabel ?? '—'}{s.current?.academicYear ? ` / ${s.current.academicYear}` : ''}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {s.masarCode || '—'}{s.inscription?.matricule ? ` / ${s.inscription.matricule}` : ''}
            </div>
            {s.documents?.missing > 0 && (
              <button
                type="button"
                className="mt-1"
                onClick={(e) => { e.stopPropagation(); onDocs(); }}
                title={`Documents manquants : ${s.documents.missingNames.join(', ')}`}
              >
                <Badge variant="warning">{s.documents.missing} doc(s) manquant(s)</Badge>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Nb tuteur */}
      <div className="md:col-span-2 md:text-center">
        <Badge variant="secondary">{tuteurs} tuteur{tuteurs > 1 ? 's' : ''}</Badge>
      </div>

      {/* Groupe (classe) */}
      <div className="md:col-span-2 md:text-center">
        {s.current?.className
          ? <Badge variant="outline">{s.current.className}</Badge>
          : <span className="text-xs text-muted-foreground">—</span>}
      </div>

      {/* Date d'inscription */}
      <div className="text-sm text-muted-foreground md:col-span-2 md:text-center">
        {dateFr(s.inscription?.date)}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 md:col-span-2 md:justify-end" onClick={(e) => e.stopPropagation()}>
        <Button size="sm" onClick={onOpen}>
          Fiche élève <ChevronRight className="h-4 w-4" />
        </Button>
        {tab === 'active' ? (
          <>
            {canWrite && <Button variant="ghost" size="icon" title="Modifier" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>}
            {canWrite && <Button variant="ghost" size="icon" title="Archiver" onClick={onArchive}><Archive className="h-4 w-4" /></Button>}
          </>
        ) : (
          canWrite && <Button variant="ghost" size="icon" title="Restaurer" onClick={onRestore}><ArchiveRestore className="h-4 w-4" /></Button>
        )}
        {canDelete && <Button variant="ghost" size="icon" title="Supprimer définitivement" onClick={onDelete}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
      </div>
    </div>
  );
}

/** The "Actions" dropdown (Actifs / Archivés toggle for now). */
function StudentsActionsMenu({ tab, onTab }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const pick = (fn) => { setOpen(false); fn(); };
  return (
    <div className="relative" ref={ref}>
      <Button onClick={() => setOpen((o) => !o)}>
        Actions <ChevronDown className="h-4 w-4" />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-md border bg-background shadow-lg">
            <button className="block w-full px-4 py-2.5 text-left text-sm hover:bg-muted" onClick={() => pick(() => onTab('active'))}>
              Élèves actifs {tab === 'active' && '✓'}
            </button>
            <button className="block w-full px-4 py-2.5 text-left text-sm hover:bg-muted" onClick={() => pick(() => onTab('archived'))}>
              Élèves archivés {tab === 'archived' && '✓'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- documents -- */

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
