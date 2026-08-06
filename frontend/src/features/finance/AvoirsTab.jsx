import { useMemo, useState } from 'react';
import { Plus, Search, Ban, FileMinus, Check, X, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { inscriptionsResource } from '@/lib/resources';
import { formatDate as fmt, cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  useAvoirs, useAvoirMotifs, useAvoirTargets, useCreateAvoir, useCancelAvoir,
} from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const STATUS = {
  issued: { label: 'émis', variant: 'info' },
  partial: { label: 'partiellement imputé', variant: 'warning' },
  consumed: { label: 'imputé', variant: 'success' },
  cancelled: { label: 'annulé', variant: 'muted' },
};

/**
 * Avoirs — effacer une créance sans encaisser.
 *
 * Un avoir n'est pas un paiement : il réduit ce que la famille doit sans qu'un
 * dirham entre. C'est pourquoi il ne figure jamais dans les recettes ni sur un
 * reçu — l'écran le rappelle, parce que la confusion coûterait cher.
 */
export default function AvoirsTab() {
  const canAvoir = useAuthStore((s) => s.can('finance:avoir'));
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useAvoirs({ q, status });
  const cancel = useCancelAvoir();
  const rows = data?.avoirs ?? [];

  const doCancel = (a) =>
    cancel.mutate(a.id, {
      onSuccess: () => toast.success(`${a.number} annulé — le crédit est repris`),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-52 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="N° d'avoir, élève, parent…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Statut</Label>
            <Select className="w-auto min-w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tous</option>
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </Select>
          </div>
          {canAvoir && (
            <Button className="ml-auto" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Émettre un avoir
            </Button>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Aucun avoir émis.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border/60 px-5 py-4">
              <span className="text-lg font-bold tabular-nums">{money(data.total)}</span>
              <span className="text-sm text-muted-foreground">
                émis sur {data.count} avoir{data.count > 1 ? 's' : ''} ·{' '}
                <strong className="text-foreground tabular-nums">{money(data.used)}</strong> réellement imputés
              </span>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N°</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Élève</TableHead>
                  <TableHead>Motif</TableHead>
                  <TableHead>Imputé sur</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead>Statut</TableHead>
                  {canAvoir && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.id} className={a.status === 'cancelled' ? 'opacity-60' : ''}>
                    <TableCell className="font-medium">{a.number}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{fmt(a.issuedAt)}</TableCell>
                    <TableCell>
                      <div>{a.student ?? '—'}</div>
                      <div className="text-xs text-muted-foreground">{a.parentName ?? ''}</div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{a.motif}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {a.allocations.length ? a.allocations.map((x) => x.target).join(' · ') : '—'}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{money(a.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS[a.status]?.variant ?? 'muted'}>
                        {STATUS[a.status]?.label ?? a.status}
                      </Badge>
                    </TableCell>
                    {canAvoir && (
                      <TableCell className="text-right">
                        {a.status !== 'cancelled' && (
                          <Button variant="ghost" size="icon" title="Annuler l'avoir" onClick={() => doCancel(a)}>
                            <Ban className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Un avoir <strong>efface une créance sans encaissement</strong>. Il réduit ce que la famille
        doit, mais n'apparaît jamais dans les recettes ni sur un reçu — aucun argent n'est entré.
      </p>

      {open && <EmettreAvoir onClose={() => setOpen(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------- émission -- */

function EmettreAvoir({ onClose }) {
  const [inscriptionId, setInscriptionId] = useState('');
  const [motif, setMotif] = useState('annulation');
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState(() => new Set());

  const { data: dossiers } = inscriptionsResource.useList({ type: 'new' });
  const { data: motifs } = useAvoirMotifs();
  const { data: targets, isLoading: loadingTargets } = useAvoirTargets(inscriptionId);
  const create = useCreateAvoir();

  const items = useMemo(
    () =>
      (dossiers ?? [])
        .filter((i) => i.facture)
        .map((i) => ({
          value: i.id,
          label: [
            `${(i.lastName ?? '').toUpperCase()} ${i.firstName ?? ''}`.trim(),
            i.matricule,
            i.level?.labelFr,
          ].filter(Boolean).join(' - '),
          keywords: `${i.lastName} ${i.firstName} ${i.matricule ?? ''} ${i.contactName ?? ''}`,
        })),
    [dossiers]
  );

  const toggle = (id) => {
    const next = new Set(picked);
    next.has(id) ? next.delete(id) : next.add(id);
    setPicked(next);
  };

  // Le montant N'EST PAS saisi : il vaut ce que les lignes cochées doivent
  // encore. Un avoir efface une dette précise, pas une somme en l'air — et
  // laisser taper un montant inviterait à créditer plus que le dû.
  const amount = useMemo(
    () => (targets ?? []).filter((t) => picked.has(t.id)).reduce((s, t) => s + t.rest, 0),
    [targets, picked]
  );

  const submit = () =>
    create.mutate(
      {
        inscriptionId,
        amount: Math.round(amount * 100) / 100,
        motif,
        note: note || null,
        targetIds: [...picked],
      },
      {
        onSuccess: (res) => {
          toast.success(`Avoir ${res?.avoir?.number} émis — ${money(amount)} effacés`);
          onClose?.();
        },
        onError: (e) => toast.error(e.message || "Échec de l'émission"),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title="Émettre un avoir"
        description="Effacer une créance sans encaissement — annulation, exonération, erreur."
      />

      <div className="space-y-4">
        <div className="space-y-1">
          <Label className="text-xs">Élève</Label>
          <Combobox
            value={inscriptionId}
            onChange={(v) => { setInscriptionId(v); setPicked(new Set()); }}
            items={items}
            placeholder="Rechercher un élève…"
            searchPlaceholder="Nom, prénom, matricule…"
            emptyText="Aucun dossier facturé ne correspond."
          />
        </div>

        {inscriptionId && (
          <div>
            <Label className="text-xs">Ce qui reste dû — cochez ce que l'avoir efface</Label>
            {loadingTargets ? (
              <p className="mt-2 text-sm text-muted-foreground">Chargement…</p>
            ) : !targets?.length ? (
              <p className="mt-2 rounded-xl border border-dashed bg-muted/20 p-4 text-center text-sm text-muted-foreground">
                Ce dossier est entièrement soldé — il n'y a rien à créditer.
              </p>
            ) : (
              <div className="mt-1.5 max-h-64 divide-y divide-border/50 overflow-y-auto rounded-xl border border-border/60">
                {targets.map((t) => {
                  const on = picked.has(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggle(t.id)}
                      className={cn(
                        'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors',
                        on ? 'bg-primary/[0.07]' : 'hover:bg-muted/50'
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-colors',
                          on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'
                        )}
                      >
                        {on && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm">{t.label}</span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{money(t.rest)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Motif</Label>
            <Select value={motif} onChange={(e) => setMotif(e.target.value)}>
              {(motifs?.motifs ?? []).map((m) => (
                <option key={m.code} value={m.code}>{m.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Note</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optionnel" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/[0.04] p-4">
          <div>
            <div className="text-xs text-muted-foreground">Montant de l'avoir</div>
            <div className="text-2xl font-bold tabular-nums">{money(amount)}</div>
          </div>
          <p className="max-w-xs text-xs text-muted-foreground">
            Calculé sur les lignes cochées. Un avoir efface une dette précise, jamais une somme
            saisie à la main.
          </p>
        </div>

        <p className="flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Cet avoir <strong>réduira ce que la famille doit</strong> sans qu'aucun argent
            n'entre. Il ne figurera ni dans les recettes ni sur un reçu.
          </span>
        </p>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={create.isPending || !(amount > 0)}>
          <FileMinus className="h-4 w-4" />
          {create.isPending ? 'Émission…' : `Émettre ${amount > 0 ? money(amount) : ''}`}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
