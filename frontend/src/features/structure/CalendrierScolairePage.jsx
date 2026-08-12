import { useMemo, useState } from 'react';
import { CalendarOff, Plus, Trash2, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { useHolidays, useRemoveHoliday } from './calendrier.api';
import HolidayDialog from './HolidayDialog';

/**
 * Les jours fériés et vacances de l'année — la liste, en toutes lettres.
 *
 * Le RYTHME d'une journée n'est pas ici. Il y a eu un temps deux onglets de plus
 * — jours travaillés, séances — et ils ont été retirés : ces deux réponses
 * viendront de l'emploi du temps, qui les déduira des disponibilités des
 * professeurs. Deux endroits pour la même chose auraient fini par se
 * contredire, et c'est la saisie d'absences qui aurait proposé des séances que
 * l'emploi du temps ignore.
 *
 * Cet écran double le calendrier de `/calendrier` et ne s'y substitue pas :
 * là-bas on voit un mois et on clique une case, ici on relit l'année d'un coup
 * d'œil avant la rentrée. C'est la même donnée, lue pour deux gestes différents.
 *
 * L'en-tête et la liste ne font qu'un composant : le compte des fermetures
 * appartient au bandeau, et le séparer en deux obligeait à interroger deux fois
 * la même liste pour l'afficher au-dessus d'elle.
 */

const KINDS = [
  { code: 'vacances', label: 'Vacances' },
  { code: 'ferie', label: 'Jour férié' },
  { code: 'fermeture', label: 'Fermeture exceptionnelle' },
];

/**
 * Le même code couleur que la grille du calendrier : rose pour un férié, ambre
 * pour une fermeture. Reconnaître une ligne à sa couleur épargne de lire sa
 * colonne « Nature », et surtout épargne de découvrir que les deux écrans
 * peignent la même chose de deux façons.
 */
const TON = {
  ferie: { bar: 'bg-rose-500', badge: 'bg-rose-100 text-rose-900' },
  vacances: { bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-900' },
  fermeture: { bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-900' },
};
const ton = (kind) => TON[kind] ?? TON.vacances;

/** « 2026-10-19 » → « 19/10/2026 », sans passer par un fuseau. */
const fr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

export default function CalendrierScolairePage() {
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const [adding, setAdding] = useState(false);
  const { data, isLoading } = useHolidays(yearId ? { academicYearId: yearId } : undefined);
  const remove = useRemoveHoliday();
  const rows = data?.holidays ?? [];

  // On compte les fermetures, pas les jours : deux vacances qui se chevauchent
  // additionneraient un total de jours que personne ne pourrait vérifier.
  const feries = rows.filter((h) => h.kind === 'ferie').length;
  const autres = rows.length - feries;

  const del = (h) => {
    if (!window.confirm(`Supprimer « ${h.title} » ?`)) return;
    remove.mutate(h.id, {
      onSuccess: () => toast.success('Fermeture supprimée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  /** Un jour, ou une plage — dit comme l'école l'écrit. */
  const periode = (h) =>
    h.startDate.slice(0, 10) === h.endDate.slice(0, 10)
      ? `Le ${fr(h.startDate)}`
      : `Du ${fr(h.startDate)} au ${fr(h.endDate)}`;

  return (
    <div className="space-y-5">
      {/* ================================================= l'en-tête de l'année */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <CalendarOff className="h-4 w-4" /> Calendrier scolaire
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Jours fériés &amp; vacances
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {isLoading ? (
                  'Les jours où l’école est fermée. Les deux bornes sont incluses.'
                ) : rows.length === 0 ? (
                  'Aucune fermeture saisie pour cette année.'
                ) : (
                  <>
                    <strong className="text-base tabular-nums">{rows.length}</strong> fermeture
                    {rows.length > 1 ? 's' : ''}
                    {' — '}
                    <span className="tabular-nums">{feries}</span> férié{feries > 1 ? 's' : ''}
                    {' · '}
                    <span className="tabular-nums">{autres}</span> vacance
                    {autres > 1 ? 's' : ''} ou fermeture{autres > 1 ? 's' : ''}
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Année scolaire"
                value={yearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  disabled={!yearId}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-sm transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" strokeWidth={3} /> Ajouter un jour férié
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <CalendarOff className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucune fermeture pour cette année</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Tant qu'elles ne sont pas saisies, le produit considère que l'école est ouverte tous
              les jours travaillés — et l'appel sera donc dû un 11 janvier comme un autre.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            {/* Six colonnes ne tiennent pas sur un téléphone : plutôt que de les
                écraser, on fait défiler — une date coupée en deux ne se lit pas.
                `Table` porte déjà son conteneur de défilement ; seule la largeur
                minimale manquait. */}
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Titre</TableHead>
                  <TableHead>Période</TableHead>
                  <TableHead>Nature</TableHead>
                  <TableHead>Cycle</TableHead>
                  <TableHead className="text-right">Jours</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((h) => {
                  const jours =
                    Math.round(
                      (Date.parse(h.endDate.slice(0, 10)) - Date.parse(h.startDate.slice(0, 10)))
                        / 86400000
                    ) + 1;
                  const t = ton(h.kind);
                  return (
                    <TableRow key={h.id} className="group">
                      <TableCell className="font-semibold">
                        <span className="flex items-center gap-2.5">
                          <span className={cn('h-6 w-1.5 shrink-0 rounded-full', t.bar)} />
                          {h.title}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">
                        {periode(h)}
                      </TableCell>
                      <TableCell>
                        <Badge className={t.badge}>
                          {KINDS.find((k) => k.code === h.kind)?.label ?? h.kind}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {h.cycle ?? "Toute l'école"}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{jours}</TableCell>
                      <TableCell className="text-right">
                        {canWrite && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Supprimer"
                            className="opacity-60 transition-opacity group-hover:opacity-100"
                            onClick={() => del(h)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Les deux bornes sont <strong>incluses</strong> : des vacances du 19 au 26 octobre ferment
        bien le 19 et le 26. Une fermeture sans cycle vaut pour toute l'école ; avec un cycle, elle
        ne ferme que celui-là.
      </p>

      {adding && <HolidayDialog academicYearId={yearId} onClose={() => setAdding(false)} />}
    </div>
  );
}
