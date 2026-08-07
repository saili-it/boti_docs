import { useMemo, useState } from 'react';
import { BookOpen, UserCheck, Plus, Trash2, X, Search, Save, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { levelsResource, academicYearsResource, classesResource, employeesResource } from '@/lib/resources';
import {
  useSubjects, useCreateSubject, useUpdateSubject, useRemoveSubject,
  useAssignments, useCreateAssignment, useRemoveAssignment,
} from './teaching.api';

/**
 * Référentiel pédagogique — les matières, et qui les enseigne à qui.
 *
 * Deux onglets qui se lisent dans cet ordre : on définit d'abord ce qui
 * s'enseigne, ensuite qui l'enseigne. Le second est celui qui compte pour la
 * suite — c'est de lui que la saisie d'absences tirera les classes qu'un
 * enseignant a le droit d'ouvrir.
 */
const TABS = [
  {
    key: 'matieres',
    label: 'Matières',
    icon: BookOpen,
    hint: "Ce qui s'enseigne, niveau par niveau.",
  },
  {
    key: 'affectations',
    label: 'Service des enseignants',
    icon: UserCheck,
    hint: 'Qui enseigne quoi, à quelle classe.',
  },
];

export default function ReferentielPedagogiquePage() {
  const [active, setActive] = useState('matieres');
  const current = TABS.find((t) => t.key === active) ?? TABS[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Référentiel pédagogique</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{current.hint}</p>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActive(key)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
              active === key
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {active === 'matieres' ? <MatieresTab /> : <AffectationsTab />}
    </div>
  );
}

/* ------------------------------------------------------------- matières -- */

function MatieresTab() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: levels } = levelsResource.useList();
  const [levelId, setLevelId] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // { id?, … } quand le dialogue est ouvert

  const { data, isLoading } = useSubjects({ levelId, q });
  const remove = useRemoveSubject();
  const subjects = data?.subjects ?? [];

  const del = (s) =>
    remove.mutate(s.id, {
      onSuccess: () => toast.success(`« ${s.labelFr} » supprimée`),
      // Le serveur refuse de supprimer une matière enseignée et dit pourquoi :
      // on relaie son message plutôt qu'un « échec » générique.
      onError: (e) => toast.error(e.message || 'Échec de la suppression'),
    });

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <Label className="text-xs">Niveau</Label>
            <Select className="w-auto min-w-44" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              <option value="">Tous les niveaux</option>
              {(levels ?? []).map((l) => (
                <option key={l.id} value={l.id}>{l.labelFr}</option>
              ))}
            </Select>
          </div>
          <div className="min-w-52 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Intitulé ou code…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          {canWrite && (
            <Button onClick={() => setEditing({ levelId: levelId || levels?.[0]?.id || '' })}>
              <Plus className="h-4 w-4" /> Nouvelle matière
            </Button>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !subjects.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <BookOpen className="h-8 w-8" />
            <p>
              {q || levelId
                ? 'Aucune matière ne correspond.'
                : "Aucune matière définie. Commencez par le niveau le plus bas — c'est celui qui sert le plus tôt."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Intitulé</TableHead>
                  <TableHead>Intitulé (arabe)</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Colonne Massar</TableHead>
                  <TableHead className="text-right">Ordre</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjects.map((s) => (
                  <TableRow key={s.id} className={s.isActive ? '' : 'opacity-55'}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {s.level?.labelFr ?? '—'}
                    </TableCell>
                    <TableCell className="font-medium">
                      {s.labelFr}
                      {!s.isActive && <Badge variant="muted" className="ml-2">désactivée</Badge>}
                    </TableCell>
                    <TableCell dir="rtl" className="text-sm">{s.labelAr || '—'}</TableCell>
                    <TableCell>
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{s.code}</code>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {s.labelMassar || <span className="text-amber-600">à renseigner</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{s.order}</TableCell>
                    <TableCell className="text-right">
                      {canWrite && (
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setEditing(s)}>Modifier</Button>
                          <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(s)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Une matière appartient à un niveau : « Éveil scientifique » en primaire et « SVT » au collège
        ne sont pas la même chose. Le <strong>code</strong>, lui, les relie d'un niveau à l'autre — c'est
        sur lui qu'un rapport d'école regroupe l'arabe du CP et celui du CE1.
      </p>

      {editing && <SubjectDialog subject={editing} levels={levels ?? []} onClose={() => setEditing(null)} />}
    </div>
  );
}

function SubjectDialog({ subject, levels, onClose }) {
  const isNew = !subject.id;
  const create = useCreateSubject();
  const update = useUpdateSubject();
  const pending = create.isPending || update.isPending;

  const [form, setForm] = useState({
    levelId: subject.levelId ?? levels[0]?.id ?? '',
    code: subject.code ?? '',
    labelFr: subject.labelFr ?? '',
    labelAr: subject.labelAr ?? '',
    labelMassar: subject.labelMassar ?? '',
    order: subject.order ?? 0,
    isActive: subject.isActive ?? true,
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Le code se déduit de l'intitulé tant qu'on n'y a pas touché : personne n'a
  // envie de taper « mathematiques » à la main, et un code inventé à la volée
  // est un code qui ne se regroupe avec rien.
  const suggest = (labelFr) =>
    labelFr
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);

  const valid = form.levelId && form.labelFr.trim() && /^[a-z0-9][a-z0-9-]*$/.test(form.code);

  const submit = () => {
    const body = {
      code: form.code.trim(),
      labelFr: form.labelFr.trim(),
      labelAr: form.labelAr.trim() || null,
      labelMassar: form.labelMassar.trim() || null,
      order: Number(form.order) || 0,
      isActive: form.isActive,
    };
    const done = {
      onSuccess: () => { toast.success(isNew ? 'Matière créée' : 'Matière enregistrée'); onClose?.(); },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isNew) create.mutate({ ...body, levelId: form.levelId }, done);
    else update.mutate({ id: subject.id, ...body }, done);
  };

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title={isNew ? 'Nouvelle matière' : 'Modifier la matière'}
        description={isNew ? 'Elle appartiendra au niveau choisi.' : subject.level?.labelFr}
      />

      <div className="space-y-3">
        {isNew && (
          <div className="space-y-1">
            <Label className="text-xs">Niveau</Label>
            <Select value={form.levelId} onChange={set('levelId')}>
              {levels.map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Intitulé</Label>
            <Input
              autoFocus
              value={form.labelFr}
              onChange={(e) => {
                const labelFr = e.target.value;
                setForm((f) => ({
                  ...f,
                  labelFr,
                  code: isNew && (!f.code || f.code === suggest(f.labelFr)) ? suggest(labelFr) : f.code,
                }));
              }}
              placeholder="Mathématiques"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Intitulé (arabe)</Label>
            <Input dir="rtl" value={form.labelAr} onChange={set('labelAr')} placeholder="الرياضيات" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Code</Label>
            <Input value={form.code} onChange={set('code')} placeholder="maths" />
            <p className="text-xs text-muted-foreground">
              Minuscules sans accent. C'est lui qui relie la matière d'un niveau à l'autre.
            </p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Ordre d'affichage</Label>
            <Input type="number" min={0} value={form.order} onChange={set('order')} />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Colonne Massar</Label>
          <Input value={form.labelMassar} onChange={set('labelMassar')} placeholder="Optionnel" />
          <p className="text-xs text-muted-foreground">
            Nécessaire à l'export des notes. Peut rester vide tant que les évaluations ne sont pas
            en service.
          </p>
        </div>

        {!isNew && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="h-4 w-4 accent-brand"
            />
            Matière active
          </label>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={pending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!valid || pending}>
          <Save className="h-4 w-4" />
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/* --------------------------------------------------------- affectations -- */

function AffectationsTab() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: years } = academicYearsResource.useList();
  const { data: classes } = classesResource.useList();
  const { data: employees } = employeesResource.useList();

  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [adding, setAdding] = useState(false);

  const yearId = academicYearId || currentYear?.id || '';
  const { data, isLoading } = useAssignments({ academicYearId: yearId, employeeId });
  const remove = useRemoveAssignment();
  const assignments = data?.assignments ?? [];

  // Les classes de l'année regardée : proposer celles d'une autre année
  // produirait une affectation que le serveur refuserait de toute façon.
  const yearClasses = useMemo(
    () => (classes ?? []).filter((c) => !yearId || c.academicYearId === yearId),
    [classes, yearId]
  );

  const del = (a) =>
    remove.mutate(a.id, {
      onSuccess: () => toast.success('Affectation retirée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-auto min-w-36" value={yearId} onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Enseignant</Label>
            <Select className="w-auto min-w-48" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">Tous</option>
              {(employees ?? []).map((e) => (
                <option key={e.id} value={e.id}>{e.lastName} {e.firstName}</option>
              ))}
            </Select>
          </div>
          {canWrite && (
            <Button onClick={() => setAdding(true)} disabled={!yearClasses.length}>
              <Plus className="h-4 w-4" /> Affecter un enseignant
            </Button>
          )}
        </CardContent>
      </Card>

      {!yearClasses.length && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Aucune classe pour cette année scolaire. Créez-en une, ou générez-les depuis
            Planification, avant d'affecter des enseignants.
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !assignments.length ? (
        yearClasses.length > 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
              <UserCheck className="h-8 w-8" />
              <p>Aucune affectation. Personne n'enseigne encore officiellement.</p>
            </CardContent>
          </Card>
        )
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Enseignant</TableHead>
                  <TableHead>Classe</TableHead>
                  <TableHead>Enseigne</TableHead>
                  <TableHead className="text-right">Heures / semaine</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">
                      {a.employee?.lastName} {a.employee?.firstName}
                      {a.employee?.jobTitle && (
                        <div className="text-xs font-normal text-muted-foreground">{a.employee.jobTitle}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {a.class?.displayName ?? '—'}
                      <div className="text-xs text-muted-foreground">{a.class?.level?.labelFr}</div>
                    </TableCell>
                    <TableCell>
                      {a.subject ? (
                        a.subject.labelFr
                      ) : (
                        <Badge variant="secondary">Titulaire — toutes les matières</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {a.weeklyHours != null ? `${a.weeklyHours} h` : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {canWrite && (
                        <Button variant="ghost" size="icon" title="Retirer" onClick={() => del(a)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Ce tableau ne sert pas qu'à s'y retrouver : c'est lui qui décidera quelles classes chaque
        enseignant pourra ouvrir pour faire l'appel. Un enseignant sans affectation n'en ouvrira
        aucune.
      </p>

      {adding && (
        <AssignmentDialog
          classes={yearClasses}
          employees={employees ?? []}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}

function AssignmentDialog({ classes, employees, onClose }) {
  const create = useCreateAssignment();
  const [employeeId, setEmployeeId] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [weeklyHours, setWeeklyHours] = useState('');

  const cls = classes.find((c) => c.id === classId);
  // Les matières du NIVEAU de la classe choisie : le serveur refuse les autres,
  // autant ne pas les proposer.
  const { data: subjectsData } = useSubjects(cls?.levelId ? { levelId: cls.levelId } : undefined);
  const subjects = cls?.levelId ? (subjectsData?.subjects ?? []) : [];

  const valid = employeeId && classId;

  const submit = () =>
    create.mutate(
      {
        employeeId,
        classId,
        subjectId: subjectId || null,
        weeklyHours: weeklyHours ? Number(weeklyHours) : null,
      },
      {
        onSuccess: () => { toast.success('Affectation enregistrée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Affecter un enseignant"
        description="Qui enseigne quoi, à quelle classe."
      />

      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Enseignant</Label>
          <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Choisir…</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.lastName} {e.firstName}</option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Classe</Label>
          <Select
            value={classId}
            onChange={(e) => { setClassId(e.target.value); setSubjectId(''); }}
          >
            <option value="">Choisir…</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.displayName}</option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Matière</Label>
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!classId}>
            <option value="">Titulaire — enseigne toutes les matières</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.labelFr}</option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">
            {!classId
              ? "Choisissez d'abord une classe."
              : subjects.length
                ? 'Laissez vide pour un titulaire de primaire, qui enseigne tout.'
                : "Aucune matière définie pour ce niveau — l'affectation sera celle d'un titulaire."}
          </p>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Heures par semaine</Label>
          <Input
            type="number"
            min={0}
            max={60}
            step="0.5"
            className="w-32"
            value={weeklyHours}
            onChange={(e) => setWeeklyHours(e.target.value)}
            placeholder="Optionnel"
          />
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!valid || create.isPending}>
          <Save className="h-4 w-4" />
          {create.isPending ? 'Enregistrement…' : 'Affecter'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
