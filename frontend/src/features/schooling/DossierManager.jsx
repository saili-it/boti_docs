import { useMemo, useState } from 'react';
import { Check, X, Wallet, CalendarClock, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt, cn } from '@/lib/utils';
import {
  useFacture, useAddPayment, useRemovePayment, useSignFacture,
} from './schooling.api';
import DocumentsSection from './DocumentsSection';
import EncaissementDialog from '@/features/finance/EncaissementDialog';
import RemisesSection from '@/features/finance/RemisesSection';
import {
  useEcheancier,
  useEncaissements,
  useRemoveEncaissement,
} from '@/features/finance/finance.api';
import { dueLabel, isOverdue } from '@/features/finance/echeance-due';
import { toast } from '@/stores/toast.store';
import { splitEcheance, groupByMonth, echeanceState } from '@/lib/echeance';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * The full facture dossier for a validated inscription: lines, documents,
 * installments, and signature (→ reçu + élève). Rendered inline (used by the
 * fiche inscription). Shows nothing useful until the inscription is validated
 * (a facture exists).
 */
export default function DossierManager({ inscriptionId, canWrite }) {
  const { data: facture, isLoading } = useFacture(inscriptionId);
  const addPayment = useAddPayment();
  const removePayment = useRemovePayment();
  const sign = useSignFacture();

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement du dossier…</p>;
  if (!facture) {
    return <p className="text-sm text-muted-foreground">Aucune facture — validez l’inscription d’abord.</p>;
  }

  const balance = Math.max(0, facture.totalAmount - facture.paidAmount);
  const fullyPaid = balance <= 0.001;
  const signed = facture.status === 'signed';

  const pay = () => {
    const a = Number(amount);
    if (!a || a <= 0) return toast.error('Montant invalide');
    addPayment.mutate(
      { factureId: facture.id, amount: a, method, reference: reference || null },
      {
        onSuccess: () => { toast.success('Paiement enregistré'); setAmount(''); setReference(''); },
        onError: (e) => toast.error(e.message || 'Échec du paiement'),
      }
    );
  };

  const doSign = () =>
    sign.mutate(facture.id, {
      onSuccess: () => toast.success('Facture signée — reçu émis & élève créé'),
      onError: (e) => toast.error(e.message || 'Échec de la signature'),
    });

  return (
    <div className="space-y-4">
      {/* Facture header */}
      <div className="flex items-center justify-between rounded-md border p-3">
        <div>
          <div className="font-medium">{facture.number}</div>
          <Badge variant={signed ? 'success' : fullyPaid ? 'secondary' : 'warning'}>{facture.status}</Badge>
          {facture.receipt && <span className="ml-2 text-sm text-green-700">Reçu : {facture.receipt.number}</span>}
        </div>
        <div className="text-right text-sm">
          <div>Total : <span className="font-semibold">{money(facture.totalAmount)}</span></div>
          <div>Payé : {money(facture.paidAmount)}</div>
          <div className={balance > 0 ? 'text-amber-600' : 'text-green-700'}>Reste : {money(balance)}</div>
        </div>
      </div>

      {/* Lines */}
      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Service</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Montant</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {facture.lines.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{l.label}</TableCell>
                <TableCell>
                  {l.amount < 0
                    ? <Badge variant="warning">Remise</Badge>
                    : l.obligatoire ? <Badge variant="secondary">Oblig.</Badge> : <Badge variant="warning">Option.</Badge>}
                </TableCell>
                <TableCell className={`text-right ${l.amount < 0 ? 'text-green-700' : ''}`}>{money(l.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* The remises this dossier carries. Editable here because FactureBuilder
          — the only other place that grants them — disappears once the facture
          exists, while a remise's SCOPE still decides what the échéancier
          charges for the rest of the année. */}
      <RemisesSection inscription={facture.inscription} canWrite={canWrite} />

      {/* Documents */}
      <DocumentsSection inscriptionId={inscriptionId} canWrite={canWrite} />

      {/* Scolarité mensuelle — its own stream, never blocks the signature */}
      <EcheancierSection
        inscriptionId={inscriptionId}
        inscription={facture.inscription}
        // The scolarité lines of the facture name the months they prepaid, which
        // is what lets the échéancier explain a month that is on the facture and
        // still owes its monthly services.
        factureLines={facture.lines}
        canWrite={canWrite}
      />

      {/* Every dirham received on this dossier — the facture instalments AND the
          scolarité encaissements, in one record. They are two separate streams
          in the database, but "what has this family paid?" is one question. */}
      <PaymentsRecord
        inscriptionId={inscriptionId}
        facture={facture}
        canWrite={canWrite}
        signed={signed}
        onRemovePayment={(id) =>
          removePayment.mutate(id, {
            onSuccess: () => toast.success('Paiement supprimé'),
            onError: (e) => toast.error(e.message || 'Échec'),
          })}
      />

      {/* Add payment — still available after signing, since signing no longer
          requires the facture to be settled in full. */}
      {canWrite && balance > 0 && (
        <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
          <div className="space-y-1">
            <Label className="text-xs">Montant (reste {money(balance)})</Label>
            <Input type="number" min={0} className="w-32" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Méthode</Label>
            <Select className="w-32" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="cash">Espèces</option>
              <option value="cheque">Chèque</option>
              <option value="virement">Virement</option>
              <option value="carte">Carte</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Référence</Label>
            <Input className="w-36" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <Button disabled={addPayment.isPending || balance <= 0} onClick={pay}>
            <Wallet className="h-4 w-4" /> Encaisser
          </Button>
        </div>
      )}

      {/* Sign — no longer gated on full payment: the élève is created whatever
          the parent has paid, and the balance stays collectable afterwards. */}
      {!signed && (
        <div className="flex items-center justify-between rounded-md border border-primary/30 bg-primary/5 p-3">
          <span className="text-sm">
            {fullyPaid
              ? 'Facture entièrement payée — signez pour émettre le reçu et créer l’élève.'
              : `Solde restant ${money(balance)}. Vous pouvez signer dès maintenant : l’élève est créé
                 et le reste peut être encaissé plus tard.`}
          </span>
          {canWrite && (
            <Button disabled={sign.isPending} onClick={doSign}>
              <Check className="h-4 w-4" /> Signer & créer l’élève
            </Button>
          )}
        </div>
      )}
      {signed && (
        <div className="rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-800">
          Dossier complété — reçu {facture.receipt?.number} émis, élève créé et inscrit.
          {balance > 0 && (
            <span className="ml-1 text-amber-700">
              Solde de {money(balance)} encore à encaisser sur la facture.
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The dossier's full payment record: the facture instalments (inscription) and
 * the scolarité encaissements, merged and sorted by date.
 *
 * They are separate tables in the database — a facture Payment settles the
 * commande, an Encaissement settles months of the échéancier — but the clerk
 * asking "qu'est-ce que cette famille a payé ?" wants one list. The TYPE column
 * keeps the two readable apart, and each row deletes through its own endpoint.
 */
function PaymentsRecord({ inscriptionId, facture, canWrite, signed, onRemovePayment }) {
  const { data: encData } = useEncaissements({ inscriptionId });
  const removeEncaissement = useRemoveEncaissement();

  const rows = useMemo(() => {
    const fromFacture = (facture.payments || []).map((p) => ({
      id: p.id,
      kind: 'facture',
      date: p.paidAt,
      method: p.method,
      reference: p.reference,
      amount: Number(p.amount),
      detail: 'Facture d’inscription',
      // A signed facture's instalments are frozen: the reçu was issued on them.
      canDelete: canWrite && !signed,
    }));
    const fromScolarite = (encData?.encaissements || []).map((e) => ({
      id: e.id,
      kind: 'scolarite',
      date: e.paidAt,
      method: e.method,
      reference: e.reference,
      amount: Number(e.amount),
      detail: (e.allocations || []).map((a) => a.echeance?.label).filter(Boolean).join(' · ')
        || 'Scolarité',
      number: e.number,
      canDelete: canWrite,
    }));
    return [...fromFacture, ...fromScolarite].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
  }, [facture.payments, encData, canWrite, signed]);

  const total = rows.reduce((s, r) => s + r.amount, 0);

  const del = (row) => {
    if (row.kind === 'facture') return onRemovePayment(row.id);
    removeEncaissement.mutate(row.id, {
      onSuccess: () => toast.success('Encaissement supprimé — les mois redeviennent dus'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-baseline gap-2 text-sm">
        <span className="font-medium">Paiements ({rows.length})</span>
        {rows.length > 0 && (
          <span className="text-muted-foreground">
            Total encaissé : <span className="font-medium text-foreground">{money(total)}</span>
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun paiement encore.</p>
      ) : (
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Détail</TableHead>
                <TableHead>Méthode</TableHead>
                <TableHead>Réf.</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                {canWrite && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={`${r.kind}-${r.id}`}>
                  <TableCell className="whitespace-nowrap">{fmt(r.date)}</TableCell>
                  <TableCell>
                    {r.kind === 'facture'
                      ? <Badge variant="secondary">Inscription</Badge>
                      : <Badge variant="info">Scolarité</Badge>}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {r.number ? `${r.number} — ` : ''}{r.detail}
                  </TableCell>
                  <TableCell>{r.method}</TableCell>
                  <TableCell>{r.reference || '—'}</TableCell>
                  <TableCell className="text-right font-medium">{money(r.amount)}</TableCell>
                  {canWrite && (
                    <TableCell className="text-right">
                      {r.canDelete && (
                        <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(r)}>
                          <X className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

/**
 * The dossier's monthly scolarité: every month of the année with what it is made
 * of (scolarité + the services billed monthly), what is settled and what is due.
 *
 * Deliberately separate from the facture above: unpaid months never block the
 * signature, so a parent paying month by month still gets their child enrolled.
 */
/**
 * One stream of a month — its amount and where it stands.
 *
 * Scolarité and services are separate échéances, so each states its own status
 * rather than sharing one word for the pair.
 */
function StreamCell({ echeance, prepaid, hint }) {
  if (!echeance) return <span className="text-muted-foreground">—</span>;
  const state = echeanceState(echeance);
  const label = {
    facture: prepaid ? "réglée d'avance" : 'sur facture',
    paid: 'réglé',
    partial: `reste ${money(Number(echeance.amount) - Number(echeance.paidAmount))}`,
    due: 'dû',
  }[state];
  const tone =
    state === 'facture' || state === 'paid' ? 'text-green-700' : 'text-amber-600';

  return (
    <>
      {money(echeance.amount)}
      <span className={`block ${tone}`}>{label}</span>
      {hint && <span className="block text-muted-foreground">{hint}</span>}
    </>
  );
}

/** The 1st of a month, as a comparable key (facture line ↔ échéance). */
const monthKey = (d) => {
  if (!d) return null;
  const x = new Date(d);
  return Number.isFinite(x.getTime())
    ? Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1)
    : null;
};

function EcheancierSection({ inscriptionId, inscription, factureLines, canWrite }) {
  const { data: plan, isLoading } = useEcheancier(inscriptionId);
  const [open, setOpen] = useState(false);

  // The months whose scolarité was collected up front on the facture.
  const prepaidMonths = useMemo(
    () =>
      new Set(
        (factureLines || [])
          .map((l) => monthKey(l.period))
          .filter((k) => k !== null)
      ),
    [factureLines]
  );
  // The two rows of each month, paired back up for display.
  const months = useMemo(() => groupByMonth(plan?.echeances ?? []), [plan]);
  // Any prepaid month that still owes something — the case worth explaining.
  const partiallyPrepaid = useMemo(
    () => months.some((m) => prepaidMonths.has(monthKey(m.period)) && m.rest > 0.001),
    [months, prepaidMonths]
  );

  if (isLoading) return null;
  if (!plan?.echeances?.length) {
    return (
      <div className="rounded-md border p-3 text-sm text-muted-foreground">
        <CalendarClock className="mr-1 inline h-4 w-4" />
        Aucune échéance de scolarité — configurez la scolarité mensuelle du niveau
        (Tarification → Grille tarifaire).
      </div>
    );
  }

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <CalendarClock className="h-4 w-4 text-primary" /> Scolarité mensuelle
          <span className="font-normal text-muted-foreground">
            {money(plan.paid)} réglé · reste {money(plan.balance)}
          </span>
        </div>
        {canWrite && plan.balance > 0 && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Encaisser
          </Button>
        )}
      </div>

      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mois</TableHead>
              {/* Scolarité and services shown apart: they are billed and settled
                  differently, and lumping them into one "détail" is what made a
                  month read as mysteriously "partiel". */}
              <TableHead className="text-right">Scolarité</TableHead>
              <TableHead className="text-right">Services</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              <TableHead className="text-right">Déjà réglé</TableHead>
              <TableHead className="text-right">Reste</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {months.map((m) => {
              // A month whose scolarité was collected on the inscription facture.
              const prepaid = prepaidMonths.has(monthKey(m.period));
              const svc = m.services ? splitEcheance(m.services) : null;
              return (
                <TableRow key={m.period} className={m.rest <= 0.001 ? 'opacity-55' : ''}>
                  <TableCell className="whitespace-nowrap font-medium">
                    {m.label}
                    {/* La date limite qui découle de la tolérance de l'école —
                        « septembre 2026 » ne dit pas quand payer. Masquée une
                        fois le mois soldé : elle n'appelle plus rien. */}
                    {m.rest > 0.001 && dueLabel(m.period, plan.paymentGraceDays) && (
                      <div
                        className={cn(
                          'text-xs font-normal',
                          isOverdue(m.period, plan.paymentGraceDays)
                            ? 'text-amber-600'
                            : 'text-muted-foreground'
                        )}
                      >
                        {dueLabel(m.period, plan.paymentGraceDays)}
                      </div>
                    )}
                  </TableCell>

                  {/* Each stream carries its OWN amount and state — that is what
                      makes "scolarité réglée, transport dû" readable instead of
                      one ambiguous "partiel" on a merged total. */}
                  <TableCell className="text-right text-xs">
                    <StreamCell echeance={m.scolarite} prepaid={prepaid} />
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    <StreamCell echeance={m.services} hint={svc?.serviceNames} />
                  </TableCell>

                  <TableCell className="text-right">{money(m.total)}</TableCell>
                  <TableCell className="text-right text-xs text-green-700">
                    {m.paid > 0.001 ? money(m.paid) : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className={`text-right ${m.rest > 0.001 ? 'text-amber-600' : 'text-green-700'}`}>
                    {m.rest > 0.001 ? money(m.rest) : '—'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Why a month can be on the facture and still owe something. */}
      {partiallyPrepaid && (
        <p className="mt-2 text-xs text-muted-foreground">
          La facture règle d'avance la <strong>scolarité</strong> des mois choisis. Les
          <strong> services</strong> sont facturés séparément, une fois à l'inscription — celle-ci
          compte pour le 1<sup>er</sup> mois, donc ils restent dus sur les mois suivants.
        </p>
      )}

      {open && (
        <EncaissementDialog
          inscription={{ id: inscriptionId, ...(inscription || {}) }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
