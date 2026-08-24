import { useState } from 'react';
import { Search, Printer, Receipt, Wallet, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt, cn } from '@/lib/utils';
import { useReceipts } from './finance.api';
import ReceiptDocument from './ReceiptDocument';
import Periodes from './Periodes';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const STREAMS = [
  { value: '', label: 'Tous' },
  { value: 'scolarite', label: 'Scolarité' },
  { value: 'facture', label: "Frais d'inscription" },
];

/**
 * Retrouver un reçu et le réimprimer.
 *
 * Two documents answer to the word "reçu" and a parent does not tell them
 * apart: REC- for the facture d'inscription, ENC-/FAM- for each scolarité
 * collection. They are listed together and searched together — the clerk is
 * looking for "le reçu de la famille Saili", not for a table.
 *
 * Until this screen existed, a reçu could not be retrieved at all once issued.
 */
export default function ReceiptsTab() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [open, setOpen] = useState(null); // { kind, id }

  const { data, isLoading } = useReceipts({ q, kind, from, to });
  const rows = data?.receipts ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-56 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="N° de reçu, élève, parent…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select className="w-auto min-w-40" value={kind} onChange={(e) => setKind(e.target.value)}>
              {STREAMS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" className="w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input type="date" className="w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {q || kind || from || to
              ? 'Aucun reçu ne correspond à cette recherche.'
              : 'Aucun reçu émis.'}
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border/60 px-5 py-4">
              <span className="text-lg font-bold tabular-nums">{money(data.total)}</span>
              <span className="text-sm text-muted-foreground">
                sur {data.count} reçu{data.count > 1 ? 's' : ''}
              </span>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N°</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Élève</TableHead>
                  <TableHead>Parent</TableHead>
                  <TableHead>Détail</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow
                    key={`${r.kind}-${r.id}`}
                    className="cursor-pointer"
                    onClick={() => setOpen({ kind: r.kind, id: r.id })}
                  >
                    {/* Un numéro de reçu ne se coupe pas. « ENC-2026-0003 »
                        revenait à la ligne deux fois, en trois morceaux qu'on
                        recollait de l'œil — or c'est par ce numéro qu'on cherche. */}
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-medium">
                        {r.kind === 'facture' ? (
                          <Receipt className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                        ) : (
                          <Wallet className="h-3.5 w-3.5 shrink-0 text-primary" />
                        )}
                        {r.number}
                      </div>
                      {r.familyRef && (
                        <div className="text-xs font-normal text-muted-foreground">
                          <Users className="mr-0.5 inline h-3 w-3" /> {r.familyRef}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                      {fmt(r.issuedAt)}
                    </TableCell>
                    <TableCell className="text-sm font-medium">{r.student ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.parentName ?? '—'}
                    </TableCell>
                    {/* Les mois se résument : la liste entière faisait trois
                        lignes de haut et repoussait le montant hors de vue. */}
                    <TableCell className="text-xs text-muted-foreground">
                      <Periodes detail={r.detail} />
                    </TableCell>
                    {/* « 0 DH » se lit comme une panne. C'en est pourtant une
                        réponse juste : un reçu de frais d'inscription récapitule
                        ce que la facture a REÇU, et vaut zéro tant que la famille
                        n'a rien versé. En gris, avec la raison au survol, il cesse
                        de ressembler à un montant perdu. */}
                    <TableCell
                      className={cn(
                        'whitespace-nowrap text-right font-semibold tabular-nums',
                        !r.amount && 'font-normal text-muted-foreground'
                      )}
                      title={!r.amount ? "Aucun versement reçu à ce jour — le montant suivra les paiements" : undefined}
                    >
                      {money(r.amount)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Voir / imprimer"
                        onClick={(e) => { e.stopPropagation(); setOpen({ kind: r.kind, id: r.id }); }}
                      >
                        <Printer className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className={cn('text-xs text-muted-foreground')}>
        Un reçu <strong>scolarité</strong> (ENC-/FAM-) correspond à un versement encaissé. Un reçu{' '}
        <strong>frais d'inscription</strong> (REC-) récapitule tout ce que la facture a reçu — son
        montant évolue à chaque versement.
      </p>

      {open && <ReceiptDocument kind={open.kind} id={open.id} onClose={() => setOpen(null)} />}
    </div>
  );
}
