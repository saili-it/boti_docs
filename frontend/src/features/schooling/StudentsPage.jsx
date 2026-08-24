import { useMemo, useState } from 'react';
import PerimetreNote from '@/components/PerimetreNote';
import { useNavigate } from 'react-router';
import {
  Plus, Pencil, Archive, ArchiveRestore, Trash2, Search, ChevronRight,
  GraduationCap, Users, SearchX, FileWarning, X,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import ArabicField from '@/components/ui/arabic-field';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  studentsResource, levelsResource, classesResource,
} from '@/lib/resources';
import { formatDate as fmt, cn } from '@/lib/utils';
import { studentSchema, GENDERS } from './schooling.schemas';
import StudentPhoto from './StudentPhoto';
import DocumentsSection from './DocumentsSection';
import { useArchiveStudent, useRestoreStudent, useDeleteStudent } from './students.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * La liste des élèves — un annuaire, pas un tableau de bord.
 *
 * ------------------------------------------------------------------------
 * ON VIENT ICI POUR TROUVER QUELQU'UN, ET RIEN D'AUTRE.
 * ------------------------------------------------------------------------
 *
 * La recherche est donc le champ le plus large et le plus haut de l'écran, pas
 * une case de la même taille que « Niveau ». On tape trois lettres d'un nom au
 * comptoir pendant que le parent attend ; les filtres, eux, servent une fois
 * par mois.
 *
 * ACTIFS / ARCHIVÉS EST UN ÉTAT, PAS UNE ACTION. Ce choix vivait dans un menu
 * « Actions » déroulant : rien à l'écran ne disait lequel des deux on regardait,
 * et « aucun élève archivé » se confondait avec « aucun élève ». Deux onglets
 * visibles dans l'en-tête disent l'état sans qu'on ait à ouvrir quoi que ce soit.
 *
 * LES SIGNAUX SONT EN APLAT PLEIN. « Sans classe », « documents manquants » sont
 * du travail en attente : ils doivent sauter aux yeux sur une liste de trois
 * cents lignes qu'on fait défiler, pas se fondre dans un gris pâle.
 */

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
  const filtreActif = Boolean(levelId || classId || search);
  const archives = tab === 'archived';

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <GraduationCap className="h-4 w-4" /> Élèves
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {isLoading ? '…' : <span className="tabular-nums">{total}</span>}{' '}
                élève{total > 1 ? 's' : ''} {archives ? 'archivé' : 'actif'}{total > 1 ? 's' : ''}
              </h1>
              {!isLoading && (
                <p className="mt-1.5 text-sm opacity-90">
                  {total === 0
                    ? 'Rien à parcourir pour l’instant.'
                    : unaffected > 0
                      ? <><strong className="text-base tabular-nums">{unaffected}</strong> sans
                        classe — à affecter</>
                      : 'Tous sont affectés à une classe'}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Un ÉTAT, pas une action : les deux valeurs restent sous les yeux. */}
              <div className="flex items-center gap-1 rounded-2xl bg-white/15 p-1">
                {[
                  { v: 'active', l: 'Actifs' },
                  { v: 'archived', l: 'Archivés' },
                ].map((t) => (
                  <button
                    key={t.v}
                    type="button"
                    onClick={() => setTab(t.v)}
                    className={cn(
                      'rounded-xl px-4 py-2 text-sm font-semibold transition',
                      tab === t.v ? 'bg-white text-primary shadow-sm' : 'hover:bg-white/20'
                    )}
                  >
                    {t.l}
                  </button>
                ))}
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => navigate('/students/new')}
                  className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
                >
                  <Plus className="h-4 w-4" /> Nouvel élève
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      <PerimetreNote quoi="vos élèves" />

      {/* ======================================= la recherche, puis les filtres */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-12 pl-11 pr-11 text-base"
              placeholder="Chercher un élève — nom, matricule, code Massar…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                title="Effacer la recherche"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <Field label="Niveau">
              <Select
                className="h-11 w-48"
                value={levelId}
                onChange={(e) => { setLevelId(e.target.value); setClassId(''); }}
              >
                <option value="">Tous les niveaux</option>
                {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
              </Select>
            </Field>
            <Field label="Classe">
              <Select className="h-11 w-48" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">Toutes les classes</option>
                {(classes || [])
                  .filter((c) => !levelId || (c.level?.id ?? c.levelId) === levelId)
                  .map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
              </Select>
            </Field>
            {filtreActif && (
              <Button
                variant="outline"
                className="h-11"
                onClick={() => { setSearch(''); setLevelId(''); setClassId(''); }}
              >
                <X className="h-4 w-4" /> Réinitialiser
              </Button>
            )}
            {!isLoading && (
              <span className="ml-auto text-sm text-muted-foreground">
                <strong className="text-foreground tabular-nums">{filtered.length}</strong>{' '}
                résultat{filtered.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ============================================================ la liste */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[92px] animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !filtered.length ? (
        <EtatVide
          icone={filtreActif ? SearchX : Users}
          titre={
            filtreActif
              ? 'Aucun élève ne correspond'
              : archives
                ? 'Aucun élève archivé'
                : 'Aucun élève actif'
          }
          texte={
            filtreActif
              ? 'Les filtres et la recherche se cumulent : il suffit qu’un seul soit trop étroit pour tout masquer. Élargissez-les, ou réinitialisez.'
              : archives
                ? 'On archive un élève qui quitte l’école ; il reste consultable et restaurable. Personne n’a encore été archivé.'
                : 'Un élève apparaît ici une fois son inscription validée et encaissée — ou dès qu’il est créé à la main.'
          }
          action={
            filtreActif ? (
              <Button
                variant="outline"
                onClick={() => { setSearch(''); setLevelId(''); setClassId(''); }}
              >
                Réinitialiser les filtres
              </Button>
            ) : canWrite && !archives ? (
              <Button onClick={() => navigate('/students/new')}>
                <Plus className="h-4 w-4" /> Nouvel élève
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-2.5">
          {/* L'en-tête de colonnes : sur grand écran seulement, sinon la ligne
              se replie et les titres n'ont plus rien à titrer. */}
          <div className="hidden grid-cols-12 gap-3 px-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground lg:grid">
            <div className="col-span-5">Élève</div>
            <div className="col-span-2">Classe</div>
            <div className="col-span-1 text-center">Tuteurs</div>
            <div className="col-span-2">Inscrit le</div>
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

/** Un vide qui dit POURQUOI il est vide, et quel geste le remplit. */
function EtatVide({ icone: Icone, titre, texte, action }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
        <Icone className="h-10 w-10 opacity-40" />
        <p className="text-base font-semibold">{titre}</p>
        <p className="max-w-lg text-sm text-muted-foreground">{texte}</p>
        {action && <div className="mt-2">{action}</div>}
      </CardContent>
    </Card>
  );
}

/**
 * Une ligne d'élève.
 *
 * Toute la ligne ouvre la fiche — c'est le geste qu'on fait dans 95 % des cas,
 * et viser un bouton de 80 pixels au bout d'une ligne large est une taxe
 * inutile. Les boutons d'action arrêtent la propagation : ils font autre chose.
 */
function StudentRow({ s, tab, canWrite, canDelete, onOpen, onEdit, onArchive, onRestore, onDelete, onDocs }) {
  const tuteurs = s.guardianCount ?? (s.parent ? 1 : 0);
  const manquants = s.documents?.missing ?? 0;

  return (
    <div
      onClick={onOpen}
      className="group grid cursor-pointer grid-cols-1 items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm transition hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md lg:grid-cols-12"
    >
      {/* --------------------------------------------------------- l'identité */}
      <div className="flex min-w-0 items-center gap-3 lg:col-span-5">
        <div onClick={(e) => e.stopPropagation()}>
          <StudentPhoto student={s} canWrite={canWrite} size={44} />
        </div>
        <div className="min-w-0">
          {/* Le nom est un vrai bouton : la ligne se clique à la souris, mais on
              doit aussi pouvoir l'atteindre au clavier. */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onOpen(); }}
            className="block max-w-full truncate text-left text-[15px] font-bold leading-tight hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {s.lastName} {s.firstName}
          </button>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">
            {s.current?.levelLabel ?? 'Niveau inconnu'}
            {s.current?.academicYear ? ` · ${s.current.academicYear}` : ''}
          </div>
          <div className="truncate text-[11px] tabular-nums text-muted-foreground/80">
            {s.masarCode || '—'}{s.inscription?.matricule ? ` · ${s.inscription.matricule}` : ''}
          </div>

          {/* Les signaux, en aplat plein : ils doivent se voir en défilant. */}
          {(s.needsReinscription || s.unassigned || manquants > 0) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {s.needsReinscription && <Pastille ton="sky">Réinscription</Pastille>}
              {s.unassigned && <Pastille ton="amber">Sans classe</Pastille>}
              {manquants > 0 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onDocs(); }}
                  title={`Documents manquants : ${s.documents.missingNames.join(', ')}`}
                >
                  <Pastille ton="red">
                    <FileWarning className="h-3 w-3" />
                    {manquants} doc{manquants > 1 ? 's' : ''} manquant{manquants > 1 ? 's' : ''}
                  </Pastille>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------ la classe */}
      <div className="lg:col-span-2">
        {s.current?.className ? (
          <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-bold">
            {s.current.className}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </div>

      {/* ----------------------------------------------------------- les tuteurs */}
      <div className="flex items-center gap-1.5 text-sm lg:col-span-1 lg:justify-center">
        <Users className="h-3.5 w-3.5 text-muted-foreground lg:hidden" />
        <span className={cn('font-semibold tabular-nums', !tuteurs && 'text-amber-600')}>
          {tuteurs}
        </span>
        <span className="text-xs text-muted-foreground lg:hidden">
          tuteur{tuteurs > 1 ? 's' : ''}
        </span>
      </div>

      {/* ------------------------------------------------------------- la date */}
      <div className="text-sm tabular-nums text-muted-foreground lg:col-span-2">
        {dateFr(s.inscription?.date)}
      </div>

      {/* ---------------------------------------------------------- les actions */}
      <div
        className="flex flex-wrap items-center gap-1 lg:col-span-2 lg:justify-end"
        onClick={(e) => e.stopPropagation()}
      >
        {tab === 'active' ? (
          <>
            {canWrite && <Button variant="ghost" size="icon" title="Modifier" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>}
            {canWrite && <Button variant="ghost" size="icon" title="Archiver" onClick={onArchive}><Archive className="h-4 w-4" /></Button>}
          </>
        ) : (
          canWrite && <Button variant="ghost" size="icon" title="Restaurer" onClick={onRestore}><ArchiveRestore className="h-4 w-4" /></Button>
        )}
        {canDelete && <Button variant="ghost" size="icon" title="Supprimer définitivement" onClick={onDelete}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
        <Button variant="ghost" size="icon" title="Ouvrir la fiche élève" onClick={onOpen}>
          <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Button>
      </div>
    </div>
  );
}

/** Un état, en couleur pleine — décision du client : jamais de teinte pâle. */
const TONS = {
  amber: 'bg-amber-500 text-white',
  red: 'bg-red-600 text-white',
  sky: 'bg-sky-600 text-white',
};

function Pastille({ ton = 'amber', children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
        TONS[ton]
      )}
    >
      {children}
    </span>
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
    firstNameAr: student?.firstNameAr ?? '',
    lastNameAr: student?.lastNameAr ?? '',
    dateOfBirth: fmt(student?.dateOfBirth),
    gender: student?.gender ?? '',
    masarCode: student?.masarCode ?? '',
    previousSchool: student?.previousSchool ?? '',
    note: student?.note ?? '',
  }));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    const parsed = studentSchema.safeParse({ ...form, gender: form.gender || undefined });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message || 'Données invalides');
    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      firstNameAr: form.firstNameAr || null,
      lastNameAr: form.lastNameAr || null,
      dateOfBirth: form.dateOfBirth,
      gender: form.gender || null,
      masarCode: form.masarCode || null,
      // La provenance se corrige ICI, et pas seulement à l'admission : c'est
      // elle qui décide si le certificat de radiation est réclamé au dossier.
      previousSchool: form.previousSchool || null,
      note: form.note || null,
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Nom</Label><Input className="h-11" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></div>
          <div className="space-y-1"><Label>Prénom</Label><Input className="h-11" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></div>
        </div>
        {/* Les noms arabes se corrigent d'ici, avec le même clavier qu'à la
            création : sans lui, la case restait vide sur un poste AZERTY et la
            fiche gardait un état civil à moitié rempli. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>الاسم العائلي — Nom en arabe</Label>
            <ArabicField placeholder="الاسم العائلي" value={form.lastNameAr} onChange={(v) => set('lastNameAr', v)} />
          </div>
          <div className="space-y-1">
            <Label>الاسم الشخصي — Prénom en arabe</Label>
            <ArabicField placeholder="الاسم الشخصي" value={form.firstNameAr} onChange={(v) => set('firstNameAr', v)} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Date de naissance</Label><Input className="h-11" type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} /></div>
          <div className="space-y-1">
            <Label>Sexe</Label>
            <Select className="h-11" value={form.gender} onChange={(e) => set('gender', e.target.value)}>
              <option value="">— Choisir —</option>
              {GENDERS.map((g) => <option key={g} value={g}>{g === 'M' ? 'Garçon' : 'Fille'}</option>)}
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Code Massar</Label><Input className="h-11" value={form.masarCode} onChange={(e) => set('masarCode', e.target.value)} /></div>
          <div className="space-y-1">
            <Label>Ancien établissement</Label>
            <Input
              className="h-11"
              placeholder="Vide si jamais scolarisé ailleurs"
              value={form.previousSchool}
              onChange={(e) => set('previousSchool', e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Note</Label>
          <textarea
            className="min-h-[70px] w-full rounded-xl border border-input bg-muted/40 px-3.5 py-2 text-sm transition-colors focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            placeholder="Allergie, garde alternée, consigne de sortie…"
            value={form.note}
            onChange={(e) => set('note', e.target.value)}
          />
        </div>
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
        <Input className="h-11" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Départ, exclusion, transfert…" autoFocus />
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
          <Input className="h-11" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Raison de la suppression…" />
        </div>
        <div className="space-y-1">
          <Label>Tapez SUPPRIMER pour confirmer</Label>
          <Input className="h-11" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="SUPPRIMER" />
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
