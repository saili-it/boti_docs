import { useState } from 'react';
import { Check, X, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt } from '@/lib/utils';
import {
  useFacture, useAddPayment, useRemovePayment, useSignFacture,
} from './schooling.api';
import DocumentsSection from './DocumentsSection';
import { toast } from '@/stores/toast.store';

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

      {/* Documents */}
      <DocumentsSection inscriptionId={inscriptionId} canWrite={canWrite} />

      {/* Payments */}
      <div>
        <div className="mb-1 text-sm font-medium">Paiements ({facture.payments.length})</div>
        {facture.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun paiement encore.</p>
        ) : (
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Date</TableHead><TableHead>Méthode</TableHead><TableHead>Réf.</TableHead><TableHead className="text-right">Montant</TableHead>{canWrite && !signed && <TableHead />}</TableRow>
              </TableHeader>
              <TableBody>
                {facture.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{fmt(p.paidAt)}</TableCell>
                    <TableCell>{p.method}</TableCell>
                    <TableCell>{p.reference || '—'}</TableCell>
                    <TableCell className="text-right">{money(p.amount)}</TableCell>
                    {canWrite && !signed && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" title="Supprimer"
                          onClick={() => removePayment.mutate(p.id, {
                            onSuccess: () => toast.success('Paiement supprimé'),
                            onError: (e) => toast.error(e.message || 'Échec'),
                          })}>
                          <X className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Add payment */}
      {canWrite && !signed && (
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

      {/* Sign */}
      {!signed && (
        <div className="flex items-center justify-between rounded-md border border-primary/30 bg-primary/5 p-3">
          <span className="text-sm">
            {fullyPaid
              ? 'Facture entièrement payée — signez pour émettre le reçu et créer l’élève.'
              : 'Réglez le solde pour pouvoir signer.'}
          </span>
          {canWrite && (
            <Button disabled={!fullyPaid || sign.isPending} onClick={doSign}>
              <Check className="h-4 w-4" /> Signer & créer l’élève
            </Button>
          )}
        </div>
      )}
      {signed && (
        <div className="rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-800">
          Dossier complété — reçu {facture.receipt?.number} émis, élève créé et inscrit.
        </div>
      )}
    </div>
  );
}
