import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Plus, Pencil, Trash2, Search, Users, GraduationCap, ChevronDown, Printer, FolderX,
  Archive, ArchiveRestore,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { selectableYears } from '@/lib/utils';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import {
  classesResource,
  levelsResource,
  academicYearsResource,
  sitesResource,
} from '@/lib/resources';
import { ArchiveDialog, DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import { useArchiveClass, useRestoreClass, useDeleteClass } from './classes.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Classes — a filterable grid of clickable class cards. Each card shows the
 * class identity (niveau, site, année) and live stats (total élèves + the
 * filles/garçons split). Clicking a card opens its detail/students page.
 */
export default function ClassesPage() {
  const navigate = useNavigate();
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const canWrite = useAuthStore((s) => s.can('class:write'));
  const canDelete = useAuthStore((s) => s.can('class:delete'));

  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const { data: sites } = sitesResource.useList(
    activeSchoolId ? { schoolId: activeSchoolId } : undefined
  );

  // Default the année filter to the current one once years load.
  const [academicYearId, setAcademicYearId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active'); // 'active' | 'archived'
  const [editing, setEditing] = useState(null); // 'new' | class row | null
  const [emptyOpen, setEmptyOpen] = useState(false);
  const [archiving, setArchiving] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const archiveCls = useArchiveClass();
  const restoreCls = useRestoreClass();
  const deleteCls = useDeleteClass();

  useEffect(() => {
    if (!academicYearId && years?.length) {
      setAcademicYearId(years.find((y) => y.isCurrent)?.id ?? '');
    }
  }, [years, academicYearId]);

  const { data: classes, isLoading } = classesResource.useList({
    status,
    academicYearId: academicYearId || undefined,
    levelId: levelId || undefined,
    siteId: siteId || undefined,
  });

  const currentYearLabel =
    years?.find((y) => y.id === academicYearId)?.label ?? years?.find((y) => y.isCurrent)?.label;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classes ?? [];
    return (classes ?? []).filter((c) =>
      `${c.displayName} ${c.section} ${c.level?.labelFr ?? ''} ${c.site?.name ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [classes, search]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">
          {currentYearLabel ? <>Année <span className="text-foreground">{currentYearLabel}</span></> : ' '}
        </p>
        <div className="flex gap-2">
          <Button variant={status === 'active' ? 'default' : 'outline'} size="sm" onClick={() => setStatus('active')}>Actives</Button>
          <Button variant={status === 'archived' ? 'default' : 'outline'} size="sm" onClick={() => setStatus('archived')}>Archivées</Button>
        </div>
      </div>

      {/* Filters + create */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)} className="w-44">
          <option value="">Toutes les années</option>
          {(years || []).map((y) => (
            <option key={y.id} value={y.id}>{y.label}</option>
          ))}
        </Select>
        <Select value={levelId} onChange={(e) => setLevelId(e.target.value)} className="w-48">
          <option value="">Tous les niveaux</option>
          {(levels || []).map((l) => (
            <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>
          ))}
        </Select>
        <Select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="w-44">
          <option value="">Tous les sites</option>
          {(sites || []).map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </Select>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="w-48 pl-8"
            placeholder="Rechercher…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {canWrite && status === 'active' && (
            <Button variant="outline" size="icon" title="Nouvelle classe" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" />
            </Button>
          )}
          <ActionsMenu
            onEmptyClasses={() => setEmptyOpen(true)}
            onPrint={() => window.print()}
          />
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !filtered.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
            <GraduationCap className="h-8 w-8 opacity-40" />
            <p className="text-sm">Aucune classe pour ces filtres.</p>
            {canWrite && (
              <Button variant="outline" size="sm" onClick={() => setEditing('new')}>
                <Plus className="h-4 w-4" /> Créer une classe
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cls) => (
            <ClassCard
              key={cls.id}
              cls={cls}
              canWrite={canWrite}
              canDelete={canDelete}
              archived={status === 'archived'}
              onOpen={() => navigate(`/classes/${cls.id}`)}
              onEdit={() => setEditing(cls)}
              onArchive={() => setArchiving(cls)}
              onRestore={() =>
                restoreCls.mutate(cls.id, {
                  onSuccess: () => toast.success('Classe restaurée'),
                  onError: (e) => toast.error(e.message || 'Échec'),
                })
              }
              onDelete={() => setDeleting(cls)}
            />
          ))}
        </div>
      )}

      {editing && (
        <ClassDialog
          cls={editing === 'new' ? null : editing}
          levels={levels}
          years={years}
          sites={sites}
          defaultYearId={academicYearId}
          onClose={() => setEditing(null)}
        />
      )}

      {emptyOpen && (
        <EmptyClassesDialog
          classes={classes}
          canWrite={canWrite}
          onOpenClass={(id) => navigate(`/classes/${id}`)}
          onArchive={(cls) => { setEmptyOpen(false); setArchiving(cls); }}
          onClose={() => setEmptyOpen(false)}
        />
      )}

      {archiving && (
        <ArchiveDialog
          title={`Archiver ${archiving.displayName}`}
          busy={archiveCls.isPending}
          onArchive={(reason) => archiveCls.mutateAsync({ id: archiving.id, reason })}
          onClose={() => setArchiving(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          title={`Supprimer ${deleting.displayName}`}
          description="Suppression DÉFINITIVE de la classe (les élèves sont désaffectés, pas supprimés). Irréversible."
          busy={deleteCls.isPending}
          onDelete={(reason) => deleteCls.mutateAsync({ id: deleting.id, reason })}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/** The "Actions" dropdown in the header (matches the mockup). */
function ActionsMenu({ onEmptyClasses, onPrint }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const pick = (fn) => { setOpen(false); fn(); };

  return (
    <div className="relative" ref={ref}>
      <Button onClick={() => setOpen((o) => !o)}>
        Actions <ChevronDown className="h-4 w-4" />
      </Button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-60 overflow-hidden rounded-md border bg-background shadow-lg">
          <button
            type="button"
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-muted"
            onClick={() => pick(onEmptyClasses)}
          >
            <FolderX className="h-4 w-4 text-muted-foreground" /> Classes non affectées
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-muted"
            onClick={() => pick(onPrint)}
          >
            <Printer className="h-4 w-4 text-muted-foreground" /> Imprimer toutes les listes
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * "Classes non affectées" — classes that have NO students (zero active
 * enrollments). Computed from the already-loaded class list (stats.total === 0).
 * Each row links to the class and can be deleted.
 */
function EmptyClassesDialog({ classes, canWrite, onOpenClass, onArchive, onClose }) {
  const empty = useMemo(
    () => (classes || []).filter((c) => (c.stats?.total ?? c._count?.enrollments ?? 0) === 0),
    [classes]
  );

  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title="Classes non affectées"
        description="Les classes qui n’ont encore aucun élève affecté."
      />

      <div className="max-h-96 overflow-y-auto rounded-md border">
        {!empty.length ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Toutes les classes ont au moins un élève. 🎉
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Classe</TableHead>
                <TableHead>Niveau</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Capacité</TableHead>
                {canWrite && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {empty.map((c) => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer hover:bg-muted/40"
                  onClick={() => onOpenClass(c.id)}
                >
                  <TableCell className="font-medium">{c.displayName}</TableCell>
                  <TableCell>{c.level?.labelFr ?? '—'}</TableCell>
                  <TableCell>{c.site?.name ?? '—'}</TableCell>
                  <TableCell>{c.capacity}</TableCell>
                  {canWrite && (
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Archiver la classe vide"
                        onClick={() => onArchive(c)}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
      </DialogFooter>
    </Dialog>
  );
}

/** A single clickable class card with its stats. */
function ClassCard({ cls, canWrite, canDelete, archived, onOpen, onEdit, onArchive, onRestore, onDelete }) {
  const s = cls.stats ?? { total: 0, male: 0, female: 0 };
  const total = s.total || 0;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <Card
      className="cursor-pointer overflow-hidden transition-shadow hover:shadow-md"
      onClick={onOpen}
    >
      <CardContent className="space-y-3 p-5">
        <div className="flex items-start justify-between">
          <h3 className="text-lg font-bold">{cls.displayName}</h3>
          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
            {canWrite && !archived && (
              <>
                <Button variant="ghost" size="icon" title="Modifier" onClick={onEdit}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" title="Archiver" onClick={onArchive}>
                  <Archive className="h-4 w-4" />
                </Button>
              </>
            )}
            {canWrite && archived && (
              <Button variant="ghost" size="icon" title="Restaurer" onClick={onRestore}>
                <ArchiveRestore className="h-4 w-4" />
              </Button>
            )}
            {canDelete && (
              <Button variant="ghost" size="icon" title="Supprimer définitivement" onClick={onDelete}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {cls.level?.labelFr && <Badge variant="secondary">{cls.level.labelFr}</Badge>}
          {cls.site?.name && <Badge variant="muted">{cls.site.name}</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">{cls.academicYear?.label ?? '—'}</p>

        {/* Total élèves */}
        <div className="rounded-md bg-muted/40 py-4 text-center">
          <div className="text-3xl font-bold">{total}</div>
          <div className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
            <Users className="h-3.5 w-3.5" /> Élèves
          </div>
        </div>

        {/* Gender split bar */}
        <div className="flex overflow-hidden rounded-md text-xs font-medium text-white">
          <div
            className="bg-rose-400 px-2 py-1.5 text-center"
            style={{ width: `${total ? pct(s.female) : 50}%` }}
            title={`Filles : ${s.female}`}
          >
            Filles : {pct(s.female)}% — Total : {s.female}
          </div>
          <div
            className="flex-1 bg-primary px-2 py-1.5 text-center"
            title={`Garçons : ${s.male}`}
          >
            Garçons : {pct(s.male)}% — Total : {s.male}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/** Create/edit a class — matches the "Gestion des classes" form layout. */
function ClassDialog({ cls, levels, years, sites, defaultYearId, onClose }) {
  const isEdit = Boolean(cls);
  const create = classesResource.useCreate();
  const update = classesResource.useUpdate();

  const [form, setForm] = useState(() => ({
    displayName: cls?.displayName ?? '',
    masarTitle: cls?.masarTitle ?? '',
    section: cls?.section ?? '',
    levelId: cls?.level?.id ?? cls?.levelId ?? '',
    academicYearId: cls?.academicYear?.id ?? cls?.academicYearId ?? defaultYearId ?? '',
    siteId: cls?.site?.id ?? cls?.siteId ?? '',
    capacity: cls?.capacity ?? 30,
  }));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.displayName.trim()) return toast.error('Titre requis');
    if (!form.section.trim()) return toast.error('Section requise');
    if (!form.levelId) return toast.error('Niveau requis');
    if (!form.academicYearId) return toast.error('Promotion (année) requise');

    const payload = {
      displayName: form.displayName.trim(),
      masarTitle: form.masarTitle.trim() || null,
      section: form.section.trim(),
      levelId: form.levelId,
      academicYearId: form.academicYearId,
      siteId: form.siteId || null,
      capacity: Number(form.capacity) || 30,
    };
    const opts = {
      onSuccess: () => {
        toast.success(isEdit ? 'Classe mise à jour' : 'Classe créée');
        onClose();
      },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isEdit) update.mutate({ id: cls.id, ...payload }, opts);
    else create.mutate(payload, opts);
  };

  const busy = create.isPending || update.isPending;

  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title={`Gestion des classes - ${isEdit ? 'Modifier' : 'Nouvelle classe'}`}
        description="Définissez le titre, le niveau, la promotion et le site de la classe."
      />

      <div className="space-y-4">
        <Row label="Titre">
          <Input value={form.displayName} onChange={(e) => set('displayName', e.target.value)}
            placeholder="Ecrivez un titre ici …" />
        </Row>
        <Row label="Massar Titre">
          <Input value={form.masarTitle} onChange={(e) => set('masarTitle', e.target.value)}
            placeholder="Ecrivez un titre ici …" />
        </Row>
        <Row label="Section">
          <Input value={form.section} onChange={(e) => set('section', e.target.value)}
            placeholder="RED, WHITE…" />
        </Row>
        <Row label="Niveau">
          <Select value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
            <option value="">— Choisir —</option>
            {(levels || []).map((l) => (
              <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>
            ))}
          </Select>
        </Row>
        <Row label="Promotion">
          <Select value={form.academicYearId} onChange={(e) => set('academicYearId', e.target.value)}>
            <option value="">— Choisir —</option>
            {selectableYears(years, form.academicYearId).map((y) => (
              <option key={y.id} value={y.id}>{y.label}</option>
            ))}
          </Select>
        </Row>
        <Row label="Site">
          <Select value={form.siteId} onChange={(e) => set('siteId', e.target.value)}>
            <option value="">— Aucun —</option>
            {(sites || []).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
        </Row>
        <Row label="Capacité">
          <Input type="number" min={1} value={form.capacity}
            onChange={(e) => set('capacity', e.target.value)} />
        </Row>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>Annuler</Button>
        <Button onClick={submit} disabled={busy}>{isEdit ? 'Enregistrer' : 'Créer'}</Button>
      </DialogFooter>
    </Dialog>
  );
}

/** A labelled form row (label left, control right) like the mockup. */
function Row({ label, children }) {
  return (
    <div className="grid grid-cols-4 items-center gap-3">
      <Label className="text-right">{label}</Label>
      <div className="col-span-3">{children}</div>
    </div>
  );
}
