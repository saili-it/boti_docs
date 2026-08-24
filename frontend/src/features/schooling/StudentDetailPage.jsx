import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, GraduationCap, FileText, Wallet, User, Users, Percent, RefreshCw,
  Receipt, CalendarClock, IdCard, Cake, Hash, VenusAndMars, TriangleAlert, ArrowRight,
  Check, PackageOpen,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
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
import { splitEcheance, groupByMonth, echeanceState } from '@/lib/echeance';

const genderLabel = (g) => (g === 'M' ? 'Garçon' : g === 'F' ? 'Fille' : '—');
/** Service.frequency — la cadence de facturation (voir Tarification → Services). */
const FREQUENCY_LABEL = { unique: 'Une fois', mensuel: 'Mensuel', annuel: 'Annuel' };
const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
const enrollStatus = (s) =>
  s === 'active'
    ? <span className="inline-flex rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">actif</span>
    : <Badge variant="muted">{s}</Badge>;

/** Une pastille de l'en-tête coloré : lisible sur le dégradé, sans cadre. */
function Pill({ children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        className ?? 'bg-white/20'
      )}
    >
      {children}
    </span>
  );
}

/**
 * La fiche élève : qui il est, ce qu'il doit, et sa scolarité.
 *
 * ------------------------------------------------------------------------
 * L'ARGENT VIENT JUSTE APRÈS L'IDENTITÉ.
 * ------------------------------------------------------------------------
 *
 * Une fiche s'ouvre au comptoir, le parent debout devant, et la question posée
 * est « combien reste-t-il ? ». C'était autrefois une ligne grise tout en bas
 * qui ne montrait que la facture — la scolarité mensuelle, presque toujours la
 * somme la plus grosse, n'y figurait pas du tout.
 *
 * L'EN-TÊTE EST COLORÉ ET PORTE TOUT CE QUI IDENTIFIE L'ENFANT : photo, nom,
 * matricule, niveau, classe, année. C'est ce qu'on vérifie avant de parler, et
 * on doit pouvoir le vérifier sans lire une ligne de tableau.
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
        <div className="h-40 animate-pulse rounded-2xl bg-muted/60" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-40 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-40 animate-pulse rounded-2xl bg-muted/60" />
        </div>
        <div className="h-56 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }
  if (error || !student) {
    return (
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <TriangleAlert className="h-10 w-10 text-amber-700 opacity-70" />
          <p className="text-base font-semibold text-amber-900">Cette fiche ne s'ouvre pas</p>
          <p className="max-w-lg text-sm text-amber-900/80">
            {error?.message
              || "L'élève n'existe plus, ou l'adresse pointe vers un identifiant qui n'a jamais existé."}
          </p>
          <Button variant="outline" onClick={() => navigate('/students')}>
            <ArrowLeft className="h-4 w-4" /> Retour aux élèves
          </Button>
        </CardContent>
      </Card>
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
      {/* ================================================= l'identité, en couleur
          Tout ce qu'il faut pour être sûr que c'est le bon enfant, d'un coup
          d'œil : photo, nom, matricule, classe/niveau/année. */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/students')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour aux élèves
          </button>

          <div className="flex flex-wrap items-center gap-5">
            <StudentPhoto student={student} canWrite={canWrite} size={88} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold leading-tight tracking-tight">
                  {student.lastName} {student.firstName}
                </h1>
                {student.status === 'active' ? (
                  <Pill className="bg-emerald-600 text-white">actif</Pill>
                ) : (
                  <Pill className="bg-slate-600 text-white">{student.status}</Pill>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {student.inscription?.matricule && (
                  <Pill className="bg-white/20 tabular-nums">{student.inscription.matricule}</Pill>
                )}
                {current?.level?.labelFr && <Pill>{current.level.labelFr}</Pill>}
                {current?.class?.displayName ? (
                  <Pill className="bg-white text-primary">{current.class.displayName}</Pill>
                ) : current ? (
                  <Pill className="bg-amber-500 text-white">Sans classe</Pill>
                ) : null}
                {current?.academicYear?.label && (
                  <Pill className="bg-white/10 tabular-nums">{current.academicYear.label}</Pill>
                )}
              </div>

              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm opacity-90">
                <Field icon={VenusAndMars} label="Genre" value={genderLabel(student.gender)} />
                <Field icon={Cake} label="Naissance" value={fmt(student.dateOfBirth) || '—'} />
                <Field icon={Hash} label="Massar" value={student.masarCode || '—'} />
              </dl>
            </div>

            {canFinance && student.inscription && (
              <button
                type="button"
                onClick={() =>
                  navigate(`/finance/encaissements?dossier=${student.inscription.id}`)
                }
                className="group flex shrink-0 items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
              >
                <Wallet className="h-4 w-4" /> Dossier financier
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Pas encore de classe — une action, pas un mot gris enterré dans un
          tableau. */}
      {unassigned && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
            <span className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <span>
                <strong>Cet élève n'est affecté à aucune classe</strong> pour{' '}
                {current.academicYear?.label ?? "l'année"}. Il n'apparaîtra ni à l'appel, ni sur une
                feuille de notes tant qu'il n'en a pas une.
              </span>
            </span>
            <Button variant="outline" size="sm" asChild>
              <Link to="/affectation">Affecter</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Ce qui est dû. Deux flux indépendants — la facture d'inscription et la
          scolarité mensuelle — et c'est précisément pour cela que n'afficher que
          le premier induisait en erreur. */}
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
                echeancier.unpaidMonths > 0 ? (
                  // Des MOIS, pas des échéances : un mois porte jusqu'à deux
                  // lignes (sa scolarité et ses services).
                  <Badge variant="warning">
                    {echeancier.unpaidMonths} mois {echeancier.unpaidMonths > 1 ? 'dus' : 'dû'}
                  </Badge>
                ) : (
                  <Badge variant="success">à jour</Badge>
                )
              }
            />
          )}
        </div>
      )}

      {/* Colonne principale + colonne latérale : sur grand écran, la page cesse
          d'être un ruban interminable. */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Section icon={User} title="Parents / Tuteurs">
            <GuardiansSection studentId={student.id} canWrite={canWrite} />
          </Section>

          <Section icon={GraduationCap} title="Scolarité">
            {!student.enrollments?.length ? (
              <Empty>
                Aucune inscription en niveau — cet élève existe en base mais n'a jamais été rattaché
                à une année scolaire.
              </Empty>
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

          {/* Les services souscrits. Leurs prix viennent des LIGNES DE FACTURE —
              ce qui a réellement été facturé, pas ce que la grille dit
              aujourd'hui : un tarif modifié en cours d'année ne réécrit donc
              jamais cette fiche. */}
          {services.length > 0 && (
            <Section icon={PackageOpen} title="Services souscrits">
              <ul className="grid gap-2 sm:grid-cols-2">
                {services.map((s) => {
                  const price = servicePrice.get(s.service?.id);
                  const monthly = s.service?.frequency === 'mensuel';
                  return (
                    <li key={s.id} className="rounded-xl border p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">
                          {s.service?.name ?? 'Service'}
                        </span>
                        {price != null && (
                          <span className="shrink-0 text-sm font-semibold tabular-nums">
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

          {/* Ce que la facture d'inscription a réellement facturé. Les totaux
              plus haut disent COMBIEN ; ceci dit POUR QUOI. */}
          {canFinance && facture?.lines?.length > 0 && (
            <Section icon={Receipt} title={`Facture d'inscription — ${facture.number}`}>
              <ul className="divide-y overflow-hidden rounded-xl border">
                {facture.lines.map((l) => {
                  const credit = Number(l.amount) < 0;
                  return (
                    <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={cn('truncate', credit && 'text-green-700')}>{l.label}</span>
                        {l.serviceId && <Badge variant="muted">service</Badge>}
                        {l.period && <Badge variant="secondary">mois réglé d'avance</Badge>}
                      </span>
                      <span className={cn('shrink-0 font-medium tabular-nums', credit && 'text-green-700')}>
                        {credit ? `− ${money(Math.abs(l.amount))}` : money(l.amount)}
                      </span>
                    </li>
                  );
                })}
                <li className="flex items-center justify-between gap-3 bg-muted/40 px-3 py-2 text-sm font-semibold">
                  <span>Total facturé</span>
                  <span className="tabular-nums">{money(facture.totalAmount)}</span>
                </li>
              </ul>
            </Section>
          )}

          {/* Mois par mois : de quoi chacun est fait, et s'il est soldé. */}
          {canFinance && echeancier?.echeances?.length > 0 && (
            <Section icon={CalendarClock} title="Scolarité mensuelle">
              <MonthCards echeancier={echeancier} student={student} />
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

          {/* Les remises sont une propriété de l'ÉLÈVE, pas d'une facture : une
              remise fratrie ou personnel le suit toute l'année. En lecture seule
              ici ; elles s'accordent sur le dossier, dans Encaissements. */}
          <Section icon={Percent} title="Remises accordées">
            {!remises.length ? (
              <Empty>
                Aucune remise accordée — le tarif plein du niveau s'applique.
              </Empty>
            ) : (
              <ul className="space-y-2">
                {remises.map((r) => (
                  <li key={r.id} className="rounded-xl border p-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{r.label}</span>
                      <span className="font-semibold tabular-nums text-green-700">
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
              <Row label="Provenance" value={student.previousSchool || '—'} />
              <Row label="Statut" value={student.status ?? '—'} />
            </dl>

            {/* LA NOTE EST EN APLAT, PAS EN LIGNE DE LISTE.
                Ce qu'on y écrit — une allergie, qui a le droit de venir chercher
                l'enfant — doit accrocher l'œil de quelqu'un qui ouvrait la fiche
                pour tout autre chose. Rangée comme une ligne de plus, elle se
                serait lue au même rythme que le code Massar. */}
            {student.note && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                  Note
                </p>
                <p className="whitespace-pre-wrap text-sm">{student.note}</p>
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
/**
 * L'année, une carte par mois — scolarité et services lisibles séparément.
 *
 * Chaque carte répond « ce mois est-il soldé ? » avant qu'on ait lu quoi que ce
 * soit : vert quand c'est réglé, ambre avec le reste dû sinon. Les deux flux
 * tiennent à l'intérieur avec leur montant et leur état, parce qu'un mois peut
 * avoir sa scolarité payée et son transport encore dû. Cliquer ouvre le reçu.
 */
function MonthCards({ echeancier, student }) {
  // Le serveur garde scolarité et services comme deux échéances distinctes ; la
  // fiche se lit mois par mois, on les réapparie donc ici.
  const months = groupByMonth(echeancier.echeances ?? []);
  const settledCount = months.filter((m) => m.rest <= 0.001).length;
  const [openMonth, setOpenMonth] = useState(null);

  return (
    <div>
      {/* La barre d'avancement de l'année : l'essentiel, lisible sans lire. */}
      <div className="mb-3 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">
              {settledCount}/{months.length}
            </span>{' '}
            mois réglés
          </span>
          <span
            className={cn(
              'font-semibold tabular-nums',
              echeancier.balance > 0 ? 'text-amber-600' : 'text-green-700'
            )}
          >
            {echeancier.balance > 0 ? `${money(echeancier.balance)} restant` : 'Année soldée'}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-500"
            style={{
              width: `${months.length ? Math.round((settledCount / months.length) * 100) : 0}%`,
            }}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {months.map((m) => {
          const settled = m.rest <= 0.001;
          return (
            <button
              key={m.period}
              type="button"
              onClick={() => setOpenMonth(m)}
              className={cn(
                'group rounded-2xl border p-3 text-left shadow-sm transition',
                'hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                settled ? 'border-green-500/60 bg-green-50/50' : 'border-border bg-background'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold capitalize">{m.label}</span>
                {/* Aplat plein : l'état d'un mois se lit en balayant la grille. */}
                {settled ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <Check className="h-3 w-3" strokeWidth={3} /> réglé
                  </span>
                ) : (
                  <span className="inline-flex rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
                    {money(m.rest)} dû
                  </span>
                )}
              </div>

              <div className="mt-2.5 space-y-1.5">
                <StreamRow label="Scolarité" echeance={m.scolarite} />
                <StreamRow label="Services" echeance={m.services} />
              </div>

              <div className="mt-2 flex items-center justify-between border-t pt-2 text-xs">
                <span className="text-muted-foreground">Total</span>
                <span className="font-semibold tabular-nums">{money(m.total)}</span>
              </div>

              <span className="mt-1 flex items-center gap-1 text-[11px] text-primary opacity-0 transition-opacity group-hover:opacity-100">
                <Receipt className="h-3 w-3" /> Voir le reçu
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        La scolarité et les services sont encaissés séparément. « Sur facture » = réglé d&apos;avance
        sur la facture d&apos;inscription, jamais encaissé une seconde fois.
      </p>

      {openMonth && (
        <MonthReceiptDialog
          month={openMonth}
          student={student}
          onClose={() => setOpenMonth(null)}
        />
      )}
    </div>
  );
}

/** Où en est un flux du mois, en mots et en couleur. */
const STREAM_STATE = {
  facture: { label: 'sur facture', tone: 'text-green-700' },
  paid: { label: 'réglé', tone: 'text-green-700' },
  partial: { label: 'partiel', tone: 'text-amber-600' },
  due: { label: 'dû', tone: 'text-muted-foreground' },
};

/** Un côté du mois : ce que c'est, ce que ça coûte, où ça en est. */
function StreamRow({ label, echeance }) {
  if (!echeance) return null;
  const split = splitEcheance(echeance);
  const state = STREAM_STATE[echeanceState(echeance)];

  return (
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="text-muted-foreground">
        {label}
        {split.remise < 0 && (
          <span className="ml-1 text-green-700">− {money(Math.abs(split.remise))}</span>
        )}
      </span>
      <span className="flex shrink-0 items-baseline gap-2">
        <span className="font-semibold tabular-nums">{money(echeance.amount)}</span>
        <span className={cn('w-20 text-right', state.tone)}>{state.label}</span>
      </span>
    </div>
  );
}

/**
 * Le reçu d'un mois : ce qui a été facturé, ce qui l'a soldé, ce qui reste.
 *
 * L'échéance porte ses affectations : on peut donc NOMMER l'encaissement qui l'a
 * payée — numéro, date, moyen — et c'est ce qui en fait un reçu plutôt qu'une
 * redite de la carte.
 */
function MonthReceiptDialog({ month, student, onClose }) {
  const streams = [
    { key: 'scolarite', title: 'Scolarité', echeance: month.scolarite },
    { key: 'services', title: 'Services', echeance: month.services },
  ].filter((s) => s.echeance);

  // Un encaissement peut solder plusieurs mois ; on ne liste ici que ce qui a
  // touché CE mois-ci, sur les deux flux.
  const payments = streams.flatMap((s) =>
    (s.echeance.allocations ?? []).map((a) => ({ ...a, stream: s.title }))
  );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title={`Reçu — ${month.label}`}
        description={`${student?.lastName ?? ''} ${student?.firstName ?? ''}`.trim()}
      />

      <div className="space-y-4">
        {streams.map(({ key, title, echeance }) => {
          const state = STREAM_STATE[echeanceState(echeance)];
          const rest = Number(echeance.amount) - Number(echeance.paidAmount);
          return (
            <div key={key} className="overflow-hidden rounded-xl border">
              <div className="flex items-center justify-between border-b bg-muted/30 px-3 py-2">
                <span className="text-sm font-semibold">{title}</span>
                <span className={cn('text-xs font-medium', state.tone)}>{state.label}</span>
              </div>
              <ul className="divide-y text-sm">
                {(echeance.lines ?? []).map((l) => {
                  const credit = Number(l.amount) < 0;
                  return (
                    <li key={l.id} className="flex justify-between px-3 py-1.5">
                      <span className={credit ? 'text-green-700' : ''}>{l.label}</span>
                      <span className={cn('font-medium tabular-nums', credit && 'text-green-700')}>
                        {credit ? `− ${money(Math.abs(l.amount))}` : money(l.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="flex justify-between border-t px-3 py-1.5 text-sm font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{money(echeance.amount)}</span>
              </div>
              <div className="flex justify-between px-3 py-1.5 text-xs">
                <span className="text-muted-foreground">Réglé</span>
                <span className="tabular-nums text-green-700">{money(echeance.paidAmount)}</span>
              </div>
              {rest > 0.001 && (
                <div className="flex justify-between px-3 pb-2 text-xs">
                  <span className="text-muted-foreground">Reste dû</span>
                  <span className="font-medium tabular-nums text-amber-600">{money(rest)}</span>
                </div>
              )}
            </div>
          );
        })}

        {/* Ce qui l'a réellement payé. */}
        <div>
          <div className="mb-1.5 text-xs font-medium text-muted-foreground">Règlements</div>
          {payments.length ? (
            <ul className="space-y-1.5">
              {payments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="font-medium tabular-nums">{a.encaissement?.number}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {fmt(a.encaissement?.paidAt)} · {a.encaissement?.method}
                      {a.encaissement?.reference ? ` · ${a.encaissement.reference}` : ''}
                      {' · '}
                      {a.stream}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-green-700">{money(a.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed px-3 py-2 text-xs text-muted-foreground">
              {streams.some((s) => s.echeance.status === 'facture')
                ? "Réglé d'avance sur la facture d'inscription — aucun encaissement séparé."
                : 'Aucun règlement enregistré pour ce mois.'}
            </p>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Fermer
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/**
 * Un flux d'argent : ce qu'il reste à encaisser, au-dessus de comment on en est
 * arrivé là. Le reste dû est le titre parce que c'est le chiffre qu'on lit à
 * voix haute au parent.
 */
function MoneyCard({ icon: Icon, title, subtitle, reste, paid, total, badge }) {
  const pct = total > 0 ? Math.min(100, (paid / total) * 100) : 0;
  const settled = reste <= 0.001;
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          {/* La pastille est un ÉTAT : aplat plein, pas une teinte pâle. */}
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white',
              settled ? 'bg-emerald-600' : 'bg-amber-500'
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{title}</span>
              {badge}
            </div>
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>

        <div className="mt-3">
          <div
            className={cn(
              'text-2xl font-bold tabular-nums',
              settled ? 'text-green-700' : 'text-amber-600'
            )}
          >
            {settled ? 'Soldé' : money(reste)}
          </div>
          <div className="text-xs text-muted-foreground">
            {settled ? `${money(total)} réglés` : 'restant à régler'}
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1 text-xs tabular-nums text-muted-foreground">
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
        <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Icon className="h-4 w-4" /> {title}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function Empty({ children }) {
  return (
    <p className="mx-auto max-w-sm py-6 text-center text-sm text-muted-foreground">{children}</p>
  );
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
