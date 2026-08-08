import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, CalendarDays, Settings2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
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
 */
const TONE = {
  ferie: { cell: 'bg-rose-50 border-rose-200', dot: 'bg-rose-500', label: 'text-rose-700' },
  vacances: { cell: 'bg-amber-50 border-amber-200', dot: 'bg-amber-500', label: 'text-amber-700' },
  'week-end': { cell: 'bg-muted/40 border-border/60', dot: 'bg-muted-foreground/40', label: 'text-muted-foreground' },
  'hors-annee': { cell: 'bg-muted/20 border-border/40', dot: 'bg-muted-foreground/25', label: 'text-muted-foreground' },
};

const LEGENDE = [
  { key: 'ouvert', label: "Jour d'école" },
  { key: 'ferie', label: 'Jour férié' },
  { key: 'vacances', label: 'Vacances / fermeture' },
  { key: 'week-end', label: 'Jour non travaillé' },
  { key: 'hors-annee', label: 'Hors année scolaire' },
];

export default function CalendrierPage() {
  const navigate = useNavigate();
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
  const todayKey = new Date().toISOString().slice(0, 10);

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Calendrier</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Les jours d'école, les fériés et les vacances.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-auto min-w-32" value={yearId} onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Cycle</Label>
            <Select className="w-auto min-w-32" value={cycle} onChange={(e) => setCycle(e.target.value)}>
              {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          {canWrite && (
            <Button onClick={() => setAdding({})} disabled={!yearId}>
              <Plus className="h-4 w-4" /> Nouveau jour férié
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {/* Le bandeau du mois */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => shift(-1)} title="Mois précédent">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="min-w-44 text-center text-base font-semibold capitalize">
                {MOIS[cursor.month - 1]} {cursor.year}
              </span>
              <Button variant="outline" size="icon" onClick={() => shift(1)} title="Mois suivant">
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCursor({ year: today.getFullYear(), month: today.getMonth() + 1 })}
              >
                Aujourd'hui
              </Button>
            </div>
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">{ouverts}</span> jour
              {ouverts > 1 ? 's' : ''} d'école
              {data?.seanceCount > 0 && (
                <> · {data.seanceCount} séance{data.seanceCount > 1 ? 's' : ''} par jour</>
              )}
            </span>
          </div>

          {/* La grille */}
          <div className="p-3">
            <div className="grid grid-cols-7 gap-1.5">
              {JOURS.map((j) => (
                <div key={j} className="pb-1 text-center text-xs font-semibold text-muted-foreground">
                  {j}
                </div>
              ))}

              {Array.from({ length: offset }, (_, i) => <div key={`vide-${i}`} />)}

              {isLoading
                ? Array.from({ length: 28 }, (_, i) => (
                    <div key={`sk-${i}`} className="h-20 animate-pulse rounded-lg bg-muted" />
                  ))
                : days.map((d) => {
                    const tone = d.open ? null : TONE[d.reason] ?? TONE.vacances;
                    const num = Number(d.date.slice(8, 10));
                    return (
                      <button
                        key={d.date}
                        type="button"
                        disabled={!canWrite}
                        onClick={() => canWrite && setAdding({ defaultDate: d.date })}
                        title={
                          d.open
                            ? canWrite ? "Jour d'école — cliquer pour y poser une fermeture" : "Jour d'école"
                            : d.label ?? ''
                        }
                        className={cn(
                          'flex h-20 flex-col items-start rounded-lg border p-1.5 text-left transition-colors',
                          d.open ? 'border-border/60 bg-card' : tone.cell,
                          canWrite && 'hover:border-primary/40',
                          !canWrite && 'cursor-default',
                          d.date === todayKey && 'ring-2 ring-primary/60'
                        )}
                      >
                        <span
                          className={cn(
                            'text-sm font-semibold tabular-nums',
                            d.open ? '' : tone.label,
                            d.date === todayKey && 'text-primary'
                          )}
                        >
                          {num}
                        </span>
                        {!d.open && d.label && (
                          // Le libellé est ce qui distingue « fermé » de « pourquoi ».
                          <span className={cn('mt-0.5 line-clamp-3 text-[11px] leading-tight', tone.label)}>
                            {d.label}
                          </span>
                        )}
                      </button>
                    );
                  })}
            </div>
          </div>

          {/* La légende */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
            {LEGENDE.map((l) => (
              <span key={l.key} className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'inline-block h-2.5 w-2.5 rounded-sm',
                    l.key === 'ouvert' ? 'border border-border bg-card' : TONE[l.key].dot
                  )}
                />
                {l.label}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Les fermetures du mois, pour les retirer sans changer d'écran */}
      {duMois.length > 0 && (
        <Card>
          <CardContent className="space-y-2 p-4">
            <h3 className="text-sm font-semibold">
              Fermetures de {MOIS[cursor.month - 1]}
            </h3>
            {duMois.map((h) => {
              const un = h.startDate.slice(0, 10) === h.endDate.slice(0, 10);
              const fr = (iso) => iso.slice(0, 10).split('-').reverse().join('/');
              return (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn('inline-block h-2.5 w-2.5 rounded-sm', (TONE[h.kind === 'ferie' ? 'ferie' : 'vacances']).dot)}
                    />
                    <span className="text-sm font-medium">{h.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {un ? `Le ${fr(h.startDate)}` : `Du ${fr(h.startDate)} au ${fr(h.endDate)}`}
                    </span>
                    {h.cycle && <Badge variant="muted">{h.cycle}</Badge>}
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

      {data && data.seanceCount === 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="h-4 w-4 shrink-0" />
              Aucune séance réglée pour le cycle {cycle} — aucun appel n'y sera attendu.
            </span>
            <Button variant="outline" size="sm" onClick={() => navigate('/settings/calendrier')}>
              <Settings2 className="h-3.5 w-3.5" /> Régler le rythme
            </Button>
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
