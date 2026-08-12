import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Plus, Pencil, Trash2, Search, Users, GraduationCap, ChevronDown, Printer, FolderX,
  UserX, AlertTriangle, Check,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import PerimetreNote from '@/components/PerimetreNote';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { selectableYears, cn } from '@/lib/utils';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import {
  classesResource,
  levelsResource,
  academicYearsResource,
  sitesResource,
} from '@/lib/resources';
import { DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import { useDeleteClass } from './classes.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Les classes de l'établissement.
 *
 * ------------------------------------------------------------------------
 * CE QU'ON VIENT CHERCHER : LA CLASSE QUE PERSONNE N'A REMPLIE.
 * ------------------------------------------------------------------------
 *
 * En septembre, cet écran ne sert pas à admirer douze cartes identiques : il
 * sert à repérer celle dont l'effectif est resté à zéro, et celle qui a débordé
 * de sa capacité. Les deux portent donc un APLAT de couleur pleine, à la place
 * du gros chiffre — un trou doit se voir sans compter les cartes.
 *
 * Les filtres vivent dans le bandeau parce qu'ils déterminent les chiffres
 * annoncés juste au-dessus : « 2 classes sans élève » ne veut rien dire si l'on
 * ne sait pas sur quelle année ni quel site il est compté.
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
  const [editing, setEditing] = useState(null); // 'new' | class row | null
  const [emptyOpen, setEmptyOpen] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const deleteCls = useDeleteClass();

  useEffect(() => {
    if (!academicYearId && years?.length) {
      setAcademicYearId(years.find((y) => y.isCurrent)?.id ?? '');
    }
  }, [years, academicYearId]);

  const { data: classes, isLoading } = classesResource.useList({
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

  // Le compte annoncé dans le bandeau porte sur CE QUI EST AFFICHÉ : compter
  // sur la liste entière contredirait la grille qu'on a sous les yeux.
  const bilan = useMemo(() => {
    const total = filtered.reduce((n, c) => n + (c.stats?.total ?? 0), 0);
    const vides = filtered.filter((c) => (c.stats?.total ?? 0) === 0).length;
    return { classes: filtered.length, eleves: total, vides, pourvues: filtered.length - vides };
  }, [filtered]);

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <GraduationCap className="h-4 w-4" /> Classes
              </p>
              <h1 className="mt-1 truncate text-2xl font-bold leading-tight tracking-tight">
                {currentYearLabel ?? 'Toutes les années'}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {isLoading ? (
                  'Lecture des classes…'
                ) : !bilan.classes ? (
                  'Aucune classe pour ces filtres'
                ) : bilan.vides > 0 ? (
                  <>
                    <strong className="text-base tabular-nums">{bilan.vides}</strong> classe
                    {bilan.vides > 1 ? 's' : ''} sans aucun élève sur {bilan.classes}
                  </>
                ) : (
                  <>
                    {bilan.classes} classe{bilan.classes > 1 ? 's' : ''} ·{' '}
                    <strong className="tabular-nums">{bilan.eleves}</strong> élève
                    {bilan.eleves > 1 ? 's' : ''} affecté{bilan.eleves > 1 ? 's' : ''}
                  </>
                )}
              </p>
            </div>

            {/* Les filtres décident de tout ce qui suit — y compris des chiffres
                affichés ci-dessus. Ils sont donc dans le bandeau, avec eux. */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Année scolaire"
                value={academicYearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                <option value="">Toutes les années</option>
                {(years || []).map((y) => (
                  <option key={y.id} value={y.id}>{y.label}</option>
                ))}
              </select>
              <select
                aria-label="Niveau"
                value={levelId}
                onChange={(e) => setLevelId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                <option value="">Tous les niveaux</option>
                {(levels || []).map((l) => (
                  <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>
                ))}
              </select>
              <select
                aria-label="Site"
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                <option value="">Tous les sites</option>
                {(sites || []).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Combien de classes ont au moins un élève : l'avancement de
              l'affectation de rentrée, lisible sans lire un mot. */}
          {bilan.classes > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.round((bilan.pourvues / bilan.classes) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {bilan.pourvues}/{bilan.classes}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* ==================================================== la barre d'outils */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-11 pl-9"
            placeholder="Chercher une classe, un niveau, un site…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {canWrite && (
            <Button className="h-11" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> Nouvelle classe
            </Button>
          )}
          <ActionsMenu
            onEmptyClasses={() => setEmptyOpen(true)}
            onPrint={() => window.print()}
          />
        </div>
      </div>

      {/* ==================================================== la grille */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !filtered.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <GraduationCap className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucune classe pour ces filtres</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Une classe appartient à une année, un niveau et un site : l'un des trois filtres
              ci-dessus exclut peut-être celles que vous cherchez.
            </p>
            <PerimetreNote vide />
            {canWrite && (
              <Button variant="outline" onClick={() => setEditing('new')}>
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
              onOpen={() => navigate(`/classes/${cls.id}`)}
              onEdit={() => setEditing(cls)}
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
          onClose={() => setEmptyOpen(false)}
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
      <Button variant="outline" className="h-11" onClick={() => setOpen((o) => !o)}>
        Actions <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </Button>
      {open && (
        <div className="absolute right-0 z-20 mt-1.5 w-64 overflow-hidden rounded-2xl border bg-card shadow-lg">
          <button
            type="button"
            className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-muted"
            onClick={() => pick(onEmptyClasses)}
          >
            <FolderX className="h-4 w-4 text-muted-foreground" /> Classes non affectées
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2.5 border-t px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-muted"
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
function EmptyClassesDialog({ classes, onOpenClass, onClose }) {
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

      <div className="max-h-96 overflow-auto rounded-xl border">
        {!empty.length ? (
          <p className="flex flex-col items-center gap-2 p-10 text-center text-sm text-muted-foreground">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-600 text-white">
              <Check className="h-5 w-5" strokeWidth={3} />
            </span>
            Toutes les classes ont au moins un élève.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Classe</TableHead>
                <TableHead>Niveau</TableHead>
                <TableHead>Site</TableHead>
                <TableHead className="text-right">Capacité</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {empty.map((c) => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer hover:bg-muted/40"
                  onClick={() => onOpenClass(c.id)}
                >
                  <TableCell className="font-semibold">{c.displayName}</TableCell>
                  <TableCell>{c.level?.labelFr ?? '—'}</TableCell>
                  <TableCell>{c.site?.name ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.capacity}</TableCell>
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

/**
 * Une classe, et son effectif.
 *
 * L'effectif est le seul chiffre de la carte, comparé à la capacité : « 24/30 »
 * dit d'un coup s'il reste de la place, ce que « 24 » seul ne dit pas. Zéro
 * élève et dépassement de capacité prennent la place de ce chiffre par un aplat
 * plein — ce sont les deux seules situations qui demandent une décision.
 */
function ClassCard({ cls, canWrite, canDelete, onOpen, onEdit, onDelete }) {
  const s = cls.stats ?? { total: 0, male: 0, female: 0 };
  const total = s.total || 0;
  const inconnus = s.unknown ?? 0;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);
  const capacite = Number(cls.capacity) || 0;
  const deborde = capacite > 0 && total > capacite;

  return (
    <Card
      className="cursor-pointer overflow-hidden border shadow-sm transition hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md"
      onClick={onOpen}
    >
      <CardContent className="space-y-3.5 p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate text-lg font-bold leading-tight">{cls.displayName}</h3>
          <div className="flex shrink-0 gap-1" onClick={(e) => e.stopPropagation()}>
            {canWrite && (
              <Button variant="ghost" size="icon" title="Modifier" onClick={onEdit}>
                <Pencil className="h-4 w-4" />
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
          {cls.academicYear?.label && <Badge variant="outline">{cls.academicYear.label}</Badge>}
        </div>

        {/* Une classe vide n'est pas « 0 élève » : c'est un travail qui reste. */}
        {total === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl bg-amber-500 px-4 py-3.5 text-sm font-bold text-white">
            <UserX className="h-5 w-5 shrink-0" />
            Aucun élève affecté
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-2 rounded-xl bg-muted/50 px-4 py-3">
              <span className="flex items-baseline gap-1">
                <span className="text-3xl font-bold leading-none tabular-nums">{total}</span>
                {capacite > 0 && (
                  <span className="text-sm font-medium tabular-nums text-muted-foreground">
                    / {capacite}
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Users className="h-3.5 w-3.5" /> Élèves
              </span>
            </div>

            {deborde && (
              <div className="flex items-center gap-2 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {total - capacite} élève{total - capacite > 1 ? 's' : ''} au-delà de la capacité
              </div>
            )}

            {/* La répartition filles / garçons : une barre fine et sa légende.
                Écrire les pourcentages DANS la barre les rendait illisibles dès
                qu'une classe penchait d'un côté. */}
            <div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="bg-rose-500" style={{ width: `${pct(s.female)}%` }} />
                <div className="bg-primary" style={{ width: `${pct(s.male)}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  <span className="font-semibold tabular-nums">{s.female}</span>
                  <span className="text-muted-foreground">filles · {pct(s.female)}%</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  <span className="font-semibold tabular-nums">{s.male}</span>
                  <span className="text-muted-foreground">garçons · {pct(s.male)}%</span>
                </span>
                {inconnus > 0 && (
                  <span className="flex items-center gap-1.5 text-amber-700">
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
                    <span className="font-semibold tabular-nums">{inconnus}</span> sans genre
                  </span>
                )}
              </div>
            </div>
          </>
        )}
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

      <div className="space-y-3.5">
        <Row label="Titre">
          <Input className="h-11" value={form.displayName} onChange={(e) => set('displayName', e.target.value)}
            placeholder="Ecrivez un titre ici …" />
        </Row>
        <Row label="Massar Titre">
          <Input className="h-11" value={form.masarTitle} onChange={(e) => set('masarTitle', e.target.value)}
            placeholder="Ecrivez un titre ici …" />
        </Row>
        <Row label="Section">
          <Input className="h-11" value={form.section} onChange={(e) => set('section', e.target.value)}
            placeholder="RED, WHITE…" />
        </Row>
        <Row label="Niveau">
          <Select className="h-11" value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
            <option value="">— Choisir —</option>
            {(levels || []).map((l) => (
              <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>
            ))}
          </Select>
        </Row>
        <Row label="Promotion">
          <Select className="h-11" value={form.academicYearId} onChange={(e) => set('academicYearId', e.target.value)}>
            <option value="">— Choisir —</option>
            {selectableYears(years, form.academicYearId).map((y) => (
              <option key={y.id} value={y.id}>{y.label}</option>
            ))}
          </Select>
        </Row>
        <Row label="Site">
          <Select className="h-11" value={form.siteId} onChange={(e) => set('siteId', e.target.value)}>
            <option value="">— Aucun —</option>
            {(sites || []).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
        </Row>
        <Row label="Capacité">
          <Input className="h-11 tabular-nums" type="number" min={1} value={form.capacity}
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

/**
 * Une ligne de formulaire — libellé à gauche, champ à droite.
 *
 * La colonne du libellé disparaît sous 640 px : sur un téléphone, un « Massar
 * Titre » comprimé sur trois lignes vole la largeur du champ qu'il annonce.
 */
function Row({ label, children }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-4 sm:items-center sm:gap-3">
      <Label className="sm:text-right">{label}</Label>
      <div className="sm:col-span-3">{children}</div>
    </div>
  );
}
