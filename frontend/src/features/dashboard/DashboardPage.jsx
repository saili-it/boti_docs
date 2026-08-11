import { Link } from 'react-router';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Users,
  GraduationCap,
  ClipboardList,
  UserPlus,
  ArrowUpRight,
  Baby,
  Inbox,
  ClipboardCheck,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth.store';
import { useDashboard } from './dashboard.api';

const fmtInt = (n) => new Intl.NumberFormat('fr-FR').format(n ?? 0);
const fmtMoney = (n) => `${new Intl.NumberFormat('fr-FR').format(Math.round(n ?? 0))} DH`;

// Tiles tinted with the Jean Cocteau logo palette (cyan → green → gold), with
// the highlighted one in the primary blue.
/**
 * Les tuiles POSSIBLES. Celles dont le serveur ne rend rien disparaissent.
 *
 * `null` veut dire « pas pour vous », pas « zéro » : afficher « 0 employé » à
 * qui n'a pas le droit de lire les RH serait un mensonge — l'école en a douze —
 * et un mensonge d'autant plus tenace qu'il a l'air d'une donnée.
 */
const STAT_CARDS = [
  { key: 'students', label: 'Élèves', icon: Baby, to: '/students', tone: 'cyan' },
  { key: 'employees', label: 'Employés', icon: Users, to: '/employees', tone: 'green' },
  { key: 'classes', label: 'Classes', icon: GraduationCap, to: '/classes', tone: 'amber' },
  { key: 'inscriptionsPending', label: 'Inscriptions à valider', icon: ClipboardList, to: '/inscriptions', tone: 'blue' },
];

const TONE = {
  cyan: 'bg-gradient-to-br from-brand-cyan to-brand-cyan/80 text-white',
  green: 'bg-gradient-to-br from-brand-green to-brand-green/80 text-white',
  amber: 'bg-gradient-to-br from-brand-yellow to-brand-yellow/80 text-amber-950',
  blue: 'bg-gradient-to-br from-primary to-brand-dark text-primary-foreground',
};

const GENDER_COLORS = ['hsl(var(--brand-cyan))', 'hsl(var(--brand-yellow))', 'hsl(var(--muted-foreground))'];

const INS_STATUS = {
  pending_validation: { label: 'À valider', variant: 'warning' },
  validated: { label: 'Validée', variant: 'secondary' },
  completed: { label: 'Terminée', variant: 'success' },
  rejected: { label: 'Rejetée', variant: 'muted' },
};

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError } = useDashboard();

  const counts = data?.counts ?? {};
  const gender = data?.gender ?? { male: 0, female: 0, unknown: 0 };
  const totalStudents = gender.male + gender.female + gender.unknown;
  // null = the caller may not see money (the server withholds it); [] = allowed
  // but nothing collected yet. The two must not look the same on screen.
  const canSeeRevenue = data?.revenue != null;
  const revenue = data?.revenue ?? [];
  const hasRevenue = revenue.some((r) => r.total > 0);
  // `null` = le serveur retient le bloc (droit manquant) ; `[]` = permis mais
  // vide. Les deux ne doivent pas se ressembler à l'écran.
  const recent = data?.recentInscriptions;
  const appel = data?.appel;
  // Un périmètre restreint change le SENS des chiffres : ce sont ses classes,
  // pas celles de l'école. Ne pas le dire fait lire les mauvais nombres.
  const restreint = data?.perimetre?.toutes === false;
  const cartes = STAT_CARDS.filter((c) => counts[c.key] != null);

  const genderData = [
    { name: 'Garçons', value: gender.male },
    { name: 'Filles', value: gender.female },
    ...(gender.unknown ? [{ name: 'Non précisé', value: gender.unknown }] : []),
  ];

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Bienvenue{user ? `, ${user.name ?? user.email}` : ''}.
        {data?.year?.label ? ` Année ${data.year.label}.` : ''}
        {restreint && ' Les chiffres portent sur vos classes, pas sur tout l’établissement.'}
      </p>

      {/* L'appel du jour : pour un enseignant, la seule chose de cet écran sur
          laquelle il peut agir MAINTENANT. Placé avant les compteurs, qui ne
          se regardent qu'une fois. */}
      {appel && appel.dues > 0 && (
        <Link
          to="/absences"
          className={`group flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${
            appel.restantes > 0
              ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white'
              : 'bg-gradient-to-br from-emerald-600 to-emerald-700 text-white'
          }`}
        >
          <span className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/25">
              <ClipboardCheck className="h-6 w-6" />
            </span>
            <span>
              <span className="block text-lg font-bold leading-tight">
                {appel.restantes > 0
                  ? `${appel.restantes} appel${appel.restantes > 1 ? 's' : ''} à faire aujourd'hui`
                  : "Tous les appels du jour sont faits"}
              </span>
              <span className="block text-sm opacity-90">
                {appel.faites}/{appel.dues} séances saisies
              </span>
            </span>
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold">
            Ouvrir l'appel
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      {isError && (
        <Card>
          <CardContent className="py-8 text-center text-destructive">
            Échec du chargement du tableau de bord.
          </CardContent>
        </Card>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cartes.map(({ key, label, icon: Icon, to, tone }) => (
          <Link
            key={key}
            to={to}
            className={`group rounded-2xl p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${TONE[tone]}`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-3xl font-extrabold leading-tight">
                  {isLoading ? '—' : fmtInt(counts[key])}
                </p>
                <p className="mt-1 text-sm font-medium opacity-90">{label}</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/25">
                <Icon className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-3 flex items-center gap-1 text-xs font-medium opacity-80">
              Voir <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        ))}
      </div>

      {/* Donut + revenue */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Gender donut */}
        <Card className="lg:col-span-1">
          <CardContent className="p-5">
            <h3 className="mb-1 text-base font-bold">Élèves</h3>
            <p className="mb-2 text-xs text-muted-foreground">Répartition par genre</p>
            {totalStudents === 0 ? (
              <EmptyMini label="Aucun élève" />
            ) : (
              <>
                <div className="relative h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={genderData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={58}
                        outerRadius={80}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {genderData.map((_, i) => (
                          <Cell key={i} fill={GENDER_COLORS[i]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v, n) => [fmtInt(v), n]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xs text-muted-foreground">Total</span>
                    <span className="text-2xl font-extrabold">{fmtInt(totalStudents)}</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-center gap-6 text-sm">
                  <Legend color={GENDER_COLORS[0]} label="Garçons" value={gender.male} />
                  <Legend color={GENDER_COLORS[1]} label="Filles" value={gender.female} />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Revenue area chart — hidden entirely for a role without finance:read,
            rather than shown empty as if the école had collected nothing. */}
        {canSeeRevenue && (
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Recettes</h3>
                <p className="text-xs text-muted-foreground">Encaissements par mois</p>
              </div>
              {hasRevenue && (
                <Badge variant="secondary">
                  {fmtMoney(revenue.reduce((s, r) => s + r.total, 0))}
                </Badge>
              )}
            </div>
            {!hasRevenue ? (
              <EmptyMini label="Aucun encaissement pour le moment" className="h-48" />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenue} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                    <XAxis dataKey="key" tickLine={false} axisLine={false} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="hsl(var(--muted-foreground))" width={48}
                      tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                    <Tooltip formatter={(v) => [fmtMoney(v), 'Recettes']} />
                    <Area type="monotone" dataKey="total" stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#rev)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
        )}
      </div>

      {/* Les dernières inscriptions — seulement pour qui les gère.
          `null` = le serveur retient le bloc ; afficher la carte vide inviterait
          à cliquer « Tout voir » vers un écran qui répondrait 403. */}
      {recent != null && (
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold">Dernières inscriptions</h3>
            <Link to="/inscriptions" className="text-sm font-medium text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          {(recent ?? []).length === 0 ? (
            <EmptyMini label="Aucune inscription récente" />
          ) : (
            <ul className="divide-y">
              {(recent ?? []).map((r) => {
                const st = INS_STATUS[r.status] ?? { label: r.status, variant: 'muted' };
                return (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      <UserPlus className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {r.level ?? 'Niveau non défini'}
                        {r.type === 'reinscription' ? ' · Réinscription' : ''}
                      </p>
                    </div>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  );
}

function Legend({ color, label, value }) {
  return (
    <div className="flex items-center gap-2">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{fmtInt(value)}</span>
    </div>
  );
}

function EmptyMini({ label, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center py-8 text-center text-muted-foreground ${className}`}>
      <Inbox className="mb-2 h-7 w-7 opacity-50" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
