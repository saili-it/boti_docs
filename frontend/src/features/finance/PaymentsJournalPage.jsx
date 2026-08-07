import { useEffect, useMemo, useState } from 'react';
import {
  Receipt, Search, Download, Eye, Ban, Check, X, Clock, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt, cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  usePaymentsJournal, useValidateReglement, useCancelReglement,
} from './finance.api';
import { levelsResource, academicYearsResource } from '@/lib/resources';
import ReceiptDocument from './ReceiptDocument';

const money = (n) =>
  `${(Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const METHOD_LABEL = { cash: 'Espèce', cheque: 'Chèque', virement: 'Virement', carte: 'Carte' };
const METHODS = Object.keys(METHOD_LABEL);

const STATUS = [
  { code: '', label: 'Tous' },
  { code: 'validated', label: 'Réglés' },
  { code: 'pending', label: 'En attente' },
  { code: 'cancelled', label: 'Annulés' },
];

const PAGE = 25;

/**
 * Suivi des encaissements — le journal comptable de l'école.
 *
 * Un journal, pas une liste de recettes : il porte TOUT ce qui a été saisi, y
 * compris ce qui a été annulé et ce qui attend d'être constaté en banque. C'est
 * ce qui le rend consultable en fin de mois — « pourquoi ce chèque de 34 200
 * n'est-il pas sur le compte ? » se répond ici, avec un motif et une date, ou
 * ne se répond pas du tout.
 *
 * D'où les trois colonnes du récapitulatif plutôt qu'un total unique. « 427 750 »
 * ne dit pas si les 35 600 de chèques annulés sont dedans, et c'est exactement
 * la question qu'on pose au comptable.
 */
export default function PaymentsJournalPage() {
  const canValidate = useAuthStore((s) => s.can('finance:validate'));
  const me = useAuthStore((s) => s.user);

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [levelId, setLevelId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [skip, setSkip] = useState(0);

  // Le champ de recherche ne doit pas déclencher une requête par frappe.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const filters = { from, to, method, status, levelId, academicYearId, q };
  useEffect(() => setSkip(0), [from, to, method, status, levelId, academicYearId, q]);

  const { data, isLoading } = usePaymentsJournal(filters);
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();

  const [receipt, setReceipt] = useState(null); // le document à ouvrir
  const [cancelling, setCancelling] = useState(null); // la ligne à annuler

  const validate = useValidateReglement();
  // Mémoïsé : `?? []` fabrique un tableau neuf à chaque rendu tant que la
  // requête n'a rien retourné, ce qui relançait le découpage en pages en boucle.
  const rows = useMemo(() => data?.payments ?? [], [data]);
  const totals = data?.totals ?? { regle: 0, attente: 0, annule: 0, total: 0 };
  const byMethod = data?.byMethod ?? {};

  // La pagination est côté écran : le serveur renvoie l'ensemble filtré parce
  // que les récapitulatifs du bas portent sur TOUT, pas sur la page affichée.
  const page = useMemo(() => rows.slice(skip, skip + PAGE), [rows, skip]);

  const active = from || to || method || status || levelId || academicYearId || search;
  const reset = () => {
    setFrom(''); setTo(''); setMethod(''); setStatus('');
    setLevelId(''); setAcademicYearId(''); setSearch('');
  };

  const doValidate = (r) =>
    validate.mutate(
      { kind: r.kind, id: r.id, actorLabel: me?.name ?? me?.email ?? null },
      {
        onSuccess: () => toast.success('Règlement validé'),
        onError: (e) => toast.error(e.message || 'Échec de la validation'),
      }
    );

  /** L'export : ce que le comptable ouvre dans son tableur. */
  const exportCsv = () => {
    const head = [
      'Matricule', 'Élève', 'Parent', 'N° de reçu', 'Mode de paiement', 'Montant',
      'État', 'Promotion', 'Date de paiement', 'Détails', 'Date de saisie',
      'Saisi par', "Motif d'annulation",
    ].join(';');
    const body = rows
      .map((r) =>
        [
          r.matricule ?? '', r.student ?? '', r.parentName ?? '', r.label ?? '',
          METHOD_LABEL[r.method] ?? r.method,
          // Une annulation s'exporte en NÉGATIF, comme elle s'affiche : un
          // tableur qui additionne la colonne doit retomber sur le résultat.
          r.status === 'cancelled' ? -r.amount : r.amount,
          STATUS.find((s) => s.code === r.status)?.label ?? r.status,
          r.promotion ?? '', r.paidAt ? fmt(r.paidAt) : '', (r.detail ?? '').replace(/;/g, ','),
          r.recordedAt ? fmt(r.recordedAt) : '', r.recordedByLabel ?? '',
          (r.cancelReason ?? '').replace(/;/g, ','),
        ].join(';')
      )
      .join('\n');
    const blob = new Blob([`\uFEFF${head}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `encaissements-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Suivi des encaissements</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Tout ce qui a été saisi — encaissé, en attente de banque, ou annulé.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
          <Download className="h-4 w-4" /> Exporter
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-56 flex-1 space-y-1">
            <Label className="text-xs">Matricule, élève, parent ou n° de reçu</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Nom, matricule, téléphone…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-auto min-w-36" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
              <option value="">Toutes</option>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Classe / niveau</Label>
            <Select className="w-auto min-w-36" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              <option value="">Tous</option>
              {(levels ?? []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Mode de paiement</Label>
            <Select className="w-auto min-w-32" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Tous</option>
              {METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">État</Label>
            <Select className="w-auto min-w-32" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          {active && <Button variant="outline" size="sm" onClick={reset}>Réinitialiser</Button>}
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
            <Receipt className="h-8 w-8" />
            <p>Aucun règlement {active ? 'pour ces critères' : 'enregistré'}.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-border/60 px-5 py-4">
                <span className="text-sm text-muted-foreground">
                  Nombre d'encaissements :{' '}
                  <span className="font-semibold text-foreground tabular-nums">{data.count}</span>
                </span>
                <span className="text-sm text-muted-foreground">
                  Total d'encaissements :{' '}
                  <span className="text-lg font-bold text-primary tabular-nums">
                    {money(totals.total)} DH
                  </span>
                </span>
                {totals.attente > 0 && (
                  <Badge variant="warning">
                    <Clock className="mr-1 h-3 w-3" />
                    {money(totals.attente)} DH en attente de banque
                  </Badge>
                )}
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Matricule</TableHead>
                      <TableHead>Élève</TableHead>
                      <TableHead>N° de reçu</TableHead>
                      <TableHead>Mode de paiement</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead>Promotion</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Détails</TableHead>
                      <TableHead>Date saisie</TableHead>
                      <TableHead>Motif d'annulation</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {page.map((r) => {
                      const cancelled = r.status === 'cancelled';
                      const pending = r.status === 'pending';
                      return (
                        <TableRow key={`${r.kind}-${r.id}`} className={cancelled ? 'bg-destructive/[0.03]' : ''}>
                          <TableCell className="whitespace-nowrap text-xs">
                            {r.matricule ?? '—'}
                            {/* L'annulation se lit d'abord ici, comme une
                                étiquette collée sur la ligne. */}
                            {cancelled && (
                              <div className="mt-1 inline-flex items-center rounded bg-destructive px-1.5 py-0.5 text-[10px] font-semibold uppercase text-destructive-foreground">
                                Paiement annulé
                                {r.cancelledAt && <span className="ml-1 font-normal">{fmt(r.cancelledAt)}</span>}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            <div className="font-medium">{r.student ?? '—'}</div>
                            <div className="text-xs text-muted-foreground">
                              {r.parentName ?? ''}
                              {/* Un chèque tendu pour plusieurs enfants est UNE
                                  ligne : le dire, sinon le montant surprend. */}
                              {r.childCount > 1 && (
                                <span className="ml-1 font-medium text-foreground">
                                  · {r.childCount} enfants
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            <div>{r.label ?? '—'}</div>
                            {r.reference && (
                              <div className="text-muted-foreground">N° {r.reference}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            {METHOD_LABEL[r.method] ?? r.method}
                            {pending && (
                              <Badge variant="warning" className="ml-1">à valider</Badge>
                            )}
                          </TableCell>
                          {/* Le montant d'une annulation est NÉGATIF : c'est ce
                              qu'il faut soustraire pour retomber sur la caisse. */}
                          <TableCell
                            className={cn(
                              'whitespace-nowrap text-right font-semibold tabular-nums',
                              cancelled && 'text-destructive',
                              pending && 'text-amber-600'
                            )}
                          >
                            {cancelled ? `-${money(r.amount)}` : money(r.amount)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs">{r.promotion ?? '—'}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">{fmt(r.paidAt)}</TableCell>
                          <TableCell className="max-w-64 text-xs text-muted-foreground">
                            {r.detail ?? '—'}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {fmt(r.recordedAt)}
                            {r.recordedByLabel && (
                              <div className="text-[11px]">{r.recordedByLabel}</div>
                            )}
                          </TableCell>
                          <TableCell className="max-w-48 text-xs">
                            {r.cancelReason ? (
                              <span className="uppercase text-destructive">{r.cancelReason}</span>
                            ) : (
                              '—'
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {r.kind !== 'facture' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Voir le document"
                                  onClick={() => setReceipt({ kind: r.kind, id: r.id })}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {canValidate && pending && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="Constater l'encaissement"
                                  onClick={() => doValidate(r)}
                                  disabled={validate.isPending}
                                >
                                  <Check className="h-3.5 w-3.5" /> Valider
                                </Button>
                              )}
                              {canValidate && !cancelled && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Annuler ce règlement"
                                  onClick={() => setCancelling(r)}
                                >
                                  <Ban className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {skip + 1}–{skip + page.length} sur {rows.length} règlements
                </span>
                {(skip > 0 || skip + PAGE < rows.length) && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE))}>
                      <ChevronLeft className="h-3.5 w-3.5" /> Précédent
                    </Button>
                    <Button size="sm" variant="outline" disabled={skip + PAGE >= rows.length} onClick={() => setSkip(skip + PAGE)}>
                      Suivant <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <SummaryByMethod byMethod={byMethod} totals={totals} />
        </>
      )}

      {receipt && <ReceiptDocument {...receipt} onClose={() => setReceipt(null)} />}
      {cancelling && (
        <CancelDialog row={cancelling} actorLabel={me?.name ?? me?.email ?? null} onClose={() => setCancelling(null)} />
      )}
    </div>
  );
}

/**
 * Le récapitulatif par mode de règlement.
 *
 * Trois colonnes, parce qu'un total unique ne dit pas ce qu'il contient. Ce qui
 * est RÉGLÉ est de l'argent en caisse ; ce qui est ANNULÉ est ce qu'il faut en
 * retrancher ; ce qui est EN ATTENTE n'est encore rien, et figure à part pour
 * qu'on ne le confonde pas avec une recette.
 */
function SummaryByMethod({ byMethod, totals }) {
  const rows = METHODS.filter((m) => byMethod[m]).map((m) => ({ method: m, ...byMethod[m] }));
  if (!rows.length) return null;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="border-b border-border/60 px-5 py-3 text-sm font-semibold">
          Récapitulatif par mode de règlement
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mode de règlement</TableHead>
              <TableHead className="text-right">Réglé</TableHead>
              <TableHead className="text-right">En attente</TableHead>
              <TableHead className="text-right">Annulé</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.method}>
                <TableCell className="font-medium">{METHOD_LABEL[r.method] ?? r.method}</TableCell>
                <TableCell className="text-right tabular-nums">{money(r.regle)}</TableCell>
                <TableCell className="text-right tabular-nums text-amber-600">
                  {r.attente ? money(r.attente) : '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums text-destructive">
                  {r.annule ? money(r.annule) : '—'}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{money(r.total)}</TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-muted/40">
              <TableCell className="font-semibold">Total des recettes</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{money(totals.regle)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums text-amber-600">
                {totals.attente ? money(totals.attente) : '—'}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums text-destructive">
                {totals.annule ? money(totals.annule) : '—'}
              </TableCell>
              <TableCell className="text-right font-bold tabular-nums">{money(totals.total)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <p className="border-t border-border/60 px-5 py-3 text-xs text-muted-foreground">
          Le total est ce qui est acquis à l'école : les annulations en sont déduites, et les
          règlements en attente n'y figurent pas — un chèque non constaté n'est pas une recette.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * Annuler un règlement.
 *
 * Le motif est obligatoire, ici comme côté serveur. Un journal d'annulations
 * sans motifs ne répond à aucune des questions pour lesquelles on le consulte.
 */
function CancelDialog({ row, actorLabel, onClose }) {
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
        description={`${row.label ?? ''} — ${row.student ?? ''} — ${money(row.amount)} DH`}
      />

      <div className="space-y-3">
        <div className="rounded-xl border border-border/60 bg-muted/25 p-3 text-sm">
          <p>
            La ligne ne sera pas supprimée : elle restera au journal, éteinte, avec ce motif.
          </p>
          <p className="mt-1 text-muted-foreground">
            {row.status === 'validated'
              ? "La somme retournera au solde de la famille, qui redeviendra exigible."
              : "La réservation sera levée : le montant redeviendra encaissable."}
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
          {cancel.isPending ? 'Annulation…' : "Annuler le règlement"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
