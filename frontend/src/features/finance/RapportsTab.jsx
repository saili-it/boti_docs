import { useState } from 'react';
import { TrendingUp, TrendingDown, Wallet, AlertTriangle, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useRevenue, useFacturation, useResultat, useArrearsSummary } from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const GROUPS = [
  { key: 'periode', label: 'Par mois' },
  { key: 'service', label: 'Par service' },
  { key: 'niveau', label: 'Par niveau' },
];

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
/** "2026-08" → "août 2026". The API keys months so they sort; humans don't read that. */
const prettyKey = (k, groupBy) => {
  if (groupBy !== 'periode') return k;
  const m = /^(\d{4})-(\d{2})$/.exec(k);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : k;
};

/**
 * Rapports financiers.
 *
 * BASE CAISSE, said on screen: every figure is money actually received, dated
 * by the day it came in. A parent who prepays the année lands entirely in that
 * month, not spread over the year they bought — which is what reconciles with a
 * bank statement, and what a comptable expects. The accrual view (droits
 * constatés) is the separate block below, deliberately not added to it.
 *
 * The breakdown is ONE series — "combien est entré" — so it is a single hue and
 * carries no legend: the heading names it. Nothing here is a pie, and the two
 * measures (recettes / dépenses) never share an axis.
 */
export default function RapportsTab() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [groupBy, setGroupBy] = useState('periode');

  const range = { from, to };
  const { data: revenue, isLoading } = useRevenue({ ...range, groupBy });
  const { data: resultat } = useResultat(range);
  const { data: facturation } = useFacturation();
  const { data: impayes } = useArrearsSummary();

  const groups = revenue?.groups ?? [];
  const max = Math.max(...groups.map((g) => g.amount), 0);

  const exportCsv = () => {
    if (!groups.length) return toast.error('Rien à exporter');
    const head = `${GROUPS.find((g) => g.key === groupBy)?.label ?? ''};Montant;Part`;
    const body = groups
      .map((g) => `${prettyKey(g.key, groupBy)};${g.amount};${g.share}%`)
      .join('\n');
    // BOM so Excel opens the accented labels correctly. Écrit en séquence
    // d'échappement plutôt qu'en caractère littéral : invisible dans l'éditeur,
    // il passait pour une coquille et le linter le refusait.
    const blob = new Blob([`\uFEFF${head}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recettes-${groupBy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Les chiffres de tête. */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={TrendingUp} tone="good" label="Recettes encaissées" value={money(resultat?.recettes ?? 0)} />
        <Kpi icon={TrendingDown} tone="neutral" label="Dépenses" value={money(resultat?.depenses ?? 0)} />
        <Kpi
          icon={Wallet}
          tone={(resultat?.solde ?? 0) >= 0 ? 'good' : 'warn'}
          label="Solde"
          value={money(resultat?.solde ?? 0)}
        />
        <Kpi icon={AlertTriangle} tone="warn" label="Reste à recouvrer" value={money(impayes?.totalDue ?? 0)} />
      </div>

      {/* Filtres — une seule rangée au-dessus du graphique. */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" className="w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input type="date" className="w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Répartition</Label>
            <div className="inline-flex items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
              {GROUPS.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGroupBy(g.key)}
                  className={cn(
                    'rounded-lg px-3 py-1 text-sm font-medium transition-colors',
                    groupBy === g.key
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
          <Button variant="outline" className="ml-auto" onClick={exportCsv}>
            <Download className="h-4 w-4" /> Exporter CSV
          </Button>
        </CardContent>
      </Card>

      {/* La répartition. Une série, une teinte, pas de légende : le titre la
          nomme. Les barres sont dans le tableau, donc la vue chiffrée et la vue
          graphique sont le même objet. */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold">
              Recettes encaissées — {GROUPS.find((g) => g.key === groupBy)?.label.toLowerCase()}
            </h2>
            <span className="text-sm tabular-nums text-muted-foreground">
              {revenue?.count ?? 0} versement{(revenue?.count ?? 0) > 1 ? 's' : ''} ·{' '}
              <strong className="text-foreground">{money(revenue?.total ?? 0)}</strong>
            </span>
          </div>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : !groups.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Aucune recette sur cette période.
            </p>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">
                Recettes encaissées, {GROUPS.find((g) => g.key === groupBy)?.label.toLowerCase()}
              </caption>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.key} className="align-middle">
                    <th scope="row" className="w-40 py-1.5 pr-3 text-left font-normal text-muted-foreground">
                      <span className="block truncate">{prettyKey(g.key, groupBy)}</span>
                    </th>
                    <td className="py-1.5">
                      {/* Mark: thin, rounded data-end, anchored to the baseline.
                          Recessive track, single hue — magnitude, not identity. */}
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${max > 0 ? (g.amount / max) * 100 : 0}%` }}
                          title={`${prettyKey(g.key, groupBy)} — ${money(g.amount)} (${g.share} %)`}
                        />
                      </div>
                    </td>
                    <td className="w-28 py-1.5 pl-3 text-right font-semibold tabular-nums">
                      {money(g.amount)}
                    </td>
                    <td className="w-14 py-1.5 pl-2 text-right text-xs tabular-nums text-muted-foreground">
                      {g.share} %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {revenue?.byMethod && Object.keys(revenue.byMethod).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Par mode :</span>
              {Object.entries(revenue.byMethod).map(([m, v]) => (
                <span key={m} className="tabular-nums">{m} {money(v)}</span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Droits constatés — l'autre base, énoncée comme telle. */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-1 text-sm font-semibold">Droits constatés</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Ce qui a été <strong>facturé</strong>, par opposition aux recettes ci-dessus qui sont
            ce qui est <strong>entré en caisse</strong>.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Doc title="Facture d'inscription" doc={facturation?.facture} />
            <Doc title="Échéancier (scolarité)" doc={facturation?.echeancier} />
          </div>
          {facturation?.note && (
            <p className="mt-3 text-xs text-muted-foreground">{facturation.note}</p>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Toutes les recettes sont en <strong>base caisse</strong> : datées du jour où l'argent est
        entré. Un parent qui règle l'année d'avance apparaît entièrement sur ce mois-là.
      </p>
    </div>
  );
}

function Doc({ title, doc }) {
  const billed = doc?.billed ?? 0;
  const paid = doc?.paid ?? 0;
  const pct = billed > 0 ? Math.round((paid / billed) * 100) : 0;
  return (
    <div className="rounded-xl border border-border/60 bg-muted/25 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{doc?.count ?? 0} document(s)</span>
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums">{money(billed)}</div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-xs tabular-nums">
        <span className="text-green-700">{money(paid)} encaissés</span>
        <span className={(doc?.rest ?? 0) > 0 ? 'text-amber-600' : 'text-muted-foreground'}>
          reste {money(doc?.rest ?? 0)}
        </span>
      </div>
    </div>
  );
}

const KPI_TONE = {
  good: 'bg-green-100 text-green-700',
  warn: 'bg-amber-100 text-amber-700',
  neutral: 'bg-primary/10 text-primary',
};

function Kpi({ icon: Icon, label, value, tone = 'neutral' }) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', KPI_TONE[tone])}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="truncate text-xl font-bold tabular-nums">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}
