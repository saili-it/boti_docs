import { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Link2, ClipboardCheck, Check, X, RefreshCw, Pencil,
  GraduationCap, User, Phone, CheckCircle2, XCircle, Clock, Trash2, ExternalLink,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate as fmt, cn, copyText } from '@/lib/utils';
import {
  useSetAdmission,
  useDirectionDecision,
  useValidateInscription,
  useRejectInscription,
  useDeleteInscription,
  useGrilleServices,
} from './schooling.api';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import { inscriptionsResource } from '@/lib/resources';
import { discountsResource } from '@/features/finance/finance.api';
import {
  computeRemises,
  remiseLabel,
  appliesToMonthly,
  TUITION_DISCOUNT_POLICY,
} from '@/lib/remise';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
/** " (septembre 2025)" for a date, or "" when absent — for tuition line labels. */
const monthTag = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return ` (${MONTHS_FR[d.getMonth()]} ${d.getFullYear()})`;
};
const SOURCE_LABEL = { fb: 'Facebook', ig: 'Instagram', google: 'Google', reco: 'Recommandation', preinscription: 'Préinscription', other: 'Autre' };

/** Fetch one inscription (full detail). */
function useInscription(id) {
  return useQuery({
    queryKey: ['/inscriptions', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/inscriptions/${id}`)).inscription,
  });
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value ?? '—'}</span>
    </div>
  );
}

/** The admission test panel: link (pending) or score (submitted) + decision. */
function TestPanel({ inscription, canWrite }) {
  const attempts = inscription.testAttempts ?? [];
  const latest = attempts[0];
  const setAdmission = useSetAdmission();
  const direction = useDirectionDecision();
  const [motif, setMotif] = useState('');

  const copyLink = async (token) => {
    const link = `${window.location.origin}/test/${token}`;
    if (await copyText(link)) return toast.success('Lien copié');
    toast.error('Copie automatique impossible — copiez le lien affiché');
    window.prompt('Lien du test (Ctrl+C pour copier) :', link);
  };

  const result = inscription.admissionResult;
  const dir = inscription.directionDecision;

  const decide = (admissionResult) =>
    setAdmission.mutate({ id: inscription.id, admissionResult }, {
      onSuccess: () => toast.success(admissionResult === 'admis' ? 'Marqué admis' : 'Marqué non admis'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  const directionAct = (decision) => {
    if (decision === 'rejected' && !motif.trim()) return toast.error('Motif requis pour rejeter');
    direction.mutate({ id: inscription.id, decision, rejectionReason: decision === 'rejected' ? motif : null }, {
      onSuccess: () => toast.success(
        decision === 'retest' ? 'Nouveau test généré' : decision === 'rejected' ? 'Dossier rejeté' : 'Accepté par la direction'
      ),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  const busy = setAdmission.isPending || direction.isPending;

  return (
    <Card>
      <CardContent className="space-y-4 pt-5">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-primary" />
          <h3 className="font-semibold">Test d'admission</h3>
        </div>

        {!latest ? (
          <p className="text-sm text-muted-foreground">Aucun test pour ce niveau.</p>
        ) : (
          <>
            {/* Latest attempt status */}
            {latest.status === 'submitted' ? (
              <div className="flex items-center justify-between rounded-md border p-3">
                <span className="text-sm text-muted-foreground">Score</span>
                <Badge variant={(latest.scorePercent ?? 0) >= 50 ? 'success' : 'warning'} className="text-sm">
                  {latest.score}/{latest.maxScore} ({latest.scorePercent}%)
                </Badge>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-md border border-dashed p-3">
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" /> En attente de passage
                </span>
                <Button variant="outline" size="sm" onClick={() => copyLink(latest.token)}>
                  <Link2 className="mr-1 h-3.5 w-3.5" /> Copier le lien
                </Button>
              </div>
            )}

            {/* Prior attempts (retests) */}
            {attempts.length > 1 && (
              <p className="text-xs text-muted-foreground">
                {attempts.length} tentatives (historique conservé).
              </p>
            )}
          </>
        )}

        {/* Admission decision (manual) */}
        {canWrite && inscription.status !== 'completed' && inscription.status !== 'rejected' && (
          <div className="space-y-3 rounded-md border p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Décision d'admission</span>
              {result && (
                <Badge variant={result === 'admis' ? 'success' : 'warning'}>
                  {result === 'admis' ? 'Admis' : 'Non admis'}
                </Badge>
              )}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant={result === 'admis' ? 'default' : 'outline'} disabled={busy}
                onClick={() => decide('admis')}>
                <CheckCircle2 className="mr-1 h-4 w-4" /> Admis
              </Button>
              <Button size="sm" variant={result === 'non_admis' ? 'default' : 'outline'} disabled={busy}
                onClick={() => decide('non_admis')}>
                <XCircle className="mr-1 h-4 w-4" /> Non admis
              </Button>
            </div>

            {result === 'admis' && (
              <p className="text-xs text-green-700">Peut passer à la partie finance (validation).</p>
            )}

            {/* Direction sub-decision for non-admis */}
            {result === 'non_admis' && (
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm font-medium">Décision de la direction</p>
                {dir && <Badge variant={dir === 'rejected' ? 'muted' : 'secondary'}>{
                  dir === 'accepted' ? 'Accepté' : dir === 'retest' ? 'Repasser le test' : 'Rejeté'
                }</Badge>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => directionAct('accepted')}>
                    <Check className="mr-1 h-4 w-4" /> Accepter quand même
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => directionAct('retest')}>
                    <RefreshCw className="mr-1 h-4 w-4" /> Refaire le test
                  </Button>
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Motif de rejet</Label>
                    <Input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Motif…" />
                  </div>
                  <Button size="sm" variant="destructive" disabled={busy} onClick={() => directionAct('rejected')}>
                    <X className="mr-1 h-4 w-4" /> Rejeter
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {inscription.status === 'rejected' && inscription.rejectionReason && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            Rejeté — motif : {inscription.rejectionReason}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Remise — picked from the catalogue (Tarification → Remises), editable while the
 * dossier is pending and frozen once validated. Only the id is stored: the server
 * re-reads the value, type and motif at facture time, so a remise renamed or
 * repriced in the catalogue stays correct here.
 */
function RemisePanel({ inscription, canWrite }) {
  const update = inscriptionsResource.useUpdate();
  const qc = useQueryClient();
  const editable = canWrite && inscription.status === 'pending_validation';

  const canDiscountAdmin = useAuthStore((s) => s.can('finance:discountAdmin'));
  const { data: allDiscounts } = discountsResource.useList();
  const discounts = useMemo(
    () =>
      (allDiscounts || []).filter(
        (d) => d.isActive !== false && (d.tier !== 'admin' || canDiscountAdmin)
      ),
    [allDiscounts, canDiscountAdmin]
  );

  // The remises granted to this dossier. Several may apply at once, so the
  // picker is a set of checkboxes rather than a dropdown.
  const granted = inscription.discounts ?? [];
  const [picked, setPicked] = useState(
    () => new Set(granted.map((g) => g.discountId).filter(Boolean))
  );

  const togglePicked = (id) =>
    setPicked((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const save = () => {
    update.mutate(
      // Ids only — the server re-reads each value/type/motif from the catalogue.
      { id: inscription.id, discounts: [...picked].map((id) => ({ discountId: id })) },
      {
        onSuccess: () => {
          toast.success(picked.size ? 'Remises enregistrées' : 'Remises retirées');
          qc.invalidateQueries({ queryKey: ['/inscriptions', inscription.id] });
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-center gap-2">
          <Badge variant="warning">%</Badge>
          <h3 className="font-semibold">Remises</h3>
        </div>

        {!editable ? (
          granted.length ? (
            <ul className="space-y-1 text-sm">
              {granted.map((g) => (
                <li key={g.id} className="flex items-center gap-2">
                  <span>
                    {g.label} — {remiseLabel(g.value, g.type)}
                    {g.service?.name ? ` · sur ${g.service.name}` : ''}
                  </span>
                  {appliesToMonthly(g.recurrence) ? (
                    <Badge variant="success">
                      <RefreshCw className="mr-1 h-3 w-3" />
                      chaque mois
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">(sur la facture)</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Aucune remise.</p>
          )
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Choisies dans le catalogue (Tarification → Remises). Chacune devient une
              ligne négative à la validation (traçabilité). Une remise « chaque mois »
              revient aussi sur chaque échéance de scolarité.
            </p>
            {!discounts.length ? (
              <p className="text-xs text-muted-foreground">
                Aucune remise disponible. Créez-en une dans Tarification → Remises.
              </p>
            ) : (
              <div className="overflow-hidden rounded-md border">
                {discounts.map((d) => (
                  <label key={d.id}
                    className="flex cursor-pointer items-center justify-between border-b px-3 py-2 last:border-0 hover:bg-muted/20">
                    <span className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={picked.has(d.id)}
                        onChange={() => togglePicked(d.id)} />
                      {d.name}
                      {d.reason?.name ? (
                        <span className="text-xs text-muted-foreground">({d.reason.name})</span>
                      ) : null}
                      {appliesToMonthly(d.defaultRecurrence) && (
                        <Badge variant="success">
                          <RefreshCw className="mr-1 h-3 w-3" />
                          chaque mois
                        </Badge>
                      )}
                    </span>
                    <span className="text-sm font-medium">{remiseLabel(d.value, d.type)}</span>
                  </label>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <Button size="sm" disabled={update.isPending} onClick={save}>Enregistrer</Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Finance panel — the "prix à payer". Once a facture exists it shows the real
 * lines. Before validation it shows an ESTIMATE from the chosen services (priced
 * from the niveau grille) minus the negotiated remise, so the amount is visible
 * up front.
 */
function FinancePanel({ ins, canWrite, canValidate, validate }) {
  const hasFacture = Boolean(ins.facture);
  // Prices for the niveau (only needed for the pre-validation estimate).
  const { data: grille } = useGrilleServices(hasFacture ? null : ins.levelId);
  // Scolarité: 1er + dernier mois (2) by default; 1 keeps only the 1er (facilité).
  const [tuitionMonths, setTuitionMonths] = useState(2);

  const tuition = ins.level?.monthlyTuition ?? 0;

  const estimate = useMemo(() => {
    if (hasFacture) return null;
    // discountPolicy travels with each line: it decides whether the remise may
    // reduce it, exactly as the backend does.
    // schooling.api's useGrilleServices returns a flat array (a different
    // endpoint from the finance one, which returns { services, monthlyTuition }).
    const byId = new Map((grille || []).map((g) => [g.serviceId, g]));
    const lines = (ins.services || []).map((s) => ({
      label: s.service?.name ?? 'Service',
      obligatoire: s.obligatoire,
      amount: byId.get(s.serviceId)?.price ?? 0,
      discountPolicy: byId.get(s.serviceId)?.discountPolicy ?? 'standard',
    }));
    // Mandatory scolarité lines (mirror of the backend). The 1er mois follows the
    // student's entry date (entryDate), falling back to the academic year start;
    // the dernier mois is the academic year end.
    if (tuition > 0) {
      // monthlyScope: these two are échéancier months collected up front, so a
      // "chaque mois" remise reduces them here as well.
      // `period` tells the two months apart: a fixed "chaque mois" remise is an
      // amount PER MONTH, so it must not be collapsed into one deduction here.
      lines.push({
        label: `Scolarité — 1er mois${monthTag(ins.entryDate ?? ins.academicYear?.startDate)}`,
        obligatoire: true,
        amount: tuition,
        discountPolicy: TUITION_DISCOUNT_POLICY,
        monthlyScope: true,
        period: ins.entryDate ?? ins.academicYear?.startDate ?? 'first',
      });
      if (tuitionMonths >= 2) {
        lines.push({
          label: `Scolarité — dernier mois${monthTag(ins.academicYear?.endDate)}`,
          obligatoire: true,
          amount: tuition,
          discountPolicy: TUITION_DISCOUNT_POLICY,
          monthlyScope: true,
          period: ins.academicYear?.endDate ?? 'last',
        });
      }
    }
    const subtotal = lines.reduce((sum, l) => sum + (l.amount || 0), 0);
    // Every remise granted to the dossier, each on the original base and only on
    // the lines its tier accepts. A "chaque mois" one reaches the 1er/dernier mois
    // only, then recurs on every other month from the échéancier.
    const { remises, total: remise } = computeRemises(
      lines,
      (ins.discounts ?? []).map((g) => ({ ...g, value: Number(g.value) }))
    );
    return { lines, subtotal, remises, remise, total: subtotal - remise };
  }, [hasFacture, grille, ins, tuition, tuitionMonths]);

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-primary" />
          <h3 className="font-semibold">{hasFacture ? 'Finance' : 'Prix à payer'}</h3>
          {!hasFacture && <Badge variant="warning">Estimation</Badge>}
        </div>

        {hasFacture ? (
          // Reception view is READ-ONLY. Payments + signature are handled by the
          // finance team on the Encaissements page.
          <>
            <Row label="Facture" value={ins.facture.number} />
            <Row label="Total" value={money(ins.facture.totalAmount)} />
            <Row label="Payé" value={money(ins.facture.paidAmount)} />
            <Row label="Reste" value={money(Math.max(0, ins.facture.totalAmount - ins.facture.paidAmount))} />
            {ins.status === 'completed' && ins.facture.receipt && (
              <p className="text-sm text-green-700">Reçu émis — élève créé.</p>
            )}
            <Link to={`/finance/encaissements?dossier=${ins.id}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Gérer le paiement dans Finance
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </>
        ) : (
          <>
            {estimate?.lines?.length ? (
              <div className="overflow-hidden rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Service</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {estimate.lines.map((l, i) => (
                      <TableRow key={i}>
                        <TableCell>{l.label}</TableCell>
                        <TableCell>
                          {l.obligatoire ? <Badge variant="secondary">Oblig.</Badge> : <Badge variant="warning">Option.</Badge>}
                        </TableCell>
                        <TableCell className="text-right">{money(l.amount)}</TableCell>
                      </TableRow>
                    ))}
                    {/* One row per remise: each states its own real amount. */}
                    {estimate.remises.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>Remise — {r.label}</TableCell>
                        <TableCell><Badge variant="warning">Remise</Badge></TableCell>
                        <TableCell className="text-right text-green-700">{money(-r.amount)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={2} className="font-semibold">Total à payer</TableCell>
                      <TableCell className="text-right font-semibold">{money(estimate.total)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucun service tarifé pour ce niveau.</p>
            )}
            <p className="text-xs text-muted-foreground">
              Montant estimé d'après la grille. La facture définitive est générée à la validation.
            </p>

            {/* Scolarité obligatoire: 1er + dernier mois, avec facilité 1 mois. */}
            {canValidate && tuition > 0 && (
              <div className="rounded-md border bg-muted/30 p-3">
                <p className="mb-2 text-xs font-medium text-foreground">Scolarité à l'inscription</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTuitionMonths(2)}
                    className={cn(
                      'flex-1 rounded-md border px-3 py-2 text-xs font-medium transition-colors',
                      tuitionMonths === 2 ? 'border-primary bg-primary text-primary-foreground' : 'bg-white hover:bg-muted'
                    )}
                  >
                    1er + dernier mois
                    <span className="block text-[0.65rem] opacity-80">{money(tuition * 2)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTuitionMonths(1)}
                    className={cn(
                      'flex-1 rounded-md border px-3 py-2 text-xs font-medium transition-colors',
                      tuitionMonths === 1 ? 'border-primary bg-primary text-primary-foreground' : 'bg-white hover:bg-muted'
                    )}
                  >
                    1er mois seulement
                    <span className="block text-[0.65rem] opacity-80">{money(tuition)} · facilité</span>
                  </button>
                </div>
              </div>
            )}

            {canValidate && (
              <Button disabled={validate.isPending}
                onClick={() => validate.mutate({ id: ins.id, tuitionMonths }, {
                  onSuccess: () => toast.success('Validée — facture générée'),
                  onError: (e) => toast.error(e.message || 'Échec'),
                })}>
                <Check className="mr-1 h-4 w-4" /> Valider → finance
              </Button>
            )}
            {ins.admissionResult === 'non_admis' && ins.directionDecision !== 'accepted' && (
              <p className="text-xs text-amber-600">
                Non admis — la direction doit accepter avant la validation.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** Fiche inscription — the hub to manage one dossier over time. */
export default function InscriptionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const canDelete = useAuthStore((s) => s.can('enrollment:delete'));
  const { data: ins, isLoading } = useInscription(id);
  const validate = useValidateInscription();
  const reject = useRejectInscription();
  const del = useDeleteInscription();
  const [deleting, setDeleting] = useState(false);

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!ins) return <p className="text-sm text-muted-foreground">Inscription introuvable.</p>;

  const statusLabel = {
    pending_validation: 'en attente', validated: 'à payer', completed: 'complétée', rejected: 'rejetée',
  }[ins.status] ?? ins.status;
  const statusVariant =
    ins.status === 'completed' ? 'success' : ins.status === 'validated' ? 'warning' : ins.status === 'rejected' ? 'muted' : 'secondary';

  const canValidate = canWrite && ins.status === 'pending_validation';

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={() => navigate('/inscriptions')} title="Retour">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold">{ins.lastName} {ins.firstName}</h1>
            <Badge variant={statusVariant}>{statusLabel}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {ins.level?.labelFr} · {ins.academicYear?.label}
          </p>
        </div>
        <div className="flex gap-2">
          {canWrite && ins.status === 'pending_validation' && (
            <>
              <Button variant="outline" onClick={() => navigate(`/inscriptions/${ins.id}/edit`)}>
                <Pencil className="mr-1 h-4 w-4" /> Modifier
              </Button>
              <Button variant="outline" className="text-red-600 hover:text-red-700"
                onClick={() => reject.mutate(ins.id, {
                  onSuccess: () => toast.success('Inscription rejetée'),
                  onError: (e) => toast.error(e.message || 'Échec'),
                })}>
                <X className="mr-1 h-4 w-4" /> Rejeter
              </Button>
            </>
          )}
          {canDelete && ins.status !== 'completed' && (
            <Button variant="outline" size="icon" title="Supprimer le dossier"
              onClick={() => setDeleting(true)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Identity */}
        <Card>
          <CardContent className="space-y-1 pt-5">
            <div className="mb-2 flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              <h3 className="font-semibold">Élève</h3>
            </div>
            <Row label="Nom / Prénom" value={`${ins.lastName} ${ins.firstName}`} />
            <Row label="Sexe" value={ins.gender === 'M' ? 'Garçon' : ins.gender === 'F' ? 'Fille' : '—'} />
            <Row label="Date de naissance" value={fmt(ins.dateOfBirth)} />
            <Row label="Massar" value={ins.masarCode} />
            <Row label="Ancien établissement" value={ins.previousSchool} />
            <Row label="Adresse" value={ins.address} />
          </CardContent>
        </Card>

        {/* Parent / prospect */}
        <Card>
          <CardContent className="space-y-1 pt-5">
            <div className="mb-2 flex items-center gap-2">
              <Phone className="h-4 w-4 text-primary" />
              <h3 className="font-semibold">Parent / contact</h3>
            </div>
            <Row label="Nom" value={ins.contactName} />
            <Row label="Téléphone" value={ins.contactPhone} />
            <Row label="Email" value={ins.contactEmail} />
            {ins.prospect && <Row label="Source" value={SOURCE_LABEL[ins.prospect.source] ?? ins.prospect.source} />}
          </CardContent>
        </Card>

        {/* Admission test + decision */}
        <TestPanel inscription={ins} canWrite={canWrite} />

        {/* Negotiated remise — only while pending (frozen into the facture after) */}
        {!ins.facture && <RemisePanel inscription={ins} canWrite={canWrite} />}

        {/* Prix à payer (estimate) before validation; read-only finance summary
            + link to the finance page after. */}
        <FinancePanel ins={ins} canWrite={canWrite} canValidate={canValidate} validate={validate} />
      </div>

      {deleting && (
        <DeleteDialog
          title={`Supprimer le dossier — ${ins.lastName} ${ins.firstName}`}
          description="Suppression DÉFINITIVE de l’inscription et de sa facture/paiements. Irréversible."
          busy={del.isPending}
          onDelete={(reason) =>
            del.mutateAsync({ id: ins.id, reason }).then(() => navigate('/inscriptions'))
          }
          onClose={() => setDeleting(false)}
        />
      )}
    </div>
  );
}
