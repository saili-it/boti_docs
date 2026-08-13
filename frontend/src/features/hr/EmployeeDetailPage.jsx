import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, IdCard, FileText, CalendarClock, GraduationCap, Users, Info,
  Save, AlertTriangle, CircleDot, BookOpen, X, CalendarRange, Wifi, WifiOff, Clock,
  Paperclip,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import SemaineEnseignant from '@/features/schooling/SemaineEnseignant';
import { minutes } from '@boti/core/edt';
import { requiresAvailability } from '@boti/core/hr';
import { unites } from '@/features/schooling/teaching.api';
import { usePostes, useEmployee, useSetMatieres } from './rh.api';
import ContratsTab from './ContratsTab';
import DisponibilitesTab from './DisponibilitesTab';
import EmployeeDocumentsTab from './EmployeeDocumentsTab';
import EmployeePhoto from './EmployeePhoto';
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

// Les initiales ont déménagé dans `EmployeePhoto` : elles y servent de repli
// quand la fiche n'a pas encore de photo, et les deux ne peuvent plus diverger.

/**
 * Les onglets d'une fiche dépendent de QUI elle décrit.
 *
 * Un responsable pédagogique n'a ni matières, ni classes, ni emploi du temps :
 * quatre onglets vides sur six, et l'on cherche lequel porte enfin quelque
 * chose. Ils n'apparaissent que pour un employé de nature « Enseignant ».
 *
 * LES DISPONIBILITÉS VONT PLUS LOIN : elles n'apparaissent que pour un
 * VACATAIRE. Un permanent est là toute la semaine — lui faire déclarer ses
 * heures ne servirait à rien, et le premier créneau saisi le RESTREINDRAIT sans
 * qu'il l'ait voulu, puisque déclarer, c'est restreindre.
 *
 * La condition est `requiresAvailability` — la MÊME fonction qui refuse un
 * vacataire sans disponibilités dans l'emploi du temps. L'onglet apparaît donc
 * exactement quand la donnée devient obligatoire, et les deux ne peuvent pas
 * diverger.
 */
function ongletsDe(employee) {
  const enseignant = employee?.type === 'teacher';
  const vacataire = requiresAvailability(employee?.currentContract);

  return [
    { key: 'infos', label: 'Informations', icon: IdCard },
    // Le DOSSIER vaut pour tout le monde — le CV et la CIN ne sont pas propres
    // aux enseignants. Il vient juste après l'état civil, avant les contrats :
    // c'est ce qu'on réunit en premier à l'embauche.
    { key: 'documents', label: 'Documents', icon: Paperclip },
    { key: 'contrats', label: 'Contrats', icon: FileText },
    ...(enseignant ? [{ key: 'matieres', label: 'Matières', icon: BookOpen }] : []),
    ...(enseignant && vacataire
      ? [{ key: 'dispos', label: 'Disponibilités', icon: CalendarClock }]
      : []),
    ...(enseignant ? [
      { key: 'enseignement', label: 'Enseignement', icon: GraduationCap },
      { key: 'edt', label: 'Emploi du temps', icon: CalendarRange },
    ] : []),
  ];
}

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('employee:write'));
  const canLinkUsers = useAuthStore((s) => s.can('user:write'));
  const [active, setActive] = useState('infos');
  const [accounts, setAccounts] = useState(false);

  const { data: employee, isLoading } = useEmployee(id);

  // Un squelette qui a la forme de la fiche : en-tête, onglets, contenu. Un
  // « Chargement… » sur une ligne fait sauter toute la page à l'arrivée.
  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-32 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-11 w-80 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }
  if (!employee) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
          <IdCard className="h-10 w-10 opacity-40" />
          <p className="text-base font-semibold">Employé introuvable</p>
          <p className="max-w-lg text-sm text-muted-foreground">
            Cette fiche n'existe pas, ou elle appartient à un autre établissement que celui où vous
            travaillez — les dossiers ne traversent pas les établissements.
          </p>
          <Button variant="outline" className="mt-2" onClick={() => navigate('/employees')}>
            <ArrowLeft className="h-4 w-4" /> Revenir à la liste
          </Button>
        </CardContent>
      </Card>
    );
  }

  const current = employee.currentContract;
  const onglets = ongletsDe(employee);
  // Passer un enseignant en administratif, ou terminer un contrat de vacataire,
  // retire des onglets. Rester sur celui qui vient de disparaître afficherait
  // une page blanche.
  const actif = onglets.some((t) => t.key === active) ? active : 'infos';

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/employees')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Tous les employés
          </button>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              {/* La photo remplace les initiales dès qu'il y en a une, et se
                  dépose d'ici : c'est le premier endroit où l'on regarde une
                  fiche, donc le premier où l'absence se remarque. */}
              <EmployeePhoto employee={employee} canWrite={canWrite} size={56} surFond="colore" />
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold leading-tight tracking-tight">
                  {employee.lastName} {employee.firstName}
                </h1>
                <p className="mt-1 text-sm opacity-90">
                  {employee.posteLabel || employee.jobTitle || 'Poste non renseigné'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {/* Le contrat en aplat plein : sans lui, ni paie ni emploi du
                      temps, et c'est le manque qu'on vient vérifier ici. */}
                  {current ? (
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
                      {current.kind === 'vacataire' ? 'Vacataire' : current.kind.toUpperCase()}
                      {current.weeklyHours ? ` · ${current.weeklyHours} h/sem` : ''}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                      <AlertTriangle className="h-3 w-3" /> Aucun contrat en cours
                    </span>
                  )}
                  {(employee.unites ?? []).map((u) => (
                    <span key={u.id} className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">
                      {u.labelFr}
                    </span>
                  ))}
                  {employee.status === 'archived' && (
                    <span className="rounded-full bg-muted-foreground px-2.5 py-0.5 text-xs font-bold text-white">
                      Archivé
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {employee.type === 'teacher' && (
                <button
                  type="button"
                  onClick={() => navigate(`/rh/enseignants/${employee.id}`)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
                >
                  <GraduationCap className="h-4 w-4" /> Fiche enseignant
                </button>
              )}
              {canLinkUsers && (
                <button
                  type="button"
                  onClick={() => setAccounts(true)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
                >
                  <Users className="h-4 w-4" /> Comptes
                  <span className="tabular-nums">({employee._count?.users ?? 0})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {employee.type === 'teacher' && <SyntheseEnseignant employee={employee} />}

      <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-border/60 bg-muted/40 p-1">
        {onglets.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActive(key)}
            className={cn(
              'flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition',
              actif === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {actif === 'infos' && <InfosTab employee={employee} canWrite={canWrite} />}
      {actif === 'documents' && <EmployeeDocumentsTab employee={employee} />}
      {actif === 'contrats' && <ContratsTab employee={employee} />}
      {actif === 'matieres' && <MatieresTab employee={employee} />}
      {actif === 'dispos' && <DisponibilitesTab employee={employee} />}
      {actif === 'enseignement' && <EnseignementTab employee={employee} />}
      {actif === 'edt' && <EdtTab employee={employee} />}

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
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-muted/25 px-5 py-3.5">
        <IdCard className="h-4 w-4" />
        <h2 className="text-base font-semibold">État civil et rattachement</h2>
      </div>
      <CardContent className="space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-2">
          <Champ label="Prénom">
            <Input className="h-11" value={form.firstName ?? ''} onChange={set('firstName')} disabled={!canWrite} />
          </Champ>
          <Champ label="Nom">
            <Input className="h-11" value={form.lastName ?? ''} onChange={set('lastName')} disabled={!canWrite} />
          </Champ>
          <Champ label="Poste">
            <Select className="h-11" value={form.posteId ?? ''} onChange={set('posteId')} disabled={!canWrite}>
              <option value="">— Aucun —</option>
              {postes.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </Champ>
          <Champ label="Nature du poste">
            {/* Dérivée, jamais saisie : faire choisir les deux, c'est accepter
                qu'ils se contredisent — et un professeur rangé en administratif
                ne reçoit jamais de classe. */}
            <div className="flex h-11 items-center gap-2 rounded-lg border border-dashed border-border/60 px-3.5 text-sm text-muted-foreground">
              <CircleDot className="h-3.5 w-3.5 shrink-0" />
              {posteChoisi
                ? { teacher: 'Enseignant', admin: 'Administratif', support: 'Personnel de service', staff: 'Autre' }[posteChoisi.family]
                : 'Déduite du poste choisi'}
            </div>
          </Champ>
          <Champ label="Email">
            <Input className="h-11" value={form.email ?? ''} onChange={set('email')} disabled={!canWrite} />
          </Champ>
          <Champ label="Téléphone">
            <Input className="h-11 tabular-nums" value={form.phone ?? ''} onChange={set('phone')} disabled={!canWrite} />
          </Champ>
          <Champ label="Date d'embauche">
            <Input
              type="date"
              className="h-11 tabular-nums"
              value={form.hireDate ? String(form.hireDate).slice(0, 10) : ''}
              onChange={set('hireDate')}
              disabled={!canWrite}
            />
          </Champ>
        </div>

        {canWrite && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            {/* Dire qu'il reste quelque chose à enregistrer : un bouton éteint
                ne se distingue pas d'un bouton qu'on a déjà cliqué. */}
            {dirty && (
              <span className="mr-auto flex items-center gap-2 text-xs font-medium text-amber-900">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Modifications non enregistrées
              </span>
            )}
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
        <CardContent className="flex flex-col items-center gap-2.5 py-14 text-center">
          <BookOpen className="h-10 w-10 opacity-40" />
          <p className="text-base font-semibold">Aucune unité d'enseignement au référentiel</p>
          <p className="max-w-lg text-sm text-muted-foreground">
            Les matières d'un professeur se choisissent parmi les unités de l'école : tant que le
            référentiel est vide, il n'y a rien à lui attribuer.
          </p>
          <a
            href="/settings/unites"
            className="mt-2 inline-flex h-10 items-center gap-2 rounded-xl border-2 border-input px-5 text-sm font-semibold transition-colors hover:border-primary/40 hover:bg-accent"
          >
            Créer les unités
          </a>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-muted/25 px-5 py-3.5">
        <BookOpen className="h-4 w-4" />
        <h2 className="text-base font-semibold">Matières enseignées</h2>
        {valeur.length > 0 && (
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {valeur.length} sur {toutes.length}
          </span>
        )}
      </div>
      <CardContent className="space-y-4 p-5">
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
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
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
            <Select className="h-11 max-w-xs" value="" onChange={(e) => ajouter(e.target.value)}>
              <option value="">Ajouter une matière…</option>
              {restantes.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
            </Select>
          )}
        </div>

        {!valeur.length && (
          <p className="flex items-start gap-2 rounded-xl bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Sans matière déclarée, cette personne sera proposée pour <strong>toutes</strong> les
              unités. Ne rien savoir de ses matières ne doit pas la rendre inaffectable.
            </span>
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
        <CardContent className="flex flex-col items-center gap-2.5 py-14 text-center">
          <GraduationCap className="h-10 w-10 opacity-40" />
          <p className="text-base font-semibold">Aucune classe affectée</p>
          <p className="max-w-lg text-sm text-muted-foreground">
            Les affectations se saisissent classe par classe, à partir de ce que la maquette de son
            niveau exige — c'est elle qui dit combien d'heures chaque matière pèse.
          </p>
          <Button variant="outline" className="mt-2" onClick={() => navigate('/settings/affectation-prof')}>
            Ouvrir l'affectation des professeurs
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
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

      <Card className={cn(data.depassement && 'border-amber-300 bg-amber-50')}>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span className="text-muted-foreground">
            <strong className="text-foreground tabular-nums">{data.total} h</strong> sur{' '}
            <span className="tabular-nums">{data.classes}</span> classe{data.classes > 1 ? 's' : ''}
            {data.employee?.contractWeeklyHours != null
              && ` — ${data.employee.contractWeeklyHours} h dues au contrat`}
          </span>
          {/* Le dépassement en aplat plein : c'est une heure de plus payée ou un
              professeur en surcharge, jamais un détail. */}
          {data.depassement ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
              <AlertTriangle className="h-3.5 w-3.5" />
              Service dépassé de {Math.round((data.total - data.employee.contractWeeklyHours) * 100) / 100} h
            </span>
          ) : data.restant != null && data.restant > 0 ? (
            <span className="text-muted-foreground tabular-nums">
              {data.restant} h encore disponibles.
            </span>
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
    <div className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:grid-cols-3 sm:divide-x">
      <div className="min-w-0 space-y-1.5">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Users className="h-3.5 w-3.5" /> Classes affectées
        </p>
        {classes.length ? (
          <div className="flex flex-wrap gap-1">
            {classes.map((c) => (
              <span key={c.id} className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium">
                {c.displayName}
              </span>
            ))}
          </div>
        ) : (
          // Un enseignant sans classe ne verra ni appel ni notes : l'aplat
          // ambre le dit, un texte gris se lirait comme « pas encore rempli ».
          <span className="inline-flex rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
            Aucune
          </span>
        )}
      </div>

      <div className="min-w-0 space-y-1.5 sm:pl-4">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5" /> Unités enseignées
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

      <div className="min-w-0 space-y-1.5 sm:pl-4">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> Charge et accès
        </p>
        <p className="text-sm">
          <span className="text-lg font-bold tabular-nums">{data?.total ?? 0} h</span>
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
  const cours = data?.cours ?? [];

  if (!cours.length) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2.5 py-14 text-center">
          <CalendarRange className="h-10 w-10 opacity-40" />
          <p className="text-base font-semibold">Aucun cours posé</p>
          <p className="max-w-lg text-sm text-muted-foreground">
            Cette semaine se déduit des cours placés sur l'emploi du temps des classes : tant
            qu'aucun ne lui est attribué, il n'y a rien à afficher ici.
          </p>
          <Button variant="outline" className="mt-2" onClick={() => navigate('/emploi-du-temps')}>
            Ouvrir l'emploi du temps
          </Button>
        </CardContent>
      </Card>
    );
  }

  const total = cours.reduce((s, c) => s + (minutes(c.endTime) - minutes(c.startTime)), 0);

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <SemaineEnseignant
            canevas={data?.canevas}
            cours={cours}
            disponibilites={data?.disponibilites ?? []}
            disponibilitesRequises={data?.disponibilitesRequises ?? false}
          />
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-sm shadow-sm">
        <span className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-4 w-4" />
          <strong className="text-foreground tabular-nums">
            {Math.round((total / 60) * 100) / 100} h
          </strong>
          posées sur <span className="tabular-nums">{new Set(cours.map((c) => c.classId)).size}</span> classe(s)
        </span>
        <Button variant="outline" size="sm" onClick={() => navigate('/emploi-du-temps')}>
          Modifier dans l'emploi du temps
        </Button>
      </div>
    </div>
  );
}
