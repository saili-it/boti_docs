import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  UserPlus, Link2, ClipboardCheck, ChevronRight, Search, Users, Wallet,
  FileText, CheckCircle2, Clock, XCircle, TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { inscriptionsResource, academicYearsResource } from '@/lib/resources';
import { copyText, formatDate as fmt, cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const STATUS_TABS = [
  { value: 'all', label: 'Tous' },
  { value: 'pending_validation', label: 'En attente' },
  { value: 'validated', label: 'À encaisser' },
  { value: 'completed', label: 'Complétées' },
  { value: 'rejected', label: 'Rejetées' },
];

const STATUS_LABEL = {
  pending_validation: 'en attente',
  validated: 'à encaisser',
  completed: 'complétée',
  rejected: 'rejetée',
};
const statusVariant = (s) =>
  s === 'completed' ? 'success' : s === 'validated' ? 'warning' : s === 'rejected' ? 'muted' : 'secondary';

/** The admission path, in the order a dossier walks it. Rejected is not a step. */
const FUNNEL = [
  { status: 'pending_validation', label: 'En attente de validation', tone: 'bg-slate-400' },
  { status: 'validated', label: 'Facturées, à encaisser', tone: 'bg-amber-400' },
  { status: 'completed', label: 'Complétées — élève créé', tone: 'bg-green-600' },
];

/**
 * Suivi des inscriptions — the admission dossiers of NEW students, with the
 * figures that describe them.
 *
 * Answers, in this order: how many dossiers are there and where are they stuck
 * (the funnel), what has that brought in (the money), which niveaux are filling
 * up (the distribution), and then the dossiers themselves.
 *
 * Everything is computed from the ONE list the API already returns — it carries
 * the facture, the niveau and the test with each dossier — so the figures can
 * never disagree with the table under them, and the page costs a single request.
 */
export default function InscriptionsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [yearId, setYearId] = useState('');

  const { data: years } = academicYearsResource.useList();
  // The whole année is fetched once; the status tabs filter in place, so
  // switching tab never re-queries and the figures stay on the same population.
  const { data: inscriptions, isLoading } = inscriptionsResource.useList({
    type: 'new',
    ...(yearId ? { academicYearId: yearId } : {}),
  });

  const all = useMemo(() => inscriptions ?? [], [inscriptions]);

  /** Every figure on the page, from the single list above. */
  const stats = useMemo(() => {
    const byStatus = {};
    const byLevel = new Map();
    let billed = 0;
    let paid = 0;
    let tested = 0;
    let awaitingTest = 0;
    let thisMonth = 0;

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    for (const i of all) {
      byStatus[i.status] = (byStatus[i.status] ?? 0) + 1;

      const level = i.level?.labelFr ?? 'Sans niveau';
      byLevel.set(level, (byLevel.get(level) ?? 0) + 1);

      if (i.facture) {
        billed += Number(i.facture.totalAmount) || 0;
        paid += Number(i.facture.paidAmount) || 0;
      }

      const attempt = i.testAttempts?.[0];
      if (attempt) (attempt.status === 'submitted' ? tested++ : awaitingTest++);

      if (i.createdAt && new Date(i.createdAt) >= monthStart) thisMonth += 1;
    }

    return {
      total: all.length,
      byStatus,
      // Biggest niveau first — the useful reading is "where are they going".
      byLevel: [...byLevel.entries()].sort((a, b) => b[1] - a[1]),
      billed,
      paid,
      rest: Math.max(0, billed - paid),
      tested,
      awaitingTest,
      thisMonth,
    };
  }, [all]);

  // The table's own population: the tab, then the search box.
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter((i) => status === 'all' || i.status === status)
      .filter((i) =>
        !q ||
        `${i.lastName} ${i.firstName} ${i.contactName ?? ''} ${i.level?.labelFr ?? ''}`
          .toLowerCase()
          .includes(q)
      );
  }, [all, status, search]);

  /** Where a dossier opens: its famille if it has one, its encaissement if not. */
  const openDossier = (ins) =>
    ins.prospect?.id
      ? navigate(`/prospects/${ins.prospect.id}`)
      : navigate(`/finance/encaissements?dossier=${ins.id}`);

  const maxLevel = stats.byLevel[0]?.[1] ?? 0;
  const funnelMax = Math.max(...FUNNEL.map((f) => stats.byStatus[f.status] ?? 0), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h1 className="text-xl font-bold tracking-tight">Inscriptions</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Les dossiers d'admission des nouveaux élèves : validés puis facturés, encaissés,
            signés — le reçu est émis et l'élève créé.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="h-9 w-auto min-w-40"
            value={yearId}
            onChange={(e) => setYearId(e.target.value)}
          >
            <option value="">Toutes les années</option>
            {(years || []).map((y) => (
              <option key={y.id} value={y.id}>{y.label}</option>
            ))}
          </Select>
          {canWrite && (
            <Button onClick={() => navigate('/prospects/new')}>
              <UserPlus className="h-4 w-4" /> Nouveau prospect
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <>
          {/* Les chiffres. */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              icon={FileText}
              tone="neutral"
              label="Dossiers"
              value={stats.total}
              hint={stats.thisMonth > 0 ? `dont ${stats.thisMonth} ce mois-ci` : 'aucun ce mois-ci'}
            />
            <Kpi
              icon={Clock}
              tone="warn"
              label="À traiter"
              value={(stats.byStatus.pending_validation ?? 0) + (stats.byStatus.validated ?? 0)}
              hint={`${stats.byStatus.pending_validation ?? 0} à valider · ${stats.byStatus.validated ?? 0} à encaisser`}
            />
            <Kpi
              icon={CheckCircle2}
              tone="good"
              label="Complétées"
              value={stats.byStatus.completed ?? 0}
              hint={
                stats.total
                  ? `${Math.round(((stats.byStatus.completed ?? 0) / stats.total) * 100)} % des dossiers`
                  : '—'
              }
            />
            <Kpi
              icon={Wallet}
              tone={stats.rest > 0 ? 'warn' : 'good'}
              label="Reste à encaisser"
              value={money(stats.rest)}
              hint={`${money(stats.paid)} encaissés sur ${money(stats.billed)}`}
              compact
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Où les dossiers sont bloqués. */}
            <Card>
              <CardContent className="p-5">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <TrendingUp className="h-4 w-4 text-primary" /> Parcours des dossiers
                </h2>
                <div className="space-y-2.5">
                  {FUNNEL.map((f) => {
                    const n = stats.byStatus[f.status] ?? 0;
                    return (
                      <div key={f.status}>
                        <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-muted-foreground">{f.label}</span>
                          <span className="font-semibold tabular-nums">{n}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn('h-full rounded-full transition-all', f.tone)}
                            style={{ width: `${(n / funnelMax) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                  {(stats.byStatus.rejected ?? 0) > 0 && (
                    <span className="flex items-center gap-1">
                      <XCircle className="h-3.5 w-3.5" />
                      {stats.byStatus.rejected} rejetée{stats.byStatus.rejected > 1 ? 's' : ''}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    {stats.tested} test{stats.tested > 1 ? 's' : ''} passé{stats.tested > 1 ? 's' : ''}
                    {stats.awaitingTest > 0 && ` · ${stats.awaitingTest} en attente`}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Où ils vont. */}
            <Card>
              <CardContent className="p-5">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <Users className="h-4 w-4 text-primary" /> Répartition par niveau
                </h2>
                {stats.byLevel.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Aucun dossier à répartir.</p>
                ) : (
                  <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {stats.byLevel.map(([label, n]) => (
                      <div key={label} className="flex items-center gap-2.5">
                        <span className="w-20 shrink-0 truncate text-xs text-muted-foreground">
                          {label}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${(n / maxLevel) * 100}%` }}
                          />
                        </div>
                        <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums">
                          {n}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Les dossiers. */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
              {STATUS_TABS.map((t) => {
                const n = t.value === 'all' ? stats.total : stats.byStatus[t.value] ?? 0;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setStatus(t.value)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                      status === t.value
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {t.label}
                    <span className="ml-1.5 text-xs opacity-60 tabular-nums">{n}</span>
                  </button>
                );
              })}
            </div>
            <div className="relative min-w-52 flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-8"
                placeholder="Rechercher un candidat, un parent…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {!rows.length ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                {search
                  ? 'Aucun dossier ne correspond à cette recherche.'
                  : status === 'all'
                    ? 'Aucune inscription.'
                    : 'Aucune inscription avec ce statut.'}
              </CardContent>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Candidat</TableHead>
                      <TableHead>Niveau</TableHead>
                      <TableHead>Reçu le</TableHead>
                      <TableHead>Test</TableHead>
                      <TableHead className="text-right">Facture</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="w-8" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((ins) => {
                      const f = ins.facture;
                      const rest = f
                        ? Math.max(0, Number(f.totalAmount) - Number(f.paidAmount))
                        : 0;
                      return (
                        <TableRow
                          key={ins.id}
                          className="cursor-pointer"
                          onClick={() => openDossier(ins)}
                        >
                          <TableCell>
                            <div className="font-semibold">{ins.lastName} {ins.firstName}</div>
                            {ins.contactName && (
                              <div className="text-xs text-muted-foreground">{ins.contactName}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            {ins.level?.labelFr ?? '—'}
                            <div className="text-xs text-muted-foreground">
                              {ins.academicYear?.label ?? ''}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                            {ins.createdAt ? fmt(ins.createdAt) : '—'}
                          </TableCell>
                          <TableCell><TestCell inscription={ins} /></TableCell>
                          <TableCell className="text-right">
                            {f ? (
                              <>
                                <div
                                  className={cn(
                                    'text-sm font-semibold tabular-nums',
                                    rest > 0 ? 'text-amber-600' : 'text-green-700'
                                  )}
                                >
                                  {rest > 0 ? money(rest) : 'Réglée'}
                                </div>
                                <div className="text-xs text-muted-foreground tabular-nums">
                                  {money(f.paidAmount)} / {money(f.totalAmount)}
                                </div>
                              </>
                            ) : (
                              <span className="text-sm text-muted-foreground">non facturée</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusVariant(ins.status)}>
                              {STATUS_LABEL[ins.status] ?? ins.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            <ChevronRight className="ml-auto h-4 w-4" />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

const KPI_TONE = {
  good: 'bg-green-100 text-green-700',
  warn: 'bg-amber-100 text-amber-700',
  neutral: 'bg-primary/10 text-primary',
};

/** One headline figure: what it is, how big, and the detail behind it. */
function Kpi({ icon: Icon, label, value, hint, tone = 'neutral', compact = false }) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            KPI_TONE[tone]
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div
            className={cn(
              'truncate font-bold tabular-nums',
              compact ? 'text-lg' : 'text-2xl'
            )}
          >
            {value}
          </div>
          {hint && <div className="truncate text-xs text-muted-foreground">{hint}</div>}
        </div>
      </CardContent>
    </Card>
  );
}

/** Test status for an inscription: copy the public link (pending) or show score. */
function TestCell({ inscription }) {
  const attempt = inscription.testAttempts?.[0];
  if (!attempt) return <span className="text-muted-foreground">—</span>;

  const link = `${window.location.origin}/test/${attempt.token}`;
  const copy = async (e) => {
    e.stopPropagation(); // don't trigger the row's navigate to the fiche
    if (await copyText(link)) return toast.success('Lien du test copié');
    toast.error('Copie automatique impossible — copiez le lien affiché');
    window.prompt('Lien du test (Ctrl+C pour copier) :', link);
  };

  if (attempt.status === 'submitted') {
    const pct = attempt.scorePercent ?? 0;
    return (
      <Badge variant={pct >= 50 ? 'success' : 'warning'} title={`${attempt.score}/${attempt.maxScore}`}>
        <ClipboardCheck className="mr-1 h-3 w-3" />
        {attempt.score}/{attempt.maxScore} ({pct}%)
      </Badge>
    );
  }
  return (
    <Button variant="outline" size="sm" onClick={copy} title="Copier le lien du test">
      <Link2 className="mr-1 h-3.5 w-3.5" /> Lien test
    </Button>
  );
}
