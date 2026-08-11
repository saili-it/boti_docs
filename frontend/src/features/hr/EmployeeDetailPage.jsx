import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, IdCard, FileText, CalendarClock, GraduationCap, Users,
  Save, AlertTriangle, CircleDot, BookOpen, X, CalendarRange, Wifi, WifiOff, Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { employeesResource, academicYearsResource } from '@/lib/resources';
import { useServiceEnseignant } from '@/features/schooling/affectation-prof.api';
import { useEdtEnseignant } from '@/features/schooling/edt.api';
import { creneaux, minutes } from '@boti/core/edt';
import { unites } from '@/features/schooling/teaching.api';
import { usePostes, useEmployee, useSetMatieres } from './rh.api';
import ContratsTab from './ContratsTab';
import DisponibilitesTab from './DisponibilitesTab';
import EmployeeAccountsDialog from './EmployeeAccountsDialog';

/**
 * La fiche d'un employé.
 *
 * Elle existe parce qu'un employé n'est plus quatre champs dans un dialogue :
 * il a un poste, une suite de contrats, une semaine de disponibilités et des
 * classes. Tout empiler dans le formulaire de la liste l'aurait rendu
 * illisible, et les disponibilités demandent la place d'une semaine entière.
 *
 * L'onglet « Enseignement » est en LECTURE : les affectations se saisissent
 * dans le référentiel pédagogique, où l'on travaille classe par classe. Deux
 * endroits pour la même écriture, c'est deux écrans à corriger le jour où la
 * règle change ; ici on montre le résultat et on renvoie là-bas.
 */

const TABS = [
  { key: 'infos', label: 'Informations', icon: IdCard },
  { key: 'contrats', label: 'Contrats', icon: FileText },
  { key: 'matieres', label: 'Matières', icon: BookOpen },
  { key: 'dispos', label: 'Disponibilités', icon: CalendarClock },
  { key: 'enseignement', label: 'Enseignement', icon: GraduationCap },
  { key: 'edt', label: 'Emploi du temps', icon: CalendarRange },
];

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('employee:write'));
  const canLinkUsers = useAuthStore((s) => s.can('user:write'));
  const [active, setActive] = useState('infos');
  const [accounts, setAccounts] = useState(false);

  const { data: employee, isLoading } = useEmployee(id);

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!employee) return <p className="text-sm text-muted-foreground">Employé introuvable.</p>;

  const current = employee.currentContract;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" title="Retour" onClick={() => navigate('/employees')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              {employee.lastName} {employee.firstName}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{employee.posteLabel || employee.jobTitle || 'Poste non renseigné'}</span>
              {(employee.unites ?? []).map((u) => (
                <Badge key={u.id} variant="muted">{u.labelFr}</Badge>
              ))}
              {current ? (
                <Badge variant={current.kind === 'vacataire' ? 'secondary' : 'muted'}>
                  {current.kind === 'vacataire' ? 'Vacataire' : current.kind.toUpperCase()}
                  {current.weeklyHours ? ` · ${current.weeklyHours} h/sem` : ''}
                </Badge>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Aucun contrat en cours
                </span>
              )}
              {employee.status === 'archived' && <Badge variant="muted">Archivé</Badge>}
            </div>
          </div>
        </div>
        {canLinkUsers && (
          <Button variant="outline" onClick={() => setAccounts(true)}>
            <Users className="h-4 w-4" /> Comptes ({employee._count?.users ?? 0})
          </Button>
        )}
      </div>

      {employee.type === 'teacher' && <SyntheseEnseignant employee={employee} />}

      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActive(key)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
              active === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {active === 'infos' && <InfosTab employee={employee} canWrite={canWrite} />}
      {active === 'contrats' && <ContratsTab employee={employee} />}
      {active === 'matieres' && <MatieresTab employee={employee} />}
      {active === 'dispos' && <DisponibilitesTab employee={employee} />}
      {active === 'enseignement' && <EnseignementTab employee={employee} />}
      {active === 'edt' && <EdtTab employee={employee} />}

      {accounts && (
        <EmployeeAccountsDialog employee={employee} open onClose={() => setAccounts(false)} />
      )}
    </div>
  );
}

/* ---------------------------------------------------------- informations -- */

function InfosTab({ employee, canWrite }) {
  const update = employeesResource.useUpdate();
  const { data: postesData } = usePostes();
  const postes = postesData?.postes ?? [];

  const [form, setForm] = useState(employee);
  useEffect(() => setForm(employee), [employee]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const dirty = useMemo(
    () => ['firstName', 'lastName', 'email', 'phone', 'posteId', 'hireDate'].some((k) => {
      const a = form[k] ?? '';
      const b = employee[k] ?? '';
      return String(a).slice(0, 10) !== String(b).slice(0, 10);
    }),
    [form, employee]
  );

  const posteChoisi = postes.find((p) => p.id === form.posteId);

  const save = () =>
    update.mutate(
      {
        id: employee.id,
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email || null,
        phone: form.phone || null,
        posteId: form.posteId || null,
        hireDate: form.hireDate ? String(form.hireDate).slice(0, 10) : null,
      },
      {
        onSuccess: () => toast.success('Fiche enregistrée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Champ label="Prénom">
            <Input value={form.firstName ?? ''} onChange={set('firstName')} disabled={!canWrite} />
          </Champ>
          <Champ label="Nom">
            <Input value={form.lastName ?? ''} onChange={set('lastName')} disabled={!canWrite} />
          </Champ>
          <Champ label="Poste">
            <Select value={form.posteId ?? ''} onChange={set('posteId')} disabled={!canWrite}>
              <option value="">— Aucun —</option>
              {postes.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </Champ>
          <Champ label="Nature du poste">
            {/* Dérivée, jamais saisie : faire choisir les deux, c'est accepter
                qu'ils se contredisent — et un professeur rangé en administratif
                ne reçoit jamais de classe. */}
            <div className="flex h-10 items-center gap-2 rounded-md border border-dashed border-border/60 px-3 text-sm text-muted-foreground">
              <CircleDot className="h-3.5 w-3.5" />
              {posteChoisi
                ? { teacher: 'Enseignant', admin: 'Administratif', support: 'Personnel de service', staff: 'Autre' }[posteChoisi.family]
                : 'Déduite du poste choisi'}
            </div>
          </Champ>
          <Champ label="Email">
            <Input value={form.email ?? ''} onChange={set('email')} disabled={!canWrite} />
          </Champ>
          <Champ label="Téléphone">
            <Input value={form.phone ?? ''} onChange={set('phone')} disabled={!canWrite} />
          </Champ>
          <Champ label="Date d'embauche">
            <Input
              type="date"
              value={form.hireDate ? String(form.hireDate).slice(0, 10) : ''}
              onChange={set('hireDate')}
              disabled={!canWrite}
            />
          </Champ>
        </div>

        {canWrite && (
          <div className="flex justify-end">
            <Button onClick={save} disabled={!dirty || update.isPending}>
              <Save className="h-4 w-4" /> {update.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Champ({ label, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------- matières -- */

/**
 * Ce que l'employé enseigne.
 *
 * Sur la PERSONNE et non sur son poste : un titulaire de primaire enseigne
 * l'arabe, les mathématiques et l'activité scientifique, et un poste n'en nomme
 * qu'une. Le poste sème la première quand on le choisit, puis cette liste fait
 * foi — sans quoi changer un poste changerait ce qu'un professeur a le droit
 * d'enseigner.
 *
 * VIDE EST LÉGITIME et veut dire « spécialité inconnue » : l'écran
 * d'affectation le proposera alors pour toutes les unités. C'est délibérément
 * l'inverse du refus par défaut des disponibilités — ne rien savoir des
 * matières de quelqu'un ne doit pas le rendre inaffectable.
 */
function MatieresTab({ employee }) {
  const canWrite = useAuthStore((s) => s.can('employee:write'));
  const { data } = unites.useList();
  const save = useSetMatieres();

  const toutes = data?.unites ?? [];
  const [choisies, setChoisies] = useState(null);
  const courantes = (employee.unites ?? []).map((u) => u.id);
  const valeur = choisies ?? courantes;

  const ajouter = (id) => { if (id && !valeur.includes(id)) setChoisies([...valeur, id]); };
  const retirer = (id) => setChoisies(valeur.filter((x) => x !== id));

  const dirty = choisies != null
    && [...valeur].sort().join('|') !== [...courantes].sort().join('|');

  const restantes = toutes.filter((u) => !valeur.includes(u.id));
  const labelDe = (id) => toutes.find((u) => u.id === id)?.labelFr ?? '—';
  const couleurDe = (id) => toutes.find((u) => u.id === id)?.colorBg;

  const submit = () =>
    save.mutate(
      { employeeId: employee.id, uniteIds: valeur },
      {
        onSuccess: () => { toast.success('Matières enregistrées'); setChoisies(null); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  if (!toutes.length) {
    return (
      <Card>
        <CardContent className="space-y-2 py-10 text-center text-sm text-muted-foreground">
          <p>Aucune unité d'enseignement au référentiel.</p>
          <a href="/settings/unites" className="inline-block text-primary underline">
            Créer les unités
          </a>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-xl text-sm text-muted-foreground">
            Ce que cette personne enseigne. L'écran d'affectation ne la proposera que pour ces
            matières.
          </p>
          {canWrite && (
            <Button onClick={submit} disabled={!dirty || save.isPending}>
              <Save className="h-4 w-4" /> {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          )}
        </div>

        {/* Des puces retirables et une liste pour ajouter — la même mécanique
            que les types d'évaluation d'un niveau. Une liste NATIVE : elle se
            navigue au clavier et s'ouvre correctement sur mobile, deux choses
            qu'un menu sur mesure rate avant d'être fini. */}
        <div className="space-y-2">
          <Label className="text-xs">Matières enseignées</Label>

          <div className="flex flex-wrap items-center gap-1.5">
            {valeur.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1e2a5a] px-2.5 py-1 text-xs font-medium text-white"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ background: couleurDe(id) || 'rgba(255,255,255,.5)' }}
                />
                {labelDe(id)}
                {canWrite && (
                  <button
                    type="button"
                    title="Retirer"
                    onClick={() => retirer(id)}
                    className="opacity-70 transition-opacity hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
            {!valeur.length && (
              <span className="text-xs text-muted-foreground">Aucune matière déclarée.</span>
            )}
          </div>

          {canWrite && !!restantes.length && (
            <Select className="max-w-xs" value="" onChange={(e) => ajouter(e.target.value)}>
              <option value="">Ajouter une matière…</option>
              {restantes.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
            </Select>
          )}
        </div>

        {!valeur.length && (
          <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Sans matière déclarée, cette personne sera proposée pour <strong>toutes</strong> les
            unités. Ne rien savoir de ses matières ne doit pas la rendre inaffectable.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* ---------------------------------------------------------- enseignement -- */

/**
 * Le service de l'employé, en LECTURE.
 *
 * Les affectations se saisissent sur l'écran « Affectation des professeurs »,
 * où l'on travaille classe par classe en partant de sa maquette. Deux endroits
 * pour la même écriture, ce serait deux écrans à corriger le jour où la règle
 * change ; ici on montre le résultat et on renvoie là-bas.
 *
 * Les heures viennent de la MAQUETTE, jamais d'une saisie : le total ne peut
 * donc pas diverger de la répartition officielle du niveau.
 */
function EnseignementTab({ employee }) {
  const navigate = useNavigate();
  const { data: years } = academicYearsResource.useList();
  const year = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const { data } = useServiceEnseignant(
    year ? { employeeId: employee.id, academicYearId: year.id } : undefined
  );

  const rows = data?.lignes ?? [];

  if (!rows.length) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center text-sm text-muted-foreground">
          <p>
            Aucune classe affectée. Les affectations se saisissent classe par classe, à partir de
            ce que la maquette de son niveau exige.
          </p>
          <Button variant="outline" size="sm" onClick={() => navigate('/settings/affectation-prof')}>
            Ouvrir l'affectation des professeurs
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Classe</TableHead>
                <TableHead>Unité</TableHead>
                <TableHead className="text-right">Heures/semaine</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.class?.displayName ?? '—'}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm"
                        style={{ background: a.unite?.colorBg || 'var(--muted)' }}
                      />
                      {a.unite?.labelFr ?? '—'}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{a.heures} h</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span className="text-muted-foreground">
            <strong className="text-foreground tabular-nums">{data.total} h</strong> sur{' '}
            {data.classes} classe{data.classes > 1 ? 's' : ''}
            {data.employee?.contractWeeklyHours != null
              && ` — ${data.employee.contractWeeklyHours} h dues au contrat`}
          </span>
          {data.depassement ? (
            <span className="inline-flex items-center gap-1.5 text-amber-800">
              <AlertTriangle className="h-4 w-4" />
              Service dépassé de {Math.round((data.total - data.employee.contractWeeklyHours) * 100) / 100} h.
            </span>
          ) : data.restant != null && data.restant > 0 ? (
            <span className="text-muted-foreground">{data.restant} h encore disponibles.</span>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------ la synthèse ---- */

/**
 * Ce qu'on vient vérifier en ouvrant la fiche d'un enseignant.
 *
 * Classes, matières, charge, et si son COMPTE sert — quatre réponses qui
 * demandaient jusqu'ici d'ouvrir quatre onglets. La fiche s'ouvrait sur son état
 * civil, qui est la dernière chose qu'on y cherche.
 *
 * La dernière connexion est le chiffre le moins évident et le plus utile : une
 * école qui ouvre trente comptes en septembre reproche à l'outil, en novembre,
 * un silence qui vient de ses propres comptes dormants.
 */
function SyntheseEnseignant({ employee }) {
  const { data: years } = academicYearsResource.useList();
  const year = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const { data } = useServiceEnseignant(
    year ? { employeeId: employee.id, academicYearId: year.id } : undefined
  );

  const classes = [...new Map((data?.lignes ?? []).map((l) => [l.class.id, l.class])).values()];
  const derniere = data?.employee?.derniereConnexion ?? null;
  const comptes = data?.employee?.comptes ?? 0;

  return (
    <div className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:grid-cols-3">
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Classes affectées
        </p>
        {classes.length ? (
          <div className="flex flex-wrap gap-1">
            {classes.map((c) => (
              <span key={c.id} className="rounded-full border px-2 py-0.5 text-[11px] font-medium">
                {c.displayName}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-amber-700">Aucune</p>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Unités enseignées
        </p>
        {(employee.unites ?? []).length ? (
          <div className="flex flex-wrap gap-1">
            {employee.unites.map((u) => (
              <span
                key={u.id}
                className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                style={u.colorBg ? { borderColor: u.colorBg, color: u.colorBg } : undefined}
              >
                {u.labelFr}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Aucune déclarée</p>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Charge et accès
        </p>
        <p className="text-sm">
          <span className="font-semibold tabular-nums">{data?.total ?? 0} h</span>
          {data?.employee?.contractWeeklyHours != null && (
            <span className="text-muted-foreground tabular-nums">
              {' '}/ {data.employee.contractWeeklyHours} h
            </span>
          )}
          {data?.depassement && (
            <span className="ml-1.5 text-xs text-amber-700">dépassé</span>
          )}
        </p>
        <p className="flex items-center gap-1.5 text-xs">
          {!comptes ? (
            <><WifiOff className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Aucun compte</span></>
          ) : derniere ? (
            <><Wifi className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-muted-foreground">
                Vu le {String(derniere).slice(0, 10).split('-').reverse().join('/')}
              </span></>
          ) : (
            <><WifiOff className="h-3.5 w-3.5 text-amber-600" />
              <span className="text-amber-700">Jamais connecté</span></>
          )}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------- l'emploi du temps ---- */

/**
 * La semaine de l'enseignant, toutes classes confondues.
 *
 * C'est la vue qu'il imprime, et celle qui montre le trou de 11 h à 14 h le
 * mardi. Elle se déduit des mêmes cours que la grille d'une classe — aucune
 * donnée en double — et se lit en LECTURE SEULE : on déplace un cours sur
 * l'emploi du temps d'une classe, où l'on voit ce que le déplacement libère.
 */
function EdtTab({ employee }) {
  const navigate = useNavigate();
  const { data: years } = academicYearsResource.useList();
  const year = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const { data } = useEdtEnseignant(
    year ? { employeeId: employee.id, academicYearId: year.id } : undefined
  );

  const canevas = data?.canevas;
  const cours = data?.cours ?? [];
  const grille = useMemo(() => (canevas ? creneaux(canevas) : []), [canevas]);
  const JOURS = [
    { iso: 1, label: 'Lundi' }, { iso: 2, label: 'Mardi' }, { iso: 3, label: 'Mercredi' },
    { iso: 4, label: 'Jeudi' }, { iso: 5, label: 'Vendredi' }, { iso: 6, label: 'Samedi' },
    { iso: 7, label: 'Dimanche' },
  ];
  const jours = JOURS.filter((j) => (canevas?.teachingDays ?? []).includes(j.iso));

  if (!cours.length) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center text-sm text-muted-foreground">
          <p>Aucun cours posé pour cet enseignant.</p>
          <Button variant="outline" size="sm" onClick={() => navigate('/emploi-du-temps')}>
            Ouvrir l'emploi du temps
          </Button>
        </CardContent>
      </Card>
    );
  }

  const debut = grille[0]?.minutes ?? 0;
  const pas = (grille[1]?.minutes ?? debut + 30) - debut;
  const etendue = Math.max(1, (grille.at(-1)?.minutes ?? debut) + pas - debut);
  const pct = (m) => ((m - debut) / etendue) * 100;
  const total = cours.reduce((s, c) => s + (minutes(c.endTime) - minutes(c.startTime)), 0);

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          <div className="flex min-w-[640px] flex-col" style={{ height: 'clamp(380px, 60vh, 760px)' }}>
            <div
              className="grid shrink-0 border-b bg-muted/40"
              style={{ gridTemplateColumns: `48px repeat(${jours.length}, 1fr)` }}
            >
              <div />
              {jours.map((j) => (
                <div key={j.iso} className="border-l px-2 py-2 text-center text-[13px] font-semibold">
                  {j.label}
                </div>
              ))}
            </div>

            <div
              className="grid min-h-0 flex-1 pt-2.5"
              style={{ gridTemplateColumns: `48px repeat(${jours.length}, 1fr)` }}
            >
              <div className="relative">
                {grille.map((cr, i) => (cr.minutes % 60 === 0 ? (
                  <div
                    key={cr.startTime}
                    className={cn(
                      'absolute right-0 w-full pr-2 text-right text-[11px] font-semibold tabular-nums text-muted-foreground',
                      i > 0 && '-translate-y-1/2'
                    )}
                    style={{ top: `${(i / grille.length) * 100}%` }}
                  >
                    {cr.startTime}
                  </div>
                ) : null))}
              </div>

              {jours.map((j, idx) => (
                <div key={j.iso} className={cn('relative border-l', idx % 2 === 1 && 'bg-muted/15')}>
                  {grille.map((cr, i) => (
                    <div
                      key={cr.startTime}
                      className={cn(
                        'absolute inset-x-0',
                        cr.minutes % 60 === 0
                          ? 'border-b border-border/60'
                          : 'border-b border-dashed border-border/25'
                      )}
                      style={{ top: `${(i / grille.length) * 100}%`, height: `${100 / grille.length}%` }}
                    />
                  ))}
                  {cours.filter((c) => c.weekday === j.iso).map((c) => {
                    const h = pct(minutes(c.endTime)) - pct(minutes(c.startTime));
                    return (
                      <div
                        key={c.id}
                        className="absolute inset-x-1 flex flex-col justify-center overflow-hidden rounded-lg px-2 py-1 text-[11px] leading-snug ring-1 ring-white/25"
                        style={{
                          top: `calc(${pct(minutes(c.startTime))}% + 2px)`,
                          height: `calc(${h}% - 4px)`,
                          background: c.unite?.colorBg || '#64748b',
                          color: c.unite?.colorText || '#ffffff',
                        }}
                        title={`${c.unite?.labelFr} · ${c.class?.displayName} · ${c.startTime}–${c.endTime}`}
                      >
                        <p className="truncate font-semibold">{c.unite?.labelFr}</p>
                        {h >= 8 && (
                          <p className="truncate opacity-85">{c.class?.displayName}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-sm shadow-sm">
        <span className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-4 w-4" />
          <strong className="text-foreground tabular-nums">{Math.round((total / 60) * 100) / 100} h</strong>
          posées sur {new Set(cours.map((c) => c.classId)).size} classe(s)
        </span>
        <Button variant="outline" size="sm" onClick={() => navigate('/emploi-du-temps')}>
          Modifier dans l'emploi du temps
        </Button>
      </div>
    </div>
  );
}
