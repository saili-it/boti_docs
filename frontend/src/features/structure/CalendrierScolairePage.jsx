import { useMemo, useState } from 'react';
import { CalendarOff, Plus, Trash2, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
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
 */

const KINDS = [
  { code: 'vacances', label: 'Vacances' },
  { code: 'ferie', label: 'Jour férié' },
  { code: 'fermeture', label: 'Fermeture exceptionnelle' },
];

/** « 2026-10-19 » → « 19/10/2026 », sans passer par un fuseau. */
const fr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

export default function CalendrierScolairePage() {
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Jours fériés &amp; vacances</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Les jours où l'école est fermée. Les deux bornes sont incluses.
          </p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Année scolaire</Label>
          <Select
            className="w-auto min-w-36"
            value={yearId}
            onChange={(e) => setAcademicYearId(e.target.value)}
          >
            {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </Select>
        </div>
      </div>

      <FermeturesTab academicYearId={yearId} />
    </div>
  );
}

/* ---------------------------------------------------------- fermetures -- */

function FermeturesTab({ academicYearId }) {
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const [adding, setAdding] = useState(false);
  const { data, isLoading } = useHolidays(academicYearId ? { academicYearId } : undefined);
  const remove = useRemoveHoliday();
  const rows = data?.holidays ?? [];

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
    <div className="space-y-4">
      {canWrite && (
        <div className="flex justify-end">
          <Button onClick={() => setAdding(true)} disabled={!academicYearId}>
            <Plus className="h-4 w-4" /> Ajouter un jour férié
          </Button>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <CalendarOff className="h-8 w-8" />
            <p>
              Aucune fermeture pour cette année. Tant qu'elles ne sont pas saisies, le produit
              considère que l'école est ouverte tous les jours travaillés.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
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
                  return (
                    <TableRow key={h.id}>
                      <TableCell className="font-medium">{h.title}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{periode(h)}</TableCell>
                      <TableCell>
                        <Badge variant={h.kind === 'ferie' ? 'secondary' : 'muted'}>
                          {KINDS.find((k) => k.code === h.kind)?.label ?? h.kind}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {h.cycle ?? "Toute l'école"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{jours}</TableCell>
                      <TableCell className="text-right">
                        {canWrite && (
                          <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(h)}>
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

      {adding && <HolidayDialog academicYearId={academicYearId} onClose={() => setAdding(false)} />}
    </div>
  );
}
