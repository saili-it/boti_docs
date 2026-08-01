import { Link, useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, GraduationCap, FileText, Wallet, User, Users, Percent, RefreshCw,
  Receipt, CalendarClock, IdCard, Cake, Hash, VenusAndMars, TriangleAlert, ArrowRight,
  Check, PackageOpen,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt, cn } from '@/lib/utils';
import StudentPhoto from './StudentPhoto';
import DocumentsSection from './DocumentsSection';
import GuardiansSection from './GuardiansSection';
import SiblingsSection from './SiblingsSection';
import { useStudentDetail } from './students.api';
import { useEcheancier } from '@/features/finance/finance.api';
import { useAuthStore } from '@/stores/auth.store';
import { remiseLabel, appliesToMonthly } from '@/lib/remise';

const genderLabel = (g) => (g === 'M' ? 'Garçon' : g === 'F' ? 'Fille' : '—');
/** Service.frequency — how often the service is billed (see Tarification → Services). */
const FREQUENCY_LABEL = { unique: 'Une fois', mensuel: 'Mensuel', annuel: 'Annuel' };
const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
const enrollStatus = (s) =>
  s === 'active' ? <Badge variant="success">actif</Badge> : <Badge variant="muted">{s}</Badge>;


/**
 * Student profile: who the élève is, what they owe, and their scolarité.
 *
 * The money comes first after the identity. A fiche is opened at the desk with
 * the parent standing there, and "combien reste-t-il ?" is the question asked —
 * it used to be a single grey line at the very bottom showing the facture only,
 * with the monthly scolarité (usually the larger sum by far) absent entirely.
 */
export default function StudentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('student:write'));
  const canFinance = useAuthStore((s) => s.can('finance:read'));
  const { data: student, isLoading, error } = useStudentDetail(id);

  // The monthly scolarité. Lives in finance, so it is only fetched for someone
  // allowed to see it — the fiche itself is open to the scolarité team.
  const inscriptionId = student?.inscription?.id;
  const { data: echeancier } = useEcheancier(canFinance && inscriptionId ? inscriptionId : null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-40 animate-pulse rounded-md bg-muted" />
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  if (error || !student) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate('/students')}>
          <ArrowLeft className="h-4 w-4" /> Retour
        </Button>
        <p className="text-sm text-destructive">{error?.message || 'Élève introuvable.'}</p>
      </div>
    );
  }

  const current =
    student.enrollments?.find((e) => e.status === 'active') ?? student.enrollments?.[0];
  const facture = student.inscription?.facture;
  const remises = student.inscription?.discounts ?? [];

  const services = student.inscription?.services ?? [];
  // What each service was actually billed at, read off the facture lines rather
  // than the grille — the grille can change mid-année, the facture cannot.
  const servicePrice = new Map(
    (facture?.lines ?? [])
      .filter((l) => l.serviceId)
      .map((l) => [l.serviceId, Number(l.amount)])
  );

  const factureReste = facture ? Math.max(0, facture.totalAmount - facture.paidAmount) : 0;
  const scolariteReste = Number(echeancier?.balance ?? 0);
  const nextDue = echeancier?.nextDue ?? null;
  const unassigned = current && !current.class?.displayName;

  return (
    <div className="space-y-6">
      <Button variant="outline" size="sm" onClick={() => navigate('/students')}>
        <ArrowLeft className="h-4 w-4" /> Retour aux élèves
      </Button>

      {/* Identity. Everything needed to be sure it is the right child, in one
          glance: photo, name, matricule, classe/niveau/année. */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-5 p-6">
          <StudentPhoto student={student} canWrite={canWrite} size={96} />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">
                {student.lastName} {student.firstName}
              </h1>
              {student.status === 'active' ? (
                <Badge variant="success">actif</Badge>
              ) : (
                <Badge variant="muted">{student.status}</Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {student.inscription?.matricule && (
                <Badge variant="secondary">{student.inscription.matricule}</Badge>
              )}
              {current?.level?.labelFr && <Badge variant="muted">{current.level.labelFr}</Badge>}
              {current?.class?.displayName ? (
                <Badge variant="secondary">{current.class.displayName}</Badge>
              ) : current ? (
                <Badge variant="warning">non affecté</Badge>
              ) : null}
              {current?.academicYear?.label && (
                <Badge variant="outline">{current.academicYear.label}</Badge>
              )}
            </div>
            <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <Field icon={VenusAndMars} label="Genre" value={genderLabel(student.gender)} />
              <Field icon={Cake} label="Naissance" value={fmt(student.dateOfBirth) || '—'} />
              <Field icon={Hash} label="Massar" value={student.masarCode || '—'} />
            </dl>
          </div>

          {canFinance && student.inscription && (
            <Button
              variant="outline"
              className="ml-auto"
              onClick={() =>
                navigate(`/finance/encaissements?dossier=${student.inscription.id}`)
              }
            >
              <Wallet className="mr-1 h-4 w-4" /> Dossier financier
              <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Not yet in a class — actionable, not a grey word buried in a table. */}
      {unassigned && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>
            Cet élève n'est affecté à aucune classe pour {current.academicYear?.label ?? "l'année"}.
          </span>
          <Link to="/affectation" className="ml-auto font-medium underline">
            Affecter
          </Link>
        </div>
      )}

      {/* What is owed. Two independent streams — the inscription facture and the
          monthly scolarité — which is exactly why showing only the first was
          misleading. */}
      {canFinance && (facture || echeancier) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {facture && (
            <MoneyCard
              icon={Receipt}
              title="Facture d'inscription"
              subtitle={facture.number}
              reste={factureReste}
              paid={Number(facture.paidAmount)}
              total={Number(facture.totalAmount)}
              badge={
                <Badge variant={facture.status === 'signed' ? 'success' : 'warning'}>
                  {facture.status}
                </Badge>
              }
            />
          )}
          {echeancier && (
            <MoneyCard
              icon={CalendarClock}
              title="Scolarité mensuelle"
              subtitle={
                nextDue
                  ? `Prochaine échéance : ${nextDue.label}`
                  : 'Toutes les échéances sont réglées'
              }
              reste={scolariteReste}
              paid={Number(echeancier.paid ?? 0)}
              total={Number(echeancier.total ?? 0)}
              badge={
                echeancier.unpaidCount > 0 ? (
                  <Badge variant="warning">{echeancier.unpaidCount} mois dus</Badge>
                ) : (
                  <Badge variant="success">à jour</Badge>
                )
              }
            />
          )}
        </div>
      )}

      {/* Main column + sidebar: the wide screen stops being one long ribbon. */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Section icon={User} title="Parents / Tuteurs">
            <GuardiansSection studentId={student.id} canWrite={canWrite} />
          </Section>

          <Section icon={GraduationCap} title="Scolarité">
            {!student.enrollments?.length ? (
              <Empty>Aucune inscription en niveau.</Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Année</TableHead>
                    <TableHead>Niveau</TableHead>
                    <TableHead>Classe</TableHead>
                    <TableHead>Statut</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {student.enrollments.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{e.academicYear?.label ?? '—'}</TableCell>
                      <TableCell>{e.level?.labelFr ?? '—'}</TableCell>
                      <TableCell>
                        {e.class?.displayName ?? (
                          <span className="text-muted-foreground">non affecté</span>
                        )}
                      </TableCell>
                      <TableCell>{enrollStatus(e.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>

          {/* The services the élève is signed up for. Their prices come from the
              facture lines — what was actually billed, not what the grille says
              today, so a tarif changed mid-year never rewrites this fiche. */}
          {services.length > 0 && (
            <Section icon={PackageOpen} title="Services souscrits">
              <ul className="grid gap-2 sm:grid-cols-2">
                {services.map((s) => {
                  const price = servicePrice.get(s.service?.id);
                  const monthly = s.service?.frequency === 'mensuel';
                  return (
                    <li key={s.id} className="rounded-lg border p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">
                          {s.service?.name ?? 'Service'}
                        </span>
                        {price != null && (
                          <span className="shrink-0 text-sm font-semibold">
                            {money(price)}
                            {monthly && (
                              <span className="text-xs font-normal text-muted-foreground">
                                {' '}/ mois
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant={s.obligatoire ? 'secondary' : 'muted'}>
                          {s.obligatoire ? 'Obligatoire' : 'Optionnel'}
                        </Badge>
                        <Badge variant={monthly ? 'success' : 'outline'}>
                          {monthly && <RefreshCw className="mr-1 h-3 w-3" />}
                          {FREQUENCY_LABEL[s.service?.frequency] ?? s.service?.frequency ?? '—'}
                        </Badge>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Un service « mensuel » est facturé une fois sur la facture d'inscription (le 1er
                mois) puis sur chaque échéance de l'année.
              </p>
            </Section>
          )}

          {/* What the inscription facture actually billed. The totals above say
              how much; this says what for. */}
          {canFinance && facture?.lines?.length > 0 && (
            <Section icon={Receipt} title={`Facture d'inscription — ${facture.number}`}>
              <ul className="divide-y rounded-lg border">
                {facture.lines.map((l) => {
                  const credit = Number(l.amount) < 0;
                  return (
                    <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={cn('truncate', credit && 'text-green-700')}>{l.label}</span>
                        {l.serviceId && <Badge variant="muted">service</Badge>}
                        {l.period && <Badge variant="secondary">mois réglé d'avance</Badge>}
                      </span>
                      <span className={cn('shrink-0 font-medium', credit && 'text-green-700')}>
                        {credit ? `− ${money(Math.abs(l.amount))}` : money(l.amount)}
                      </span>
                    </li>
                  );
                })}
                <li className="flex items-center justify-between gap-3 bg-muted/40 px-3 py-2 text-sm font-semibold">
                  <span>Total facturé</span>
                  <span>{money(facture.totalAmount)}</span>
                </li>
              </ul>
            </Section>
          )}

          {/* Month by month: what each one is made of, and whether it is settled. */}
          {canFinance && echeancier?.echeances?.length > 0 && (
            <Section icon={CalendarClock} title="Scolarité mensuelle">
              <MonthCards echeancier={echeancier} />
            </Section>
          )}

          {student.inscription && (
            <Section icon={FileText} title="Documents">
              <DocumentsSection studentId={student.id} canWrite={canWrite} />
            </Section>
          )}
        </div>

        <div className="space-y-6">
          <Section icon={Users} title="Fratrie">
            <SiblingsSection studentId={student.id} />
          </Section>

          {/* Remises accordées — a property of the élève, not of one facture: a
              fratrie or personnel remise follows the child all year. Read-only
              here; they are granted on the dossier in Encaissements. */}
          <Section icon={Percent} title="Remises accordées">
            {!remises.length ? (
              <Empty>Aucune remise accordée.</Empty>
            ) : (
              <ul className="space-y-2">
                {remises.map((r) => (
                  <li key={r.id} className="rounded-lg border p-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{r.label}</span>
                      <span className="font-semibold text-green-700">
                        {remiseLabel(Number(r.value), r.type)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge variant="muted">
                        {r.service?.name ??
                          (appliesToMonthly(r.recurrence)
                            ? 'Scolarité mensuelle'
                            : 'Toute la facture')}
                      </Badge>
                      {appliesToMonthly(r.recurrence) && (
                        <Badge variant="success">
                          <RefreshCw className="mr-1 h-3 w-3" /> chaque mois
                        </Badge>
                      )}
                      {r.tier === 'admin' && <Badge variant="warning">admin</Badge>}
                    </div>
                    {r.note && (
                      <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={IdCard} title="Identité">
            <dl className="space-y-2 text-sm">
              <Row label="Matricule" value={student.inscription?.matricule || '—'} />
              <Row label="Massar" value={student.masarCode || '—'} />
              <Row label="Genre" value={genderLabel(student.gender)} />
              <Row label="Naissance" value={fmt(student.dateOfBirth) || '—'} />
              <Row label="Statut" value={student.status ?? '—'} />
            </dl>
          </Section>
        </div>
      </div>
    </div>
  );
}

/**
 * The année, one card per month — not a table.
 *
 * A table forced the eye across five columns to answer "is this month paid?".
 * Here the card answers it before you read anything: filled green when settled,
 * plain when untouched, filled in PROPORTION when partly paid — so 300 DH on a
 * 1 530 DH month is visibly a sliver, not the same as one nearly cleared. What
 * the month is made of (scolarité, transport, remise) sits inside its own card
 * instead of in a cell shared with ten other rows.
 */
function MonthCards({ echeancier }) {
  const months = echeancier.echeances ?? [];
  const settledCount = months.filter(
    (e) => e.status === 'paid' || e.status === 'facture'
  ).length;

  return (
    <div>
      {/* Where the year stands, before the detail. */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground">
            {settledCount}/{months.length}
          </span>{' '}
          mois réglés
        </span>
        <span className={cn('font-semibold', echeancier.balance > 0 ? 'text-amber-600' : 'text-green-700')}>
          {echeancier.balance > 0 ? `${money(echeancier.balance)} restant` : 'Année soldée'}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {months.map((e) => {
          const total = Number(e.amount) || 0;
          const paid = Number(e.paidAmount) || 0;
          const pct = total > 0 ? Math.min(100, Math.max(0, (paid / total) * 100)) : 0;
          const full = pct >= 99.9;
          const none = pct <= 0.1;
          const prepaid = e.status === 'facture';

          return (
            <div
              key={e.id}
              className={cn(
                'relative overflow-hidden rounded-lg border p-3 transition-colors',
                full ? 'border-green-500/70' : none ? 'border-border' : 'border-green-400/70'
              )}
            >
              {/* The fill IS the payment ratio — the card reads at a glance. */}
              <div
                className="absolute inset-y-0 left-0 bg-green-500/15"
                style={{ width: `${pct}%` }}
              />

              <div className="relative">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold capitalize">{e.label}</span>
                  {full ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-green-700">
                      <Check className="h-3.5 w-3.5" />
                      {prepaid ? 'sur facture' : 'payé'}
                    </span>
                  ) : none ? (
                    <span className="text-xs text-muted-foreground">non réglé</span>
                  ) : (
                    <span className="text-xs font-medium text-amber-600">
                      {Math.round(pct)} %
                    </span>
                  )}
                </div>

                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="text-lg font-bold">{money(total)}</span>
                  {!full && !none && (
                    <span className="text-xs text-muted-foreground">
                      dont {money(paid)} payés
                    </span>
                  )}
                </div>

                {/* What the month is made of: scolarité + the services the élève
                    is signed up for, and any remise. */}
                <div className="mt-2 flex flex-wrap gap-1">
                  {(e.lines || []).map((l) => {
                    const credit = Number(l.amount) < 0;
                    return (
                      <span
                        key={l.id}
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[11px]',
                          credit
                            ? 'bg-green-100 text-green-700'
                            : 'bg-background/80 text-muted-foreground ring-1 ring-inset ring-border'
                        )}
                      >
                        {l.label} {credit ? `− ${money(Math.abs(l.amount))}` : money(l.amount)}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        « Sur facture » = mois déjà réglé d'avance sur la facture d'inscription, il n'est pas
        encaissé une seconde fois.
      </p>
    </div>
  );
}

/**
 * One money stream: what is left to collect, above how it got there. The
 * outstanding figure is the headline because it is the one the clerk reads out.
 */
function MoneyCard({ icon: Icon, title, subtitle, reste, paid, total, badge }) {
  const pct = total > 0 ? Math.min(100, (paid / total) * 100) : 0;
  const settled = reste <= 0.001;
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
              settled ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{title}</span>
              {badge}
            </div>
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>

        <div className="mt-3">
          <div className={cn('text-2xl font-bold', settled ? 'text-green-700' : 'text-amber-600')}>
            {settled ? 'Soldé' : money(reste)}
          </div>
          <div className="text-xs text-muted-foreground">
            {settled ? `${money(total)} réglés` : 'restant à régler'}
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-green-600 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {money(paid)} payés sur {money(total)}
        </p>
      </CardContent>
    </Card>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-3 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <Icon className="h-4 w-4" /> {title}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function Empty({ children }) {
  return <p className="py-4 text-center text-sm text-muted-foreground">{children}</p>;
}

function Field({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      <dt className="sr-only">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}
