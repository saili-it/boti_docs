import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Plus, Search, Users, Contact, Eye, GraduationCap, UserRound, X,
  Pencil, Archive, ArchiveRestore, Trash2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { ArchiveDialog, DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import { formatDate as fmt, cn } from '@/lib/utils';
import { prospectsResource, academicYearsResource, levelsResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import {
  useUpdateProspect, useArchiveProspect, useRestoreProspect, useDeleteProspect,
} from './prospects.api';

const SOURCE_LABEL = { fb: 'Facebook', ig: 'Instagram', google: 'Google', reco: 'Recommandation', preinscription: 'Préinscription', other: 'Autre' };

/**
 * Les trois états d'un dossier famille, en APLAT PLEIN — décision explicite du
 * client : un état se lit sans lire.
 */
const STATUS_META = {
  nouveau: { label: 'Nouveau', ton: 'bg-sky-600' },
  // Des enfants sont partis à la finance, au moins un attend encore — l'état où
  // tombe une famille quand on ajoute un élève à un dossier déjà converti.
  partiel: { label: 'Partiellement converti', ton: 'bg-amber-500' },
  converti: { label: 'Converti', ton: 'bg-emerald-600' },
};

/** Les initiales d'un parent — reconnaître une ligne sans la lire. */
function Avatar({ name }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('');
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
      {initials || <UserRound className="h-4 w-4" />}
    </span>
  );
}

/** Un chiffre de tête : des familles ET des élèves, jamais l'un sans l'autre. */
function StatCard({ title, parents, students, ton }) {
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</p>
        <div className="flex items-center gap-2 text-sm">
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl text-white', ton)}>
            <UserRound className="h-4 w-4" />
          </span>
          <span className="text-xl font-bold tabular-nums">{parents}</span>
          <span className="text-muted-foreground">parent{parents > 1 ? 's' : ''}</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl text-white', ton)}>
            <GraduationCap className="h-4 w-4" />
          </span>
          <span className="text-xl font-bold tabular-nums">{students}</span>
          <span className="text-muted-foreground">élève{students > 1 ? 's' : ''}</span>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Les prospects — les dossiers famille (parent + élèves), la base du CRM.
 *
 * ------------------------------------------------------------------------
 * UNE LIGNE EST UNE FAMILLE, PAS UN ENFANT.
 * ------------------------------------------------------------------------
 *
 * C'est ce que la colonne « Enfants » rend visible : une famille de quatre tient
 * sur une ligne, avec le niveau de chacun. Chercher se fait sur le nom du parent
 * ou son téléphone — c'est ce dont on dispose quand il appelle — d'où un champ
 * de recherche large et haut, au-dessus des filtres qui, eux, servent rarement.
 */
export default function ProspectsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const canDelete = useAuthStore((s) => s.can('enrollment:delete'));

  // Les dossiers archivés ont leur propre vue : ils sont HORS du pipeline, pas
  // un état de celui-ci (la colonne « État » reste nouveau/partiel/converti).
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
    // (le filtre « Année » reste une commande d'interface : les élèves portent
    // bien une année scolaire sur leur fiche, mais pas les lignes de cette
    // liste — on ne restreint donc que par niveau / état / recherche.)
    return list;
  }, [prospects, q, status, levelId, noStudents]);

  /**
   * Les totaux (sur TOUS les prospects, pas sur la vue filtrée).
   *
   * Comptés par ÉLÈVE plutôt que par famille, parce qu'une famille n'est pas
   * tout-ou-rien : ajouter un enfant à un dossier déjà converti laisse cet
   * enfant en attente pendant que sa fratrie est à la finance. Compter des
   * familles entières faisait DISPARAÎTRE cet enfant de « en cours » — le
   * dossier affichait « converti », donc ses quatre élèves passaient pour validés.
   */
  const stats = useMemo(() => {
    const all = prospects || [];
    const students = all.flatMap((p) => p.students ?? []);
    const converted = students.filter((s) => s.inscriptionId);
    const waiting = students.filter((s) => !s.inscriptionId);
    // Une famille est « en cours » tant qu'UN SEUL de ses enfants attend encore.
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
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <Contact className="h-4 w-4" /> CRM — Base de prospects
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {isLoading ? '…' : <span className="tabular-nums">{count}</span>}{' '}
                dossier{count > 1 ? 's' : ''} famille{view === 'archived' ? ' archivé' : ''}
                {view === 'archived' && count > 1 ? 's' : ''}
              </h1>
              {!isLoading && (
                <p className="mt-1.5 text-sm opacity-90">
                  {count === 0
                    ? 'Rien à parcourir pour l’instant.'
                    : <><strong className="text-base tabular-nums">{stats.total.students}</strong>{' '}
                      élève{stats.total.students > 1 ? 's' : ''} au total, dont{' '}
                      <strong className="tabular-nums">{stats.encours.students}</strong> en attente
                      de la finance</>}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Actifs / Archivés est un ÉTAT : les deux restent sous les yeux. */}
              <div className="flex items-center gap-1 rounded-2xl bg-white/15 p-1">
                {[
                  { v: 'active', l: 'Actifs' },
                  { v: 'archived', l: 'Archivés' },
                ].map((t) => (
                  <button
                    key={t.v}
                    type="button"
                    onClick={() => setView(t.v)}
                    className={cn(
                      'rounded-xl px-4 py-2 text-sm font-semibold transition',
                      view === t.v ? 'bg-white text-primary shadow-sm' : 'hover:bg-white/20'
                    )}
                  >
                    {t.l}
                  </button>
                ))}
              </div>
              {canWrite && view === 'active' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/prospects/new')}
                    className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
                  >
                    <Plus className="h-4 w-4" /> Nouveau prospect
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/prospects/new?existing=1')}
                    className="rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
                  >
                    Compte existant
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* ======================================= la recherche, puis les filtres */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-12 pl-11 pr-11 text-base"
              placeholder="Chercher une famille — nom du parent, téléphone…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button
                type="button"
                title="Effacer la recherche"
                onClick={() => setQ('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Select className="h-11 w-40" value={yearId} onChange={(e) => setYearId(e.target.value)}>
              <option value="">Année</option>
              {(years || []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
            <Select className="h-11 w-52" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tous les états</option>
              <option value="nouveau">Nouveau</option>
              <option value="partiel">Partiellement converti</option>
              <option value="converti">Converti</option>
            </Select>
            <Select className="h-11 w-44" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              <option value="">Tous les niveaux</option>
              {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={noStudents}
                onChange={(e) => setNoStudents(e.target.checked)}
              />
              Parents sans élève
            </label>
            {!isLoading && (
              <span className="ml-auto text-sm text-muted-foreground">
                <strong className="text-foreground tabular-nums">{filtered.length}</strong>{' '}
                résultat{filtered.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ======================================================== les chiffres */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard ton="bg-primary" title="Total des prospects" parents={stats.total.parents} students={stats.total.students} />
        <StatCard ton="bg-emerald-600" title="Prospects validés" parents={stats.valides.parents} students={stats.valides.students} />
        <StatCard ton="bg-amber-500" title="Prospects en cours" parents={stats.encours.parents} students={stats.encours.students} />
      </div>

      {/* =========================================================== la table */}
      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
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
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="py-16">
                    <div className="flex flex-col items-center gap-2.5 text-center">
                      <Contact className="h-10 w-10 opacity-40" />
                      <p className="text-base font-semibold">
                        {view === 'archived'
                          ? 'Aucun dossier archivé'
                          : count === 0
                            ? 'Aucun prospect pour le moment'
                            : 'Aucun dossier ne correspond'}
                      </p>
                      {/* Un vide dit POURQUOI il est vide, et quel geste le remplit. */}
                      <p className="max-w-lg text-sm text-muted-foreground">
                        {view === 'archived'
                          ? "On archive un dossier famille abandonné : il quitte le pipeline sans être détruit. Aucun ne l'a encore été."
                          : count === 0
                            ? "Un prospect est un dossier famille : un parent et ses enfants, saisis avant l'inscription. C'est le point d'entrée de tout nouvel élève."
                            : 'La recherche et les quatre filtres se cumulent : il suffit qu’un seul soit trop étroit pour tout masquer.'}
                      </p>
                      {canWrite && view === 'active' && count === 0 && (
                        <Button variant="outline" className="mt-2" onClick={() => navigate('/prospects/new')}>
                          <Plus className="h-4 w-4" /> Créer le premier
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!isLoading && filtered.map((p) => {
                const name = `${p.lastName} ${p.firstName}`.trim();
                const meta = STATUS_META[p.status] ?? { label: p.status, ton: 'bg-slate-500' };
                return (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate(`/prospects/${p.id}`)}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={name} />
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{name}</div>
                          {p.phone && (
                            <div className="truncate text-xs tabular-nums text-muted-foreground">
                              {p.phone}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {p.students?.length ? (
                        // Chaque enfant porte son niveau : c'est ce qui fait
                        // qu'une fratrie se lit sur une seule ligne.
                        <div className="flex flex-wrap gap-1">
                          {p.students.map((st) => (
                            <span
                              key={st.id}
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
                                st.inscriptionId ? 'bg-emerald-600 text-white' : 'bg-muted'
                              )}
                              title={st.inscriptionId ? 'Déjà envoyé à la finance' : 'En attente de validation'}
                            >
                              <Users className="h-3 w-3 opacity-70" />
                              {`${st.lastName} ${st.firstName}`.trim()}
                              {st.level?.labelFr && (
                                <span className="opacity-75">· {st.level.labelFr}</span>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
                          Aucun élève
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{SOURCE_LABEL[p.source] ?? p.source}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">{fmt(p.createdAt)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={cn(
                            'inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white',
                            meta.ton
                          )}
                        >
                          {meta.label}
                        </span>
                        {p.archivedAt && (
                          <span
                            title={p.archiveReason || undefined}
                            className="inline-flex rounded-full bg-slate-500 px-2.5 py-0.5 text-[11px] font-bold text-white"
                          >
                            Archivé
                          </span>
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
 * « Modifier » — le côté PARENT du dossier famille (coordonnées, source, note).
 * Les enfants s'éditent depuis la fiche : ce dialogue reste le formulaire parent.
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
        <FormField label="Nom"><Input className="h-11" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></FormField>
        <FormField label="Prénom"><Input className="h-11" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></FormField>
        <FormField label="Téléphone"><Input className="h-11" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></FormField>
        <FormField label="Email"><Input className="h-11" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></FormField>
        <FormField label="Adresse" full><Input className="h-11" value={form.address} onChange={(e) => set('address', e.target.value)} /></FormField>
        <FormField label="Source">
          <Select className="h-11" value={form.source} onChange={(e) => set('source', e.target.value)}>
            {Object.entries(SOURCE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </FormField>
        {form.source === 'other' && (
          <FormField label="Précisez">
            <Input className="h-11" value={form.sourceDetail} onChange={(e) => set('sourceDetail', e.target.value)} />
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
