import { useParams, useNavigate } from 'react-router';
import { ArrowLeft, Users, UserX, AlertTriangle, IdCard } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { useClassDetail } from './classes.api';

const genderLabel = (g) => (g === 'M' ? 'Garçon' : g === 'F' ? 'Fille' : '—');

const initiales = (e) =>
  `${(e?.lastName ?? '?')[0] ?? ''}${(e?.firstName ?? '')[0] ?? ''}`.toUpperCase();

/**
 * Une classe et sa liste.
 *
 * L'écran répond à deux questions, et l'ordre compte : « qui est là » d'abord,
 * « qui n'a pas de code Massar » ensuite. Le second est le trou qu'on vient
 * boucher en secrétariat, parce qu'un code manquant bloquera l'export officiel
 * en fin de trimestre — il est donc signalé sur la ligne ET compté en tête,
 * plutôt que caché derrière un tiret gris.
 */
export default function ClassDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: cls, isLoading, error } = useClassDetail(id);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-40 animate-pulse rounded-2xl bg-muted/60" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate('/classes')}>
          <ArrowLeft className="h-4 w-4" /> Retour
        </Button>
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <AlertTriangle className="h-10 w-10 text-amber-700 opacity-70" />
            <p className="text-base font-semibold text-amber-900">
              {error.message || 'Classe introuvable.'}
            </p>
            <p className="max-w-lg text-sm text-amber-900/80">
              Une classe supprimée, ou qui appartient à un autre établissement, ne s'ouvre pas —
              et une classe hors de votre périmètre d'enseignement non plus.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const s = cls.stats ?? { total: 0, male: 0, female: 0 };
  const inconnus = s.unknown ?? 0;
  const pct = (n) => (s.total ? Math.round((n / s.total) * 100) : 0);
  const capacite = Number(cls.capacity) || 0;
  const sansMassar = (cls.students ?? []).filter((st) => !st.masarCode).length;

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/classes')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Toutes les classes
          </button>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold leading-tight tracking-tight">
                {cls.displayName}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                {cls.level?.labelFr && (
                  <span className="rounded-full bg-white/15 px-2.5 py-1">{cls.level.labelFr}</span>
                )}
                {cls.site?.name && (
                  <span className="rounded-full bg-white/15 px-2.5 py-1">{cls.site.name}</span>
                )}
                {cls.academicYear?.label && (
                  <span className="rounded-full bg-white/15 px-2.5 py-1">
                    {cls.academicYear.label}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-black/15 px-4 py-2.5">
              <Users className="h-5 w-5" />
              <span className="text-xl font-bold tabular-nums">
                {s.total}
                {capacite > 0 && (
                  <span className="text-sm font-medium opacity-80">/{capacite}</span>
                )}
              </span>
              <span className="text-xs opacity-85">élèves</span>
            </div>
          </div>

          {/* Le remplissage par rapport à la capacité : c'est la question qu'on
              se pose en cherchant où placer un nouvel inscrit. */}
          {capacite > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round((s.total / capacite) * 100))}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {s.total > capacite
                  ? `+${s.total - capacite}`
                  : `${capacite - s.total} place${capacite - s.total > 1 ? 's' : ''}`}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* ==================================================== les compteurs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Élèves" value={s.total} icone={Users} />
        <StatCard label="Filles" value={s.female} sub={`${pct(s.female)}%`} teinte="bg-rose-500" />
        <StatCard label="Garçons" value={s.male} sub={`${pct(s.male)}%`} teinte="bg-primary" />
      </div>

      {/* Les deux manques qui coûtent cher plus tard, en aplat plein : un genre
          non renseigné fausse les statistiques officielles, un code Massar
          absent bloque l'export des notes. */}
      {(inconnus > 0 || sansMassar > 0) && (
        <div className="flex flex-wrap gap-2">
          {sansMassar > 0 && (
            <span className="flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-sm font-bold text-white">
              <IdCard className="h-4 w-4" />
              {sansMassar} élève{sansMassar > 1 ? 's' : ''} sans code Massar
            </span>
          )}
          {inconnus > 0 && (
            <span className="flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-sm font-bold text-white">
              <AlertTriangle className="h-4 w-4" />
              {inconnus} élève{inconnus > 1 ? 's' : ''} sans genre renseigné
            </span>
          )}
        </div>
      )}

      {/* ==================================================== la liste */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="flex items-center gap-2 border-b bg-muted/30 px-4 py-3 text-sm font-semibold">
            <Users className="h-4 w-4 text-muted-foreground" /> Élèves de la classe
            <span className="ml-auto text-xs font-medium tabular-nums text-muted-foreground">
              {cls.students?.length ?? 0}
            </span>
          </div>

          {!cls.students?.length ? (
            <div className="flex flex-col items-center gap-2.5 py-16 text-center">
              <UserX className="h-10 w-10 opacity-40" />
              <p className="text-base font-semibold">Aucun élève affecté à cette classe</p>
              <p className="max-w-lg text-sm text-muted-foreground">
                Une classe existe avant d'être remplie : l'affectation se fait à l'inscription, ou
                en une fois depuis la génération des classes.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Nom</TableHead>
                    <TableHead>Prénom</TableHead>
                    <TableHead>Genre</TableHead>
                    <TableHead>Code Massar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cls.students.map((st, i) => (
                    <TableRow key={st.id} className="hover:bg-muted/30">
                      <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                        {i + 1}
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                            {initiales(st)}
                          </span>
                          <span className="font-semibold">{st.lastName}</span>
                        </span>
                      </TableCell>
                      <TableCell>{st.firstName}</TableCell>
                      <TableCell>
                        <Badge variant={st.gender === 'M' || st.gender === 'F' ? 'muted' : 'warning'}>
                          {genderLabel(st.gender)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className={cn(
                          'tabular-nums',
                          !st.masarCode && 'text-xs font-semibold text-amber-700'
                        )}>
                          {st.masarCode || 'Non renseigné'}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, sub, teinte, icone: Icone }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3.5 p-5">
        <span className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white',
          teinte ?? 'bg-muted-foreground/70'
        )}>
          {Icone ? <Icone className="h-5 w-5" /> : <Users className="h-5 w-5" />}
        </span>
        <span className="min-w-0">
          <span className="block text-2xl font-bold leading-none tabular-nums">{value}</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            {label}{sub && <span className="ml-1 tabular-nums">({sub})</span>}
          </span>
        </span>
      </CardContent>
    </Card>
  );
}
