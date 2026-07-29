import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Receipt, TrendingUp, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt } from '@/lib/utils';
import { usePaymentsJournal } from '@/features/schooling/schooling.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const METHOD_LABEL = { cash: 'Espèces', cheque: 'Chèque', virement: 'Virement', carte: 'Carte' };
const METHODS = Object.keys(METHOD_LABEL);

/**
 * Journal des paiements — the chronological log of every payment received across
 * the école. Finance-owned (finance:read). Filterable by date range + method,
 * with a running total and a per-method breakdown.
 */
export default function PaymentsJournalPage() {
  const navigate = useNavigate();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [method, setMethod] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState(''); // debounced value sent to the API

  // Debounce the search box so we don't refetch on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading } = usePaymentsJournal({ from, to, method, q });
  const rows = data?.payments ?? [];
  const byMethod = data?.byMethod ?? {};

  const reset = () => { setFrom(''); setTo(''); setMethod(''); setSearch(''); };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold">Journal des paiements</h1>
        <p className="text-sm text-muted-foreground">
          Tous les encaissements enregistrés, du plus récent au plus ancien.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-5">
          <div className="min-w-[220px] flex-1 space-y-1">
            <Label className="text-xs">Rechercher (élève ou parent)</Label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Nom d'élève, nom ou téléphone du parent…"
                value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Méthode</Label>
            <Select className="w-40" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Toutes</option>
              {METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
            </Select>
          </div>
          {(from || to || method || search) && (
            <Button variant="outline" size="sm" onClick={reset}>Réinitialiser</Button>
          )}
        </CardContent>
      </Card>

      {/* Totals */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 pt-5">
            <div className="rounded-lg bg-primary/10 p-2 text-primary"><TrendingUp className="h-5 w-5" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Total encaissé</p>
              <p className="text-lg font-semibold">{money(data?.total)}</p>
              <p className="text-xs text-muted-foreground">{data?.count ?? 0} paiement(s)</p>
            </div>
          </CardContent>
        </Card>
        {METHODS.map((m) => (
          <Card key={m}>
            <CardContent className="pt-5">
              <p className="text-xs text-muted-foreground">{METHOD_LABEL[m]}</p>
              <p className="text-lg font-semibold">{money(byMethod[m] ?? 0)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Journal */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <Receipt className="h-8 w-8" />
            <p>Aucun paiement {from || to || method || search ? 'pour ces critères' : 'enregistré'}.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Élève</TableHead>
                  <TableHead>Parent</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Pièce / mois réglés</TableHead>
                  <TableHead>Méthode</TableHead>
                  <TableHead>Référence</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow
                    key={`${p.kind}-${p.id}`}
                    className={p.inscriptionId ? 'cursor-pointer hover:bg-muted/40' : ''}
                    onClick={() => p.inscriptionId && navigate(`/finance/encaissements?dossier=${p.inscriptionId}`)}
                  >
                    <TableCell>{fmt(p.paidAt)}</TableCell>
                    <TableCell className="font-medium">{p.student ?? '—'}</TableCell>
                    <TableCell>
                      {p.parentName ?? '—'}
                      {p.parentPhone && <span className="block text-xs text-muted-foreground">{p.parentPhone}</span>}
                    </TableCell>
                    <TableCell>
                      {p.kind === 'scolarite'
                        ? <Badge variant="info">Scolarité</Badge>
                        : <Badge variant="secondary">Inscription</Badge>}
                    </TableCell>
                    <TableCell>
                      <span className="block">{p.label ?? p.factureNumber ?? '—'}</span>
                      {p.detail && <span className="block text-xs text-muted-foreground">{p.detail}</span>}
                    </TableCell>
                    <TableCell><Badge variant="secondary">{METHOD_LABEL[p.method] ?? p.method}</Badge></TableCell>
                    <TableCell>{p.reference || '—'}</TableCell>
                    <TableCell className="text-right font-medium">{money(p.amount)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/40">
                  <TableCell colSpan={7} className="font-semibold">Total</TableCell>
                  <TableCell className="text-right font-semibold">{money(data?.total)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
