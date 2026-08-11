import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, CalendarRange, Phone, Mail, Briefcase, FileText, Wifi, WifiOff,
  Clock, Users, BookOpen, AlertTriangle, CalendarClock, Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { academicYearsResource } from '@/lib/resources';
import { useServiceEnseignant } from '@/features/schooling/affectation-prof.api';
import { useEdtEnseignant } from '@/features/schooling/edt.api';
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

const NAVY = '#0f1b3d';

const initiales = (e) =>
  `${(e?.lastName ?? '?')[0] ?? ''}${(e?.firstName ?? '')[0] ?? ''}`.toUpperCase();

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

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!employee) return <p className="text-sm text-muted-foreground">Enseignant introuvable.</p>;

  // Cette fiche ne parle que d'enseignement. L'ouvrir pour une secrétaire
  // afficherait quatre blocs vides ; on renvoie vers son dossier, où tout ce
  // qui la concerne se trouve.
  if (employee.type !== 'teacher') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center text-sm text-muted-foreground">
          <p>
            <strong>{employee.lastName} {employee.firstName}</strong> n'est pas de nature
            « Enseignant » — cette fiche ne dirait rien d'utile.
          </p>
          <Button variant="outline" size="sm" onClick={() => navigate(`/employees/${employee.id}`)}>
            Ouvrir son dossier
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" title="Retour" onClick={() => navigate('/rh/enseignants')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <p className="text-xs text-muted-foreground">
              <button type="button" className="hover:underline" onClick={() => navigate('/rh/enseignants')}>
                Base d'enseignants
              </button>
              {' › '}
            </p>
            <h1 className="text-lg font-bold leading-tight tracking-tight">
              {employee.lastName} {employee.firstName}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Année</Label>
            <Select className="h-9 w-auto min-w-28" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Imprimer
          </Button>
          <Button onClick={() => navigate(`/employees/${employee.id}`)}>
            <FileText className="h-4 w-4" /> Dossier complet
          </Button>
        </div>
      </div>

      {/* ------------------------------------------------------ la synthèse */}
      <Card>
        <CardContent className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.9fr)]">
          {/* Identité */}
          <div className="flex gap-4">
            <span
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white"
              style={{ background: NAVY }}
            >
              {initiales(employee)}
            </span>
            <div className="min-w-0 space-y-1.5">
              <p className="truncate font-semibold">
                {employee.posteLabel || 'Poste non renseigné'}
              </p>
              <Ligne icone={Phone}>{employee.phone || '—'}</Ligne>
              <Ligne icone={Mail}>{employee.email || '—'}</Ligne>
              <Ligne icone={Briefcase}>
                {contrat
                  ? `${KINDS[contrat.kind] ?? contrat.kind}${contrat.weeklyHours ? ` · ${contrat.weeklyHours} h/sem` : ''}`
                  : <span className="text-amber-700">Aucun contrat en cours</span>}
              </Ligne>
              {employee.hireDate && (
                <Ligne icone={CalendarClock}>Depuis le {fr(employee.hireDate)}</Ligne>
              )}
            </div>
          </div>

          {/* Ce qu'il enseigne */}
          <div className="space-y-3 lg:border-x lg:px-6">
            <Bloc titre="Classes affectées" icone={Users}>
              {classes.length ? (
                <Puces items={classes.map((c) => ({ id: c.id, label: c.displayName }))} />
              ) : (
                <p className="text-xs text-amber-700">Aucune classe affectée</p>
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
          <div className="space-y-3">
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
                <p className="flex items-center gap-1.5 text-xs text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Service dépassé
                </p>
              ) : service?.restant != null && service.restant > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {service.restant} h encore disponibles
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {cours.length} cours sur {new Set(cours.map((c) => c.classId)).size} classe(s)
              </p>
            </Bloc>

            <Bloc titre="Accès au produit" icone={comptes && derniere ? Wifi : WifiOff}>
              {!comptes ? (
                <p className="text-xs text-muted-foreground">Aucun compte de connexion</p>
              ) : derniere ? (
                <p className="text-sm">
                  Dernière connexion le{' '}
                  <span className="font-semibold tabular-nums">{fr(derniere)}</span>
                </p>
              ) : (
                <p className="text-sm text-amber-700">Compte jamais utilisé</p>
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
          <span className="flex items-center gap-3 text-xs text-muted-foreground">
            {!!(edt?.disponibilites ?? []).length && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-6 rounded-sm bg-emerald-500/25" />
                heures déclarées disponibles
              </span>
            )}
            <span>lecture seule</span>
          </span>
        </div>
        <CardContent className="p-0">
          {!cours.length ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center text-sm text-muted-foreground">
              <CalendarRange className="h-8 w-8 opacity-40" />
              <p>Aucun cours posé pour cet enseignant.</p>
              <Button variant="outline" size="sm" onClick={() => navigate('/emploi-du-temps')}>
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
