import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  UserPlus, Link2, ClipboardCheck, ChevronRight, Search, Users, Wallet,
  FileText, CheckCircle2, Clock, XCircle, TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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

/**
 * Les quatre états d'un dossier, en APLAT PLEIN.
 *
 * Décision explicite du client : un état se lit sans lire. Sur une table de
 * cinquante lignes, une teinte pâle oblige à déchiffrer le mot ; une couleur
 * pleine se compte du regard, et « à encaisser » saute aux yeux sans être cherché.
 */
const STATUS_META = {
  pending_validation: { label: 'en attente', ton: 'bg-slate-500' },
  validated: { label: 'à encaisser', ton: 'bg-amber-500' },
  completed: { label: 'complétée', ton: 'bg-emerald-600' },
  rejected: { label: 'rejetée', ton: 'bg-red-600' },
};

/** Le chemin d'admission, dans l'ordre où un dossier le parcourt. « Rejetée » n'en est pas une étape. */
const FUNNEL = [
  { status: 'pending_validation', label: 'En attente de validation', tone: 'bg-slate-400' },
  { status: 'validated', label: 'Facturées, à encaisser', tone: 'bg-amber-500' },
  { status: 'completed', label: 'Complétées — élève créé', tone: 'bg-emerald-600' },
];

/** Les initiales d'un candidat — de quoi reconnaître une ligne sans la lire. */
const initiales = (i) =>
  `${(i?.lastName ?? '?')[0] ?? ''}${(i?.firstName ?? '')[0] ?? ''}`.toUpperCase();

/**
 * Suivi des inscriptions — les dossiers d'admission des NOUVEAUX élèves, et les
 * chiffres qui les décrivent.
 *
 * Répond, dans cet ordre : combien de dossiers et où sont-ils bloqués (l'entonnoir),
 * ce que ça a rapporté (l'argent), quels niveaux se remplissent (la répartition),
 * puis les dossiers eux-mêmes.
 *
 * Tout se calcule depuis LA SEULE liste que l'API renvoie déjà — elle porte la
 * facture, le niveau et le test de chaque dossier — de sorte que les chiffres ne
 * peuvent jamais contredire la table qui est dessous, et que la page coûte une
 * seule requête.
 */
export default function InscriptionsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [yearId, setYearId] = useState('');

  const { data: years } = academicYearsResource.useList();
  // Toute l'année est chargée une fois ; les onglets d'état filtrent sur place,
  // si bien que changer d'onglet ne relance aucune requête et que les chiffres
  // restent calculés sur la même population.
  const { data: inscriptions, isLoading } = inscriptionsResource.useList({
    type: 'new',
    ...(yearId ? { academicYearId: yearId } : {}),
  });

  const all = useMemo(() => inscriptions ?? [], [inscriptions]);

  /** Tous les chiffres de la page, depuis la seule liste ci-dessus. */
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
      // Le plus gros niveau en premier — la lecture utile est « où vont-ils ».
      byLevel: [...byLevel.entries()].sort((a, b) => b[1] - a[1]),
      billed,
      paid,
      rest: Math.max(0, billed - paid),
      tested,
      awaitingTest,
      thisMonth,
    };
  }, [all]);

  // La population propre à la table : l'onglet, puis la recherche.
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

  /** Où s'ouvre un dossier : sa famille s'il en a une, son encaissement sinon. */
  const openDossier = (ins) =>
    ins.prospect?.id
      ? navigate(`/prospects/${ins.prospect.id}`)
      : navigate(`/finance/encaissements?dossier=${ins.id}`);

  const maxLevel = stats.byLevel[0]?.[1] ?? 0;
  const funnelMax = Math.max(...FUNNEL.map((f) => stats.byStatus[f.status] ?? 0), 1);

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-2xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <FileText className="h-4 w-4" /> Suivi des inscriptions
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {isLoading ? '…' : <span className="tabular-nums">{stats.total}</span>}{' '}
                dossier{stats.total > 1 ? 's' : ''} d'admission
              </h1>
              {!isLoading && (
                <p className="mt-1.5 text-sm opacity-90">
                  {stats.total === 0
                    ? "Aucun dossier de nouvel élève sur cette période."
                    : (stats.byStatus.pending_validation ?? 0) + (stats.byStatus.validated ?? 0) === 0
                      ? 'Aucun dossier en attente — tout est traité.'
                      : <><strong className="text-base tabular-nums">
                        {(stats.byStatus.pending_validation ?? 0) + (stats.byStatus.validated ?? 0)}
                      </strong> à traiter · {money(stats.rest)} restant à encaisser</>}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={yearId}
                onChange={(e) => setYearId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                <option value="">Toutes les années</option>
                {(years || []).map((y) => (
                  <option key={y.id} value={y.id}>{y.label}</option>
                ))}
              </select>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => navigate('/prospects/new')}
                  className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
                >
                  <UserPlus className="h-4 w-4" /> Nouveau prospect
                </button>
              )}
            </div>
          </div>

          {/* L'avancement : la part des dossiers arrivés au bout. */}
          {!isLoading && stats.total > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{
                    width: `${Math.round(((stats.byStatus.completed ?? 0) / stats.total) * 100)}%`,
                  }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {stats.byStatus.completed ?? 0}/{stats.total}
              </span>
            </div>
          )}
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[86px] animate-pulse rounded-2xl bg-muted/60" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-52 animate-pulse rounded-2xl bg-muted/60" />
            <div className="h-52 animate-pulse rounded-2xl bg-muted/60" />
          </div>
          <div className="h-72 animate-pulse rounded-2xl bg-muted/60" />
        </div>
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
            {/* La recherche : le geste le plus fréquent de l'écran, donc le
                champ le plus haut et le plus large de la barre. */}
            <div className="relative min-w-56 flex-1 sm:max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-11 pl-10"
                placeholder="Chercher un candidat, un parent…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {!rows.length ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
                <FileText className="h-10 w-10 opacity-40" />
                <p className="text-base font-semibold">
                  {search
                    ? 'Aucun dossier ne correspond'
                    : status === 'all'
                      ? 'Aucun dossier d’admission'
                      : 'Aucun dossier dans cet état'}
                </p>
                <p className="max-w-lg text-sm text-muted-foreground">
                  {search
                    ? 'La recherche porte sur le nom du candidat, celui du parent et le niveau — et elle se cumule avec l’onglet sélectionné.'
                    : status === 'all'
                      ? 'Un dossier naît d’un prospect validé : c’est là que la famille et ses élèves sont saisis, puis envoyés à la finance.'
                      : 'Les dossiers existent, mais aucun n’est à cette étape du parcours. L’onglet « Tous » les montre tous.'}
                </p>
                {!search && status === 'all' && canWrite && (
                  <Button className="mt-2" onClick={() => navigate('/prospects/new')}>
                    <UserPlus className="h-4 w-4" /> Nouveau prospect
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <CardContent className="overflow-x-auto p-0">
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
                            {/* Les initiales : reconnaître une ligne au balayage,
                                avant même d'avoir lu le nom. */}
                            <div className="flex items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                                {initiales(ins)}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate font-semibold">
                                  {ins.lastName} {ins.firstName}
                                </div>
                                {ins.contactName && (
                                  <div className="truncate text-xs text-muted-foreground">
                                    {ins.contactName}
                                  </div>
                                )}
                              </div>
                            </div>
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
                            <span
                              className={cn(
                                'inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white',
                                STATUS_META[ins.status]?.ton ?? 'bg-slate-500'
                              )}
                            >
                              {STATUS_META[ins.status]?.label ?? ins.status}
                            </span>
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

/** Les tons d'un KPI, en aplat plein comme le reste des états de l'écran. */
const KPI_TONE = {
  good: 'bg-emerald-600 text-white',
  warn: 'bg-amber-500 text-white',
  neutral: 'bg-primary text-primary-foreground',
};

/** Un chiffre-titre : ce que c'est, combien, et le détail derrière. */
function Kpi({ icon: Icon, label, value, hint, tone = 'neutral', compact = false }) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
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

/** L'état du test : copier le lien public (en attente) ou montrer le score. */
function TestCell({ inscription }) {
  const attempt = inscription.testAttempts?.[0];
  if (!attempt) return <span className="text-muted-foreground">—</span>;

  const link = `${window.location.origin}/test/${attempt.token}`;
  const copy = async (e) => {
    e.stopPropagation(); // ne pas déclencher la navigation de la ligne
    if (await copyText(link)) return toast.success('Lien du test copié');
    toast.error('Copie automatique impossible — copiez le lien affiché');
    window.prompt('Lien du test (Ctrl+C pour copier) :', link);
  };

  if (attempt.status === 'submitted') {
    const pct = attempt.scorePercent ?? 0;
    return (
      <span
        title={`${attempt.score}/${attempt.maxScore}`}
        className={cn(
          'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white',
          pct >= 50 ? 'bg-emerald-600' : 'bg-amber-500'
        )}
      >
        <ClipboardCheck className="h-3 w-3" />
        {attempt.score}/{attempt.maxScore} ({pct}%)
      </span>
    );
  }
  return (
    <Button variant="outline" size="sm" onClick={copy} title="Copier le lien du test">
      <Link2 className="mr-1 h-3.5 w-3.5" /> Lien test
    </Button>
  );
}
