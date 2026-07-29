import { useMemo, useState } from 'react';
import { Wallet, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useEcheancier, useCreateEncaissement } from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * Record an encaissement of scolarité against a dossier.
 *
 * Every month of the année is listed with its own breakdown (scolarité + the
 * services the dossier chose that are billed monthly). The clerk settles ANY
 * number of months — click a month to extend the selection to it, or type a free
 * amount. Both end up as the same request: the server allocates the amount
 * oldest-month-first, which is why a parent can also just pay what they have.
 *
 * `inscription` must carry at least { id, firstName, lastName }.
 */
export default function EncaissementDialog({ inscription, onClose }) {
  const inscriptionId = inscription?.id;
  const { data: plan, isLoading } = useEcheancier(inscriptionId);
  const create = useCreateEncaissement();

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  // Months still collectable here, oldest first — the order the server fills.
  const due = useMemo(
    () => (plan?.echeances || []).filter((e) => e.status === 'pending' || e.status === 'partial'),
    [plan]
  );

  /** What settling the next `n` months costs (a partly-paid month counts its rest). */
  const sumMonths = (n) =>
    Math.round(
      due.slice(0, n).reduce((s, e) => s + (Number(e.amount) - Number(e.paidAmount)), 0) * 100
    ) / 100;

  const balance = Number(plan?.balance ?? 0);
  const value = Number(amount) || 0;

  // Which months this amount settles — mirrors the server's FIFO exactly.
  const coverage = useMemo(() => {
    let left = value;
    const map = {};
    for (const e of due) {
      if (left <= 0.001) break;
      const rest = Number(e.amount) - Number(e.paidAmount);
      map[e.id] = left >= rest - 0.001 ? 'full' : 'partial';
      left -= rest;
    }
    return map;
  }, [value, due]);
  const coveredCount = Object.keys(coverage).length;

  const submit = () => {
    if (!(value > 0)) return toast.error('Montant invalide');
    if (value > balance + 0.001) {
      return toast.error(`Montant supérieur au reste dû (${money(balance)})`);
    }
    create.mutate(
      { inscriptionId, amount: value, method, reference: reference || null, note: note || null },
      {
        onSuccess: () => { toast.success('Encaissement enregistré'); onClose?.(); },
        onError: (e) => toast.error(e.message || "Échec de l'encaissement"),
      }
    );
  };

  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title="Nouvel encaissement"
        description={`Scolarité — ${inscription?.lastName ?? ''} ${inscription?.firstName ?? ''}`.trim()}
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement de l'échéancier…</p>
      ) : !plan?.echeances?.length ? (
        <p className="rounded-md border p-3 text-sm text-muted-foreground">
          Aucune échéance pour ce dossier — vérifiez que la scolarité mensuelle du niveau est
          configurée (Tarification → Grille tarifaire) et que l'année scolaire a des dates.
        </p>
      ) : (
        <div className="space-y-4">
          {/* Where the dossier stands */}
          <div className="grid grid-cols-3 gap-2 rounded-md border bg-muted/30 p-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Total année</div>
              <div className="font-medium">{money(plan.total)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Déjà réglé</div>
              <div className="font-medium text-green-700">{money(plan.paid)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Reste dû</div>
              <div className="font-medium text-amber-600">{money(plan.balance)}</div>
            </div>
          </div>

          {/* Any number of months — 1 to all of them. */}
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Nombre de mois</Label>
              <Select
                className="w-56"
                value={coveredCount || ''}
                onChange={(e) => setAmount(String(sumMonths(Number(e.target.value))))}
              >
                <option value="">— choisir —</option>
                {due.map((_, i) => (
                  <option key={due[i].id} value={i + 1}>
                    {i + 1} mois (jusqu'à {due[i].label}) — {money(sumMonths(i + 1))}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Montant (DH)</Label>
              <Input
                type="number" min={0} className="w-32" value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setAmount(String(balance))}>
              Tout régler
            </Button>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            Le montant règle toujours les mois les plus anciens d'abord. Vous pouvez aussi saisir
            librement ce que le parent verse.
          </p>

          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Méthode</Label>
              <Select className="w-32" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="cash">Espèces</option>
                <option value="cheque">Chèque</option>
                <option value="virement">Virement</option>
                <option value="carte">Carte</option>
              </Select>
            </div>
            <div className="w-40 space-y-1">
              <Label className="text-xs">Référence</Label>
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N° chèque…" />
            </div>
            <div className="flex-1 space-y-1">
              <Label className="text-xs">Note</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>

          {/* Every month of the année, with what it is made of. */}
          <div className="max-h-64 overflow-y-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-1.5 text-left">Mois</th>
                  <th className="px-3 py-1.5 text-left">Détail</th>
                  <th className="px-3 py-1.5 text-right">Montant</th>
                  <th className="px-3 py-1.5 text-right">Reste</th>
                </tr>
              </thead>
              <tbody>
                {plan.echeances.map((e) => {
                  const rest = Number(e.amount) - Number(e.paidAmount);
                  const cover = coverage[e.id];
                  return (
                    <tr
                      key={e.id}
                      className={cn(
                        'border-b last:border-0',
                        (e.status === 'paid' || e.status === 'facture') && 'opacity-55',
                        cover && 'bg-primary/5'
                      )}
                    >
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        {cover && <Check className="mr-1 inline h-3.5 w-3.5 text-primary" />}
                        {e.label}
                        <EcheanceStatus status={e.status} cover={cover} />
                      </td>
                      <td className="px-3 py-1.5 text-xs text-muted-foreground">
                        {(e.lines || []).map((l) => `${l.label} ${money(l.amount)}`).join(' · ') || '—'}
                      </td>
                      <td className="px-3 py-1.5 text-right">{money(e.amount)}</td>
                      <td className="px-3 py-1.5 text-right">{rest > 0.001 ? money(rest) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>Annuler</Button>
        <Button onClick={submit} disabled={create.isPending || !plan?.echeances?.length || !(value > 0)}>
          <Wallet className="mr-1 h-4 w-4" />
          {create.isPending ? 'Enregistrement…' : `Encaisser ${value > 0 ? money(value) : ''}`}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/** Month badge: prepaid on the facture, settled here, partial, or covered now. */
function EcheanceStatus({ status, cover }) {
  if (status === 'facture') return <Badge variant="secondary" className="ml-2">sur facture</Badge>;
  if (status === 'paid') return <Badge variant="success" className="ml-2">payé</Badge>;
  if (cover === 'partial') return <Badge variant="warning" className="ml-2">partiel</Badge>;
  if (status === 'partial') return <Badge variant="warning" className="ml-2">partiel</Badge>;
  return null;
}
