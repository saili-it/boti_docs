import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Check, X, Clock, Inbox, Trash2, AlertTriangle, Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn, formatDate as fmt } from '@/lib/utils';
import { api } from '@/lib/api';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  expensesResource, rubriquesResource, EXPENSE_CATEGORIES, CATEGORY_LABEL,
} from './expenses.api';

/**
 * Les demandes de dépense.
 *
 * DEUX MÉTIERS, DEUX DROITS, et ils existaient déjà dans le catalogue :
 *   `finance:write`     propose — comptable, assistant financier
 *   `finance:validate`  autorise — direction, responsable financier
 *
 * Le comptable propose, la direction autorise. Un comptable ne peut pas
 * s'autoriser lui-même, et le serveur le refuse — l'écran ne fait que cacher un
 * bouton qui aurait de toute façon rendu 403.
 *
 * UNE DEMANDE N'EST PAS UNE DÉPENSE TANT QU'ELLE ATTEND. Elle ne figure ni dans
 * la liste des dépenses ni dans aucun total : elle n'a pas encore coûté un
 * dirham, et pourrait ne jamais en coûter.
 */

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`;

const ETATS = [
  { code: 'pending', label: 'En attente', ton: 'bg-amber-500' },
  { code: 'approved', label: 'Autorisées', ton: 'bg-emerald-600' },
  { code: 'refused', label: 'Refusées', ton: 'bg-red-600' },
];
const TON = Object.fromEntries(ETATS.map((e) => [e.code, e]));

function useDemandes(state) {
  return useQuery({
    queryKey: ['/finance/expenses', { state }],
    queryFn: async () => (await api.get(`/finance/expenses?state=${state}`)).expenses,
  });
}

function useDecider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, state, note }) =>
      api.put(`/finance/expense-requests/${id}/decision`, { state, note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/finance/expenses'] });
      qc.invalidateQueries({ queryKey: ['/finance/expenses/summary'] });
    },
  });
}

function useProposer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post('/finance/expense-requests', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/finance/expenses'] }),
  });
}

export default function ExpenseRequestsTab() {
  const can = useAuthStore((s) => s.can);
  const canWrite = can('finance:write');
  const canDecide = can('finance:validate');

  const [etat, setEtat] = useState('pending');
  const [q, setQ] = useState('');
  const [proposition, setProposition] = useState(null);
  const [decision, setDecision] = useState(null); // { demande, state }

  const { data: rows, isLoading } = useDemandes(etat);
  const { data: rubriques } = rubriquesResource.useList();
  const decider = useDecider();
  const proposer = useProposer();
  const supprimer = expensesResource.useRemove();

  const demandes = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows ?? [];
    return (rows ?? []).filter((d) =>
      `${d.label ?? ''} ${d.rubriqueLabel ?? ''} ${d.createdByLabel ?? ''} ${d.note ?? ''}`
        .toLowerCase().includes(t));
  }, [rows, q]);

  const total = demandes.reduce((n, d) => n + Number(d.amount || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {ETATS.map((e) => (
          <button
            key={e.code}
            type="button"
            onClick={() => setEtat(e.code)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-sm font-semibold transition',
              etat === e.code ? `${e.ton} text-white` : 'border hover:bg-muted'
            )}
          >
            {e.label}
          </button>
        ))}

        <span className="relative ml-auto">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-10 w-60 pl-8"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Titre, rubrique, demandeur…"
          />
        </span>

        {canWrite && (
          <Button onClick={() => setProposition({})}>
            <Plus className="h-4 w-4" /> Nouvelle demande
          </Button>
        )}
      </div>

      {/* Le total de la VUE, pas de l'école : une demande en attente n'entre
          dans aucun total de dépenses, et l'annoncer ici comme une charge
          serait exactement l'erreur qu'on évite. */}
      {demandes.length > 0 && (
        <p className="text-sm text-muted-foreground">
          <strong className="tabular-nums text-foreground">{demandes.length}</strong> demande
          {demandes.length > 1 ? 's' : ''} · <strong className="tabular-nums text-foreground">{money(total)}</strong>
          {etat === 'pending' && ' — ces montants ne sont pas encore comptés dans les dépenses.'}
        </p>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted/60" />)}
        </div>
      ) : !demandes.length ? (
        <Card className="rounded-2xl border-dashed shadow-none">
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
            <Inbox className="h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">
              {etat === 'pending' ? 'Aucune demande en attente' : `Aucune demande ${TON[etat].label.toLowerCase()}`}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {etat === 'pending'
                ? 'Une demande naît quand quelqu’un propose une dépense sans l’autorité pour l’engager. Elle attend ici une décision, et n’est comptée nulle part avant.'
                : 'Rien à cet état pour le moment.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-2xl border shadow-sm">
          <CardContent className="overflow-x-auto p-0">
            <Table className="min-w-[880px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Titre</TableHead>
                  <TableHead>Type de dépense</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead>Remarques</TableHead>
                  <TableHead>Faite par</TableHead>
                  <TableHead>État</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {demandes.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="max-w-[220px]">
                      <span className="block truncate font-semibold">{d.label || 'Sans titre'}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {CATEGORY_LABEL[d.category] ?? d.category}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: d.rubrique?.color || '#94a3b8' }}
                      >
                        {d.rubriqueLabel ?? d.rubrique?.name ?? 'Sans rubrique'}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{money(d.amount)}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                      {d.note || '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{d.createdByLabel || '—'}</TableCell>
                    <TableCell>
                      <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold text-white', TON[d.state]?.ton)}>
                        {d.state === 'pending' ? 'En attente' : d.state === 'approved' ? 'Autorisée' : 'Refusée'}
                      </span>
                      {/* Le refus SANS SON MOTIF est une décision qu'on ne peut
                          pas comprendre trois mois plus tard. */}
                      {d.state === 'refused' && d.decisionNote && (
                        <span className="mt-0.5 block max-w-[180px] truncate text-[11px] text-red-700">
                          {d.decisionNote}
                        </span>
                      )}
                      {d.decidedByLabel && (
                        <span className="block text-[10px] text-muted-foreground">
                          par {d.decidedByLabel}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{fmt(d.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <span className="flex justify-end gap-1">
                        {d.state === 'pending' && canDecide && (
                          <>
                            <Button
                              variant="ghost" size="icon" title="Autoriser"
                              onClick={() => setDecision({ demande: d, state: 'approved' })}
                            >
                              <Check className="h-4 w-4 text-emerald-600" />
                            </Button>
                            <Button
                              variant="ghost" size="icon" title="Refuser"
                              onClick={() => setDecision({ demande: d, state: 'refused' })}
                            >
                              <X className="h-4 w-4 text-red-600" />
                            </Button>
                          </>
                        )}
                        {d.state === 'pending' && !canDecide && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" /> en attente de décision
                          </span>
                        )}
                        {canWrite && (
                          <Button
                            variant="ghost" size="icon" title="Supprimer la demande"
                            onClick={() => supprimer.mutate(d.id, {
                              onSuccess: () => toast.success('Demande supprimée'),
                              onError: (e) => toast.error(e.message || 'Échec'),
                            })}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        )}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {decision && (
        <DialogueDecision
          etat={decision}
          onClose={() => setDecision(null)}
          onValider={(note) => decider.mutate(
            { id: decision.demande.id, state: decision.state, note },
            {
              onSuccess: () => {
                toast.success(decision.state === 'approved' ? 'Dépense autorisée' : 'Demande refusée');
                setDecision(null);
              },
              onError: (e) => toast.error(e.message || 'Échec'),
            }
          )}
          enCours={decider.isPending}
        />
      )}

      {proposition && (
        <DialogueDemande
          rubriques={rubriques ?? []}
          onClose={() => setProposition(null)}
          onEnvoyer={(body) => proposer.mutate(body, {
            onSuccess: () => {
              toast.success('Demande envoyée — elle attend une décision');
              setProposition(null);
              setEtat('pending');
            },
            onError: (e) => toast.error(e.message || 'Échec'),
          })}
          enCours={proposer.isPending}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------- décision --- */

function DialogueDecision({ etat, onClose, onValider, enCours }) {
  const refus = etat.state === 'refused';
  const [note, setNote] = useState('');
  const valide = !refus || note.trim().length >= 3;

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title={refus ? 'Refuser la demande' : 'Autoriser la dépense'}
        description={`${etat.demande.label} — ${money(etat.demande.amount)}`}
      />
      <div className="space-y-3">
        <div className="space-y-1">
          <Label>{refus ? 'Motif du refus *' : 'Note (facultative)'}</Label>
          <Input
            className="h-11"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={refus ? 'Hors budget, devis à revoir…' : 'Vu, devis correct'}
            autoFocus
          />
          {refus && (
            <p className="text-[11px] text-muted-foreground">
              Un refus sans motif est une décision qu’on ne peut pas comprendre trois mois plus tard.
            </p>
          )}
        </div>
        {!refus && (
          <p className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">
            Une fois autorisée, la dépense entre dans les totaux et apparaît dans la liste des
            dépenses. La décision ne se rejoue pas.
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Annuler</Button>
        <Button
          variant={refus ? 'destructive' : 'default'}
          disabled={!valide || enCours}
          onClick={() => onValider(note.trim() || null)}
        >
          {refus ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          {refus ? 'Refuser' : 'Autoriser'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/* -------------------------------------------------------------- demande --- */

function DialogueDemande({ rubriques, onClose, onEnvoyer, enCours }) {
  const [v, setV] = useState({
    category: 'FONCTIONNEMENT', rubriqueId: '', label: '', amount: '', supplier: '', note: '',
  });
  const set = (patch) => setV((x) => ({ ...x, ...patch }));
  const dispo = rubriques.filter((r) => r.category === v.category);
  const valide = v.label.trim().length >= 1 && Number(v.amount) > 0;

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Nouvelle demande de dépense"
        description="Elle attendra une décision. Rien n’est engagé ni compté avant."
      />
      <div className="space-y-3">
        <div className="space-y-1">
          <Label>Titre *</Label>
          <Input
            className="h-11" value={v.label} autoFocus
            onChange={(e) => set({ label: e.target.value })}
            placeholder="Nettoyage des vitres"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Catégorie *</Label>
            <Select
              className="h-11" value={v.category}
              onChange={(e) => set({ category: e.target.value, rubriqueId: '' })}
            >
              {EXPENSE_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Rubrique</Label>
            <Select className="h-11" value={v.rubriqueId} onChange={(e) => set({ rubriqueId: e.target.value })}>
              <option value="">— Aucune —</option>
              {dispo.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Montant (DH) *</Label>
            <Input
              className="h-11" type="number" min="0" step="0.01" value={v.amount}
              onChange={(e) => set({ amount: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Prestataire</Label>
            <Input className="h-11" value={v.supplier} onChange={(e) => set({ supplier: e.target.value })} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Remarques</Label>
          <Input
            className="h-11" value={v.note}
            onChange={(e) => set({ note: e.target.value })}
            placeholder="Devis reçu, urgence…"
          />
        </div>
        {!valide && (
          <p className="flex items-center gap-1.5 text-xs text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" /> Le titre et un montant supérieur à zéro sont requis.
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Annuler</Button>
        <Button
          disabled={!valide || enCours}
          onClick={() => onEnvoyer({
            category: v.category,
            rubriqueId: v.rubriqueId || null,
            label: v.label.trim(),
            amount: Number(v.amount),
            supplier: v.supplier.trim() || null,
            note: v.note.trim() || null,
          })}
        >
          Envoyer la demande
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
