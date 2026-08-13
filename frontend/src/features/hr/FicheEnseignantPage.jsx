import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, CalendarRange, Phone, Mail, Briefcase, FileText, Wifi, WifiOff,
  Clock, Users, BookOpen, AlertTriangle, CalendarClock, Printer, GraduationCap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { academicYearsResource } from '@/lib/resources';
import { useServiceEnseignant } from '@/features/schooling/affectation-prof.api';
import { useEdtEnseignant } from '@/features/schooling/edt.api';
import EmployeePhoto from './EmployeePhoto';
import SemaineEnseignant from '@/features/schooling/SemaineEnseignant';
import { useEmployee } from './rh.api';

/**
 * La fiche d'un enseignant.
 *
 * Distincte de la fiche EMPLOYÉ, et pas par goût : celle-ci s'ouvre sur son
 * EMPLOI DU TEMPS, parce que c'est ce qu'on vient voir en cliquant un nom dans
 * la base d'enseignants. La fiche employé s'ouvre sur l'état civil et sert à
 * régler contrat, disponibilités et matières — deux gestes différents, deux
 * écrans.
 *
 * Le lien vers l'autre est en évidence : on arrive souvent ici en cherchant à
 * modifier quelque chose, et rebondir doit coûter un clic.
 *
 * CE QUI N'EST PAS AFFICHÉ : le CIN, l'adresse, le site par défaut, les
 * activités parascolaires, les groupes. Le modèle ne les porte pas — le cadrage
 * des employés s'est délibérément limité à ce dont l'emploi du temps a besoin.
 * Les afficher en « Non défini » donnerait cinq lignes vides qui ressemblent à
 * un défaut de saisie plutôt qu'à un choix.
 */

// Les initiales vivent dans `EmployeePhoto`, où elles servent de repli quand la
// fiche n'a pas de photo. En garder une copie ici les ferait diverger.

const fr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : null);

const KINDS = { cdi: 'CDI', cdd: 'CDD', vacataire: 'Vacataire', stage: 'Stage' };

export default function FicheEnseignantPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const { data: employee, isLoading } = useEmployee(id);
  const { data: service } = useServiceEnseignant(
    yearId ? { employeeId: id, academicYearId: yearId } : undefined
  );
  const { data: edt } = useEdtEnseignant(
    yearId ? { employeeId: id, academicYearId: yearId } : undefined
  );

  // Le squelette a la forme de la fiche : bandeau, synthèse, semaine. La page
  // ne se réorganise donc pas sous les yeux au moment où les données arrivent.
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-44 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-72 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }
  if (!employee) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
          <GraduationCap className="h-10 w-10 opacity-40" />
          <p className="text-base font-semibold">Enseignant introuvable</p>
          <p className="max-w-lg text-sm text-muted-foreground">
            Cette fiche n'existe pas, ou elle appartient à un autre établissement que celui où vous
            travaillez — les dossiers ne traversent pas les établissements.
          </p>
          <Button variant="outline" className="mt-2" onClick={() => navigate('/rh/enseignants')}>
            <ArrowLeft className="h-4 w-4" /> Revenir à la base d'enseignants
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Cette fiche ne parle que d'enseignement. L'ouvrir pour une secrétaire
  // afficherait quatre blocs vides ; on renvoie vers son dossier, où tout ce
  // qui la concerne se trouve.
  if (employee.type !== 'teacher') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
          <GraduationCap className="h-10 w-10 opacity-40" />
          <p className="text-base font-semibold">
            {employee.lastName} {employee.firstName} n'enseigne pas
          </p>
          <p className="max-w-lg text-sm text-muted-foreground">
            Cette fiche ne parle que de classes, de matières et d'heures de cours — pour un poste
            qui n'est pas de nature « Enseignant », elle ne dirait rien d'utile.
          </p>
          <Button variant="outline" className="mt-2" onClick={() => navigate(`/employees/${employee.id}`)}>
            <FileText className="h-4 w-4" /> Ouvrir son dossier
          </Button>
        </CardContent>
      </Card>
    );
  }

  const classes = [...new Map((service?.lignes ?? []).map((l) => [l.class.id, l.class])).values()];
  const cours = edt?.cours ?? [];
  const derniere = service?.employee?.derniereConnexion ?? null;
  const comptes = service?.employee?.comptes ?? 0;
  const contrat = employee.currentContract;

  return (
    <div className="space-y-4">
      {/* -------------------------------------------------------- l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/rh/enseignants')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Base d'enseignants
          </button>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              {/* Même vignette que la fiche employé : c'est la même personne,
                  vue sous l'angle de son enseignement. Deux représentations
                  différentes du même visage feraient douter d'être au bon
                  endroit. En lecture seule ici — la photo se dépose depuis la
                  fiche employé, qui est LE dossier de la personne. */}
              <EmployeePhoto employee={employee} canWrite={false} size={56} surFond="colore" />
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold leading-tight tracking-tight">
                  {employee.lastName} {employee.firstName}
                </h1>
                <p className="mt-1 text-sm opacity-90">
                  {employee.posteLabel || 'Poste non renseigné'}
                </p>
                <p className="mt-1.5 text-sm opacity-90">
                  <strong className="text-base tabular-nums">{service?.total ?? 0} h</strong>
                  {service?.employee?.contractWeeklyHours != null && (
                    <span className="tabular-nums"> / {service.employee.contractWeeklyHours} h</span>
                  )}
                  {' · '}<span className="tabular-nums">{classes.length}</span> classe
                  {classes.length > 1 ? 's' : ''}
                  {' · '}<span className="tabular-nums">{cours.length}</span> cours posé
                  {cours.length > 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* L'année commande les classes, les heures et la semaine : elle
                  se règle donc là où l'on lit ces chiffres. */}
              <select
                value={yearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
              >
                <Printer className="h-4 w-4" /> Imprimer
              </button>
              <button
                type="button"
                onClick={() => navigate(`/employees/${employee.id}`)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-white/90"
              >
                <FileText className="h-4 w-4" /> Dossier complet
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* ------------------------------------------------------ la synthèse */}
      <Card>
        <CardContent className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.9fr)]">
          {/* Identité */}
          <div className="min-w-0 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Coordonnées
            </p>
            <Ligne icone={Phone}>{employee.phone || '—'}</Ligne>
            <Ligne icone={Mail}>{employee.email || '—'}</Ligne>
            <Ligne icone={Briefcase}>
              {contrat
                ? `${KINDS[contrat.kind] ?? contrat.kind}${contrat.weeklyHours ? ` · ${contrat.weeklyHours} h/sem` : ''}`
                : <span className="font-semibold text-amber-700">Aucun contrat en cours</span>}
            </Ligne>
            {employee.hireDate && (
              <Ligne icone={CalendarClock}>Depuis le {fr(employee.hireDate)}</Ligne>
            )}
          </div>

          {/* Ce qu'il enseigne */}
          <div className="min-w-0 space-y-3 lg:border-x lg:px-6">
            <Bloc titre="Classes affectées" icone={Users}>
              {classes.length ? (
                <Puces items={classes.map((c) => ({ id: c.id, label: c.displayName }))} />
              ) : (
                // Sans classe, il ne verra ni appel ni notes : c'est un manque
                // à corriger, pas une case restée vide.
                <span className="inline-flex rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                  Aucune classe affectée
                </span>
              )}
            </Bloc>

            <Bloc titre="Unités enseignées" icone={BookOpen}>
              {(employee.unites ?? []).length ? (
                <Puces items={(employee.unites ?? []).map((u) => ({
                  id: u.id, label: u.labelFr, couleur: u.colorBg,
                }))} />
              ) : (
                <p className="text-xs text-muted-foreground">Aucune matière déclarée</p>
              )}
            </Bloc>
          </div>

          {/* Charge et accès */}
          <div className="min-w-0 space-y-3">
            <Bloc titre="Charge hebdomadaire" icone={Clock}>
              <p className="text-2xl font-bold tabular-nums">
                {service?.total ?? 0} h
                {service?.employee?.contractWeeklyHours != null && (
                  <span className="text-base font-normal text-muted-foreground">
                    {' '}/ {service.employee.contractWeeklyHours} h
                  </span>
                )}
              </p>
              {service?.depassement ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                  <AlertTriangle className="h-3 w-3" /> Service dépassé
                </span>
              ) : service?.restant != null && service.restant > 0 ? (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {service.restant} h encore disponibles
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground tabular-nums">
                {cours.length} cours sur {new Set(cours.map((c) => c.classId)).size} classe(s)
              </p>
            </Bloc>

            {/* Un compte jamais utilisé explique la moitié des « votre outil ne
                marche pas » de novembre : il se lit ici, en couleur. */}
            <Bloc titre="Accès au produit" icone={comptes && derniere ? Wifi : WifiOff}>
              {!comptes ? (
                <span className="inline-flex rounded-full bg-muted-foreground px-2.5 py-0.5 text-xs font-bold text-white">
                  Aucun compte de connexion
                </span>
              ) : derniere ? (
                <p className="text-sm">
                  Dernière connexion le{' '}
                  <span className="font-semibold tabular-nums">{fr(derniere)}</span>
                </p>
              ) : (
                <span className="inline-flex rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                  Compte jamais utilisé
                </span>
              )}
            </Bloc>
          </div>
        </CardContent>
      </Card>

      {/* ------------------------------------------------ l'emploi du temps */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/25 px-4 py-2.5">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <CalendarRange className="h-4 w-4" /> Emploi du temps
          </span>
          <span className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {!!(edt?.disponibilites ?? []).length && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-6 rounded-sm bg-emerald-500/25" />
                heures déclarées disponibles
              </span>
            )}
            <span className="rounded-full bg-muted px-2.5 py-0.5 font-semibold">lecture seule</span>
          </span>
        </div>
        <CardContent className="p-0">
          {!cours.length ? (
            <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
              <CalendarRange className="h-10 w-10 opacity-40" />
              <p className="text-base font-semibold">Aucun cours posé cette année</p>
              <p className="max-w-lg text-sm text-muted-foreground">
                Cette semaine se déduit des cours placés sur l'emploi du temps des classes : tant
                qu'aucun ne lui est attribué, il n'y a rien à afficher.
              </p>
              <Button variant="outline" className="mt-2" onClick={() => navigate('/emploi-du-temps')}>
                Ouvrir l'emploi du temps
              </Button>
            </div>
          ) : (
            <SemaineEnseignant
              canevas={edt?.canevas}
              cours={cours}
              disponibilites={edt?.disponibilites ?? []}
              disponibilitesRequises={edt?.disponibilitesRequises ?? false}
              hauteur="58vh"
            />
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Un cours se déplace depuis l'emploi du temps d'une <strong>classe</strong>, où l'on voit ce
        que le déplacement libère et ce qu'il bouscule. Ici on ne verrait qu'un côté du problème.
      </p>
    </div>
  );
}

function Ligne({ icone: Icone, children }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Icone className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </p>
  );
}

function Bloc({ titre, icone: Icone, children }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <Icone className="h-3.5 w-3.5" /> {titre}
      </p>
      {children}
    </div>
  );
}

function Puces({ items }) {
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((it) => (
        <span
          key={it.id}
          className={cn('rounded-full border px-2.5 py-0.5 text-xs font-medium')}
          style={it.couleur ? { borderColor: it.couleur, color: it.couleur } : undefined}
        >
          {it.label}
        </span>
      ))}
    </div>
  );
}
