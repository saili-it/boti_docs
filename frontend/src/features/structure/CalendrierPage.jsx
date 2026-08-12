import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { useMonth, useHolidays, useRemoveHoliday } from './calendrier.api';
import HolidayDialog, { CYCLES } from './HolidayDialog';

/**
 * Le calendrier de l'école — le mois en grille, les fermetures en couleur.
 *
 * L'écran de paramétrage dit la même chose sous forme de liste ; celui-ci le
 * MONTRE. « Combien de jours d'école en janvier », « le pont du 11 tombe-t-il
 * bien un lundi », « a-t-on oublié les vacances de printemps » sont des
 * questions qu'on ne lit pas dans un tableau — on les voit dans un mois.
 *
 * Chaque case reçoit son statut du SERVEUR, et du même `schoolDayStatus` qui
 * refusera une absence saisie ce jour-là. Un calendrier qui se calculerait
 * autrement finirait par montrer une journée ouverte que le serveur rejette.
 */

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

/** La semaine commence le lundi — un calendrier marocain ne débute pas dimanche. */
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/**
 * Comment se peint une journée fermée.
 *
 * Une couleur par RAISON, pas une couleur unique pour « fermé » : un férié, des
 * vacances et un week-end ne se lisent pas de la même façon, et c'est ce que
 * l'œil cherche en survolant un mois.
 *
 * Les fonds sont des APLATS PLEINS, et chaque case fermée porte en plus un
 * bandeau de couleur sur son bord haut. Une teinte transparente posée sur le
 * fond lavande de l'application virait au gris dès qu'on tirait dessus : deux
 * fermetures voisines finissaient par se ressembler, et c'est précisément ce
 * que cet écran doit distinguer.
 */
const TONE = {
  ferie: { cell: 'bg-rose-100 border-rose-300', bar: 'bg-rose-500', label: 'text-rose-900' },
  vacances: { cell: 'bg-amber-100 border-amber-300', bar: 'bg-amber-500', label: 'text-amber-900' },
  'week-end': {
    cell: 'bg-muted border-border', bar: 'bg-muted-foreground/50', label: 'text-muted-foreground',
  },
  'hors-annee': {
    cell: 'border-dashed border-border/70', bar: 'bg-transparent',
    label: 'text-muted-foreground/70',
  },
};

/**
 * Le hachurage du hors-année.
 *
 * C'est le seul état qui ne soit pas une décision de l'école mais une absence
 * de scolarité : un aplat de plus l'aurait rangé parmi les fermetures, alors
 * qu'il n'y a rien à y ouvrir ni à y fermer.
 */
const HACHURE = {
  backgroundImage:
    'repeating-linear-gradient(45deg, hsl(var(--muted)) 0 6px, transparent 6px 12px)',
};

const LEGENDE = [
  { key: 'ouvert', label: "Jour d'école" },
  { key: 'ferie', label: 'Jour férié' },
  { key: 'vacances', label: 'Vacances / fermeture' },
  { key: 'week-end', label: 'Jour non travaillé' },
  { key: 'hors-annee', label: 'Hors année scolaire' },
];

export default function CalendrierPage() {
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const { data: years } = academicYearsResource.useList();

  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const [cycle, setCycle] = useState('Primaire');
  const yearId = academicYearId || currentYear?.id || '';

  // Le mois affiché. On démarre sur aujourd'hui : c'est ce qu'on vient voir.
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const shift = (n) => {
    const d = new Date(Date.UTC(cursor.year, cursor.month - 1 + n, 1));
    setCursor({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
  };

  const { data, isLoading } = useMonth(yearId ? { ...cursor, cycle, academicYearId: yearId } : undefined);
  const { data: holidayData } = useHolidays(yearId ? { academicYearId: yearId } : undefined);
  const remove = useRemoveHoliday();

  const [adding, setAdding] = useState(null); // { defaultDate } quand le dialogue est ouvert

  const days = data?.days ?? [];
  const ouverts = days.filter((d) => d.open).length;
  const fermes = days.filter((d) => !d.open && d.reason !== 'hors-annee').length;
  const todayKey = new Date().toISOString().slice(0, 10);

  // Sans année scolaire la requête ne part MÊME PAS : une grille vide se lirait
  // alors comme « aucun jour d'école en janvier », ce qui est faux.
  //
  // `years` encore indéfini veut dire « en cours de chargement », pas « aucune » :
  // annoncer l'absence avant d'avoir la réponse ferait clignoter une alerte à
  // chaque ouverture de l'écran.
  const sansAnnee = years != null && !yearId;
  const enChargement = isLoading || (!yearId && !sansAnnee);

  /**
   * Les cases vides avant le 1er, pour que le mois tombe sous le bon jour de
   * semaine. Calculé en UTC comme tout le reste — un décalage d'un fuseau
   * ferait glisser la grille entière d'une colonne.
   */
  const offset = useMemo(() => {
    const first = new Date(Date.UTC(cursor.year, cursor.month - 1, 1)).getUTCDay();
    return first === 0 ? 6 : first - 1; // lundi = 0 case vide
  }, [cursor]);

  /** Les fermetures qui touchent le mois affiché, listées sous la grille. */
  const duMois = useMemo(() => {
    const from = `${cursor.year}-${String(cursor.month).padStart(2, '0')}-01`;
    const to = `${cursor.year}-${String(cursor.month).padStart(2, '0')}-31`;
    return (holidayData?.holidays ?? []).filter(
      (h) => h.startDate.slice(0, 10) <= to && h.endDate.slice(0, 10) >= from
    );
  }, [holidayData, cursor]);

  const del = (h) => {
    if (!window.confirm(`Supprimer « ${h.title} » ?`)) return;
    remove.mutate(h.id, {
      onSuccess: () => toast.success('Fermeture supprimée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <div className="space-y-5">
      {/* ============================================== l'en-tête du mois
          Le mois, son compte de jours d'école, et tout ce qui change ce que la
          grille montre : année, cycle, navigation. Réunis, parce qu'on les
          manipule ensemble et qu'aucun ne se lit sans les autres. */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <CalendarDays className="h-4 w-4" /> Calendrier
              </p>
              <h1 className="mt-1 text-2xl font-bold capitalize leading-tight tracking-tight">
                {MOIS[cursor.month - 1]} {cursor.year}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {enChargement || sansAnnee ? (
                  'Les jours d’école, les fériés et les vacances.'
                ) : (
                  <>
                    <strong className="text-base tabular-nums">{ouverts}</strong> jour
                    {ouverts > 1 ? 's' : ''} d'école
                    {fermes > 0 && (
                      <>
                        {' · '}
                        <span className="tabular-nums">{fermes}</span> jour{fermes > 1 ? 's' : ''} fermé
                        {fermes > 1 ? 's' : ''}
                      </>
                    )}
                  </>
                )}
              </p>
            </div>

            {/* La navigation par mois : trois gestes, gros et côte à côte. */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl bg-white/15 p-1">
                <button
                  type="button"
                  title="Mois précédent"
                  onClick={() => shift(-1)}
                  className="rounded-xl p-2 transition hover:bg-white/25"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCursor({ year: today.getFullYear(), month: today.getMonth() + 1 })}
                  className="rounded-xl px-3 py-1.5 text-sm font-semibold transition hover:bg-white/25"
                >
                  Aujourd'hui
                </button>
                <button
                  type="button"
                  title="Mois suivant"
                  onClick={() => shift(1)}
                  className="rounded-xl p-2 transition hover:bg-white/25"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <select
                aria-label="Année scolaire"
                value={yearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
              <select
                aria-label="Cycle"
                value={cycle}
                onChange={(e) => setCycle(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>

              {canWrite && (
                <button
                  type="button"
                  onClick={() => setAdding({})}
                  disabled={!yearId}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-sm transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" strokeWidth={3} /> Jour férié
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {sansAnnee ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <AlertTriangle className="h-10 w-10 text-amber-700 opacity-70" />
            <p className="text-base font-semibold text-amber-900">Aucune année scolaire lisible</p>
            <p className="max-w-lg text-sm text-amber-900/80">
              Un calendrier se rattache à une année scolaire, et ce compte n'en voit aucune. Tant
              qu'il n'y en a pas, la grille resterait vide sans que cela veuille dire « aucun jour
              d'école » — elles se créent depuis Paramétrage › Années scolaires.
            </p>
          </CardContent>
        </Card>
      ) : (
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {/* La grille — repoussée à 620px de large : en dessous, une case n'a
              plus la place d'écrire POURQUOI elle est fermée, et un mois de
              cases muettes ne vaut pas mieux qu'un tableau. */}
          <div className="overflow-x-auto p-3">
            <div className="grid min-w-[620px] grid-cols-7 gap-1.5">
              {JOURS.map((j) => (
                <div key={j} className="pb-1 text-center text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {j}
                </div>
              ))}

              {Array.from({ length: offset }, (_, i) => <div key={`vide-${i}`} />)}

              {enChargement
                ? Array.from({ length: 28 }, (_, i) => (
                    <div key={`sk-${i}`} className="h-24 animate-pulse rounded-xl bg-muted/60" />
                  ))
                : days.map((d) => {
                    const tone = d.open ? null : TONE[d.reason] ?? TONE.vacances;
                    const num = Number(d.date.slice(8, 10));
                    const estAujourdhui = d.date === todayKey;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        disabled={!canWrite}
                        onClick={() => canWrite && setAdding({ defaultDate: d.date })}
                        style={d.reason === 'hors-annee' ? HACHURE : undefined}
                        title={
                          d.open
                            ? canWrite ? "Jour d'école — cliquer pour y poser une fermeture" : "Jour d'école"
                            : d.label ?? ''
                        }
                        className={cn(
                          'relative flex h-24 flex-col items-start overflow-hidden rounded-xl border p-2 pt-2.5 text-left transition',
                          d.open ? 'border-border bg-card' : tone.cell,
                          canWrite && 'hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md',
                          !canWrite && 'cursor-default',
                          // `ring-offset-background` et pas l'offset par défaut :
                          // celui-ci est blanc en dur et cerclait la case du jour
                          // d'un halo clair en thème sombre.
                          estAujourdhui && 'ring-2 ring-primary ring-offset-1 ring-offset-background'
                        )}
                      >
                        {/* Le bandeau de couleur : il dit la RAISON avant même
                            qu'on lise le libellé, et survit au coup d'œil
                            rapide qu'on donne à un mois entier. */}
                        {!d.open && d.reason !== 'hors-annee' && (
                          <span className={cn('absolute inset-x-0 top-0 h-1.5', tone.bar)} />
                        )}

                        <span className="flex w-full items-center justify-between gap-1">
                          <span
                            className={cn(
                              'text-sm font-bold tabular-nums',
                              d.open ? 'text-foreground' : tone.label,
                              estAujourdhui && 'text-primary'
                            )}
                          >
                            {num}
                          </span>
                          {estAujourdhui && (
                            <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary-foreground">
                              Auj.
                            </span>
                          )}
                        </span>

                        {!d.open && d.label && (
                          // Le libellé est ce qui distingue « fermé » de « pourquoi ».
                          <span className={cn('mt-1 line-clamp-3 text-[11px] font-medium leading-tight', tone.label)}>
                            {d.label}
                          </span>
                        )}
                      </button>
                    );
                  })}
            </div>
          </div>

          {/* La légende — les MÊMES aplats que les cases, pas des pastilles
              approchantes : une clé qui ne ressemble pas à ce qu'elle explique
              se relit à chaque visite. */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 px-4 py-3 text-xs font-medium text-muted-foreground">
            {LEGENDE.map((l) => (
              <span key={l.key} className="flex items-center gap-1.5">
                <span
                  style={l.key === 'hors-annee' ? HACHURE : undefined}
                  className={cn(
                    'inline-block h-3.5 w-3.5 rounded border',
                    l.key === 'ouvert' ? 'border-border bg-card' : TONE[l.key].cell
                  )}
                />
                {l.label}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
      )}

      {/* Les fermetures du mois, pour les retirer sans changer d'écran */}
      {duMois.length > 0 && (
        <Card>
          <CardContent className="space-y-2 p-4">
            <h3 className="text-sm font-bold">
              Fermetures de <span className="capitalize">{MOIS[cursor.month - 1]}</span>
              <span className="ml-1.5 text-muted-foreground tabular-nums">({duMois.length})</span>
            </h3>
            {duMois.map((h) => {
              const un = h.startDate.slice(0, 10) === h.endDate.slice(0, 10);
              const fr = (iso) => iso.slice(0, 10).split('-').reverse().join('/');
              const t = TONE[h.kind === 'ferie' ? 'ferie' : 'vacances'];
              return (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-xl border border-border/60 pr-2 transition hover:border-foreground/20"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 py-2">
                    {/* Le même code couleur que la grille : on retrouve la ligne
                        de la case qu'on vient de regarder. */}
                    <span className={cn('h-9 w-1.5 shrink-0 rounded-r-full', t.bar)} />
                    <span className="truncate text-sm font-semibold">{h.title}</span>
                    <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                      {un ? `Le ${fr(h.startDate)}` : `Du ${fr(h.startDate)} au ${fr(h.endDate)}`}
                    </span>
                    <Badge variant="muted">{h.cycle ?? "Toute l'école"}</Badge>
                  </div>
                  {canWrite && (
                    <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(h)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {adding && (
        <HolidayDialog
          academicYearId={yearId}
          defaultDate={adding.defaultDate}
          onClose={() => setAdding(null)}
        />
      )}
    </div>
  );
}
