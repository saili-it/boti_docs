import { useState } from 'react';
import { Search, Check, Ban, Clock, X, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  usePendingReglements, useValidateReglement, useCancelReglement,
} from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
const METHOD_LABEL = { cheque: 'Chèque', virement: 'Virement', cash: 'Espèces', carte: 'Carte' };

/** Depuis combien de jours ce papier attend. */
const daysSince = (d) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);

/**
 * Les règlements à constater en banque.
 *
 * Un chèque encaissé au comptoir n'est qu'un papier : l'argent n'existe qu'une
 * fois la banque passée. Cet écran est l'endroit où quelqu'un le déclare — et
 * la raison pour laquelle il existe séparément du journal, c'est qu'un chèque
 * oublié au fond d'un tiroir ne se voit dans aucune liste de recettes. Les plus
 * anciens en premier, avec le nombre de jours d'attente : c'est le seul chiffre
 * qui dit qu'on a laissé traîner.
 *
 * Valider et annuler exigent `finance:validate`, pas `finance:write` : celui qui
 * reçoit le chèque ne doit pas être celui qui déclare qu'il est passé.
 */
export default function ValidationTab() {
  const canValidate = useAuthStore((s) => s.can('finance:validate'));
  const me = useAuthStore((s) => s.user);
  const actorLabel = me?.name ?? me?.email ?? null;

  const [q, setQ] = useState('');
  const [method, setMethod] = useState('');
  const [cancelling, setCancelling] = useState(null);

  const { data, isLoading } = usePendingReglements({ q, method });
  const validate = useValidateReglement();
  const rows = data?.pending ?? [];

  const doValidate = (r) =>
    validate.mutate(
      { kind: r.kind, id: r.id, actorLabel },
      {
        onSuccess: () => toast.success(`${r.number} validé — la somme est encaissée`),
        onError: (e) => toast.error(e.message || 'Échec de la validation'),
      }
    );

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-52 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Élève, parent, téléphone…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Moyen</Label>
            <Select className="w-auto min-w-36" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Tous</option>
              <option value="cheque">Chèque</option>
              <option value="virement">Virement</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <Landmark className="h-8 w-8" />
            <p>Rien à constater — tous les règlements sont encaissés.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="flex flex-wrap items-baseline gap-x-6 border-b border-border/60 px-5 py-4">
              <span className="text-sm text-muted-foreground">
                En attente :{' '}
                <span className="font-semibold text-foreground tabular-nums">{data.count}</span>
              </span>
              <span className="text-lg font-bold text-amber-600 tabular-nums">
                {money(data.total)}
              </span>
              <span className="text-xs text-muted-foreground">
                Ces sommes ne sont pas comptées comme recettes et ne réduisent aucun solde.
              </span>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reçu le</TableHead>
                  <TableHead>Élève</TableHead>
                  <TableHead>Parent</TableHead>
                  <TableHead>Moyen</TableHead>
                  <TableHead>Référence</TableHead>
                  <TableHead>Détails</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead>Saisi par</TableHead>
                  {canValidate && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const age = daysSince(r.paidAt);
                  return (
                    <TableRow key={`${r.kind}-${r.id}`}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {fmt(r.paidAt)}
                        {/* Le seul chiffre qui dit qu'on a laissé traîner. */}
                        {age > 0 && (
                          <div>
                            <Badge variant={age >= 15 ? 'warning' : 'muted'}>
                              <Clock className="mr-1 h-3 w-3" />
                              {age} j
                            </Badge>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm font-medium">
                        {r.student ?? '—'}
                        {r.childCount > 1 && (
                          <Badge variant="secondary" className="ml-1">
                            {r.childCount} enfants
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div>{r.parentName ?? '—'}</div>
                        {r.parentPhone && (
                          <div className="text-xs text-muted-foreground">{r.parentPhone}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{METHOD_LABEL[r.method] ?? r.method}</TableCell>
                      <TableCell className="text-xs">{r.reference || '—'}</TableCell>
                      <TableCell className="max-w-56 text-xs text-muted-foreground">
                        <div>{r.number}</div>
                        <div>{r.detail}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums text-amber-600">
                        {money(r.amount)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {r.recordedByLabel ?? '—'}
                        <div>{fmt(r.recordedAt)}</div>
                      </TableCell>
                      {canValidate && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => doValidate(r)}
                              disabled={validate.isPending}
                              title="La banque a confirmé : encaisser"
                            >
                              <Check className="h-3.5 w-3.5" /> Valider
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Chèque sans provision, erreur de saisie…"
                              onClick={() => setCancelling(r)}
                            >
                              <Ban className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {!canValidate && rows.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Vous pouvez consulter cette liste mais pas la traiter : constater un encaissement
          demande la permission <code>finance:validate</code>. C'est volontaire — celui qui
          reçoit le chèque au comptoir ne déclare pas qu'il est passé.
        </p>
      )}

      {cancelling && (
        <CancelPendingDialog
          row={cancelling}
          actorLabel={actorLabel}
          onClose={() => setCancelling(null)}
        />
      )}
    </div>
  );
}

/** Annuler un règlement en attente — un chèque revenu impayé, par exemple. */
function CancelPendingDialog({ row, actorLabel, onClose }) {
  const cancel = useCancelReglement();
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 3;

  const submit = () =>
    cancel.mutate(
      { kind: row.kind, id: row.id, reason: reason.trim(), actorLabel },
      {
        onSuccess: () => { toast.success('Règlement annulé'); onClose?.(); },
        onError: (e) => toast.error(e.message || "Échec de l'annulation"),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Annuler ce règlement"
        description={`${row.number} — ${row.student ?? ''} — ${money(row.amount)}`}
      />

      <div className="space-y-3">
        <div className="rounded-xl border border-border/60 bg-muted/25 p-3 text-sm">
          <p>La ligne restera au journal, éteinte, avec ce motif.</p>
          <p className="mt-1 text-muted-foreground">
            La réservation sera levée : le montant redeviendra encaissable, et la famille
            réapparaîtra au recouvrement si le mois est échu.
          </p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Motif d'annulation</Label>
          <Input
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Chèque sans provision, erreur de date de paiement…"
          />
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={cancel.isPending}>
          <X className="h-4 w-4" /> Fermer
        </Button>
        <Button variant="destructive" onClick={submit} disabled={!valid || cancel.isPending}>
          <Ban className="h-4 w-4" />
          {cancel.isPending ? 'Annulation…' : 'Annuler le règlement'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
