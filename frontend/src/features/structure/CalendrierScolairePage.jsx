import { useEffect, useMemo, useState } from 'react';
import {
  CalendarOff, CalendarRange, Clock, Plus, Trash2, X, Save, Info, CheckCircle2, MinusCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import {
  useHolidays, useCreateHoliday, useRemoveHoliday,
  useGrids, useSaveGrid, useDayStatus,
} from './calendrier.api';

/**
 * Le calendrier scolaire — quand l'école a lieu, et sur quel rythme.
 *
 * Trois onglets qui répondent à une seule question, de plus en plus finement :
 * quels jours sont fermés, quels jours de la semaine sont travaillés, et
 * combien de séances porte une journée.
 *
 * L'aperçu en bas de l'onglet Séances est ce qui rend le réglage vérifiable :
 * on choisit une date, et le produit dit ce qu'il en pense — c'est la MÊME
 * règle que celle qui refusera une absence saisie ce jour-là.
 */
const CYCLES = ['Préscolaire', 'Primaire', 'Collège', 'Lycée'];

const KINDS = [
  { code: 'vacances', label: 'Vacances' },
  { code: 'ferie', label: 'Jour férié' },
  { code: 'fermeture', label: 'Fermeture exceptionnelle' },
];

const JOURS = [
  { iso: 1, label: 'Lundi', court: 'L' },
  { iso: 2, label: 'Mardi', court: 'M' },
  { iso: 3, label: 'Mercredi', court: 'M' },
  { iso: 4, label: 'Jeudi', court: 'J' },
  { iso: 5, label: 'Vendredi', court: 'V' },
  { iso: 6, label: 'Samedi', court: 'S' },
  { iso: 7, label: 'Dimanche', court: 'D' },
];

const TABS = [
  { key: 'fermetures', label: 'Jours fériés & vacances', icon: CalendarOff },
  { key: 'rythme', label: 'Rythme hebdomadaire', icon: CalendarRange },
  { key: 'seances', label: 'Séances', icon: Clock },
];

const SUBTITLE = {
  fermetures: "Les jours où l'école est fermée. Les deux bornes sont incluses.",
  rythme: 'Quels jours de la semaine sont travaillés, cycle par cycle.',
  seances: 'Combien de séances porte une journée, et à quelles heures.',
};

/** « 2026-10-19 » → « 19/10/2026 », sans passer par un fuseau. */
const fr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

export default function CalendrierScolairePage() {
  const [active, setActive] = useState('fermetures');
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
          <h1 className="text-xl font-bold tracking-tight">Calendrier scolaire</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{SUBTITLE[active]}</p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Année scolaire</Label>
          <Select className="w-auto min-w-36" value={yearId} onChange={(e) => setAcademicYearId(e.target.value)}>
            {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </Select>
        </div>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActive(key)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
              active === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {active === 'fermetures' && <FermeturesTab academicYearId={yearId} />}
      {active === 'rythme' && <RythmeTab />}
      {active === 'seances' && <SeancesTab academicYearId={yearId} />}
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

function HolidayDialog({ academicYearId, onClose }) {
  const create = useCreateHoliday();
  const [form, setForm] = useState({
    title: '', kind: 'ferie', startDate: '', endDate: '', cycle: '',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Un férié dure un jour : la fin suit le début tant qu'on ne l'a pas touchée.
  const [endTouched, setEndTouched] = useState(false);
  const endDate = endTouched && form.endDate ? form.endDate : form.startDate;
  const valid = form.title.trim().length >= 2 && form.startDate && endDate >= form.startDate;

  const submit = () =>
    create.mutate(
      {
        academicYearId,
        title: form.title.trim(),
        kind: form.kind,
        startDate: form.startDate,
        endDate,
        cycle: form.cycle || null,
      },
      {
        onSuccess: () => { toast.success('Fermeture enregistrée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Nouvelle fermeture"
        description="Un jour férié, des vacances, ou une fermeture exceptionnelle."
      />
      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Titre</Label>
          <Input autoFocus value={form.title} onChange={set('title')} placeholder="Vacances de mi-année" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Nature</Label>
            <Select value={form.kind} onChange={set('kind')}>
              {KINDS.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Cycle</Label>
            <Select value={form.cycle} onChange={set('cycle')}>
              <option value="">Toute l'école</option>
              {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" value={form.startDate} onChange={set('startDate')} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input
              type="date"
              value={endDate}
              min={form.startDate || undefined}
              onChange={(e) => { setEndTouched(true); setForm((f) => ({ ...f, endDate: e.target.value })); }}
            />
            <p className="text-xs text-muted-foreground">
              Laissez la même date pour une fermeture d'un seul jour.
            </p>
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!valid || create.isPending}>
          <Save className="h-4 w-4" /> {create.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/* -------------------------------------------------------------- rythme -- */

function RythmeTab() {
  const { data } = useGrids();
  const grids = data?.grids ?? [];
  return (
    <div className="space-y-4">
      {CYCLES.map((cycle) => (
        <GridCard key={cycle} cycle={cycle} grid={grids.find((g) => g.cycle === cycle)} mode="rythme" />
      ))}
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Par cycle, parce que le préscolaire ne fait pas forcément le samedi que fait le collège. Un
        cycle sans réglage est considéré comme travaillant du lundi au samedi.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------- séances -- */

function SeancesTab({ academicYearId }) {
  const { data } = useGrids();
  const grids = data?.grids ?? [];
  return (
    <div className="space-y-4">
      {CYCLES.map((cycle) => (
        <GridCard key={cycle} cycle={cycle} grid={grids.find((g) => g.cycle === cycle)} mode="seances" />
      ))}
      <Apercu academicYearId={academicYearId} />
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        La <strong>séance est un numéro</strong>, pas une heure : la 1re séance du primaire et celle
        du collège ne commencent pas au même moment, et c'est le numéro que porte la feuille
        d'appel. Les horaires ne sont qu'une étiquette, pour que le professeur s'y retrouve.
      </p>
    </div>
  );
}

/**
 * La grille d'un cycle. Un seul enregistrement porte les jours travaillés ET
 * les séances : c'est une seule décision de l'école, et deux appels
 * laisseraient une grille à moitié changée si le second échouait.
 */
function GridCard({ cycle, grid, mode }) {
  const canWrite = useAuthStore((s) => s.can('academicYear:write'));
  const save = useSaveGrid();

  const [days, setDays] = useState(grid?.teachingDays ?? [1, 2, 3, 4, 5, 6]);
  const [slots, setSlots] = useState(grid?.slots ?? []);
  // La carte repart de la vérité serveur quand la liste se recharge, sinon elle
  // garderait un brouillon dont personne ne sait s'il a été enregistré.
  useEffect(() => {
    setDays(grid?.teachingDays ?? [1, 2, 3, 4, 5, 6]);
    setSlots(grid?.slots ?? []);
  }, [grid]);

  const dirty =
    JSON.stringify(days) !== JSON.stringify(grid?.teachingDays ?? [1, 2, 3, 4, 5, 6])
    || JSON.stringify(slots.map((s) => [s.order, s.label ?? '', s.startTime ?? '', s.endTime ?? '']))
      !== JSON.stringify((grid?.slots ?? []).map((s) => [s.order, s.label ?? '', s.startTime ?? '', s.endTime ?? '']));

  const toggleDay = (iso) =>
    setDays((d) => (d.includes(iso) ? d.filter((x) => x !== iso) : [...d, iso].sort()));

  const addSlot = () =>
    setSlots((s) => [...s, { order: (s.at(-1)?.order ?? 0) + 1, label: '', startTime: '', endTime: '' }]);

  const setSlot = (i, k, v) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  // Retirer une séance renumérote les suivantes : les ordinaux doivent rester
  // 1..n sans trou, sinon « Séance 3 » désignerait la deuxième de la journée.
  const removeSlot = (i) =>
    setSlots((s) => s.filter((_, j) => j !== i).map((x, j) => ({ ...x, order: j + 1 })));

  const submit = () =>
    save.mutate(
      {
        cycle,
        teachingDays: days.length ? days : [1],
        slots: slots.map((s, i) => ({
          order: i + 1,
          label: s.label || null,
          startTime: s.startTime || null,
          endTime: s.endTime || null,
        })),
      },
      {
        onSuccess: () => toast.success(`${cycle} — enregistré`),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">{cycle}</h3>
            {!grid && <Badge variant="muted">non réglé</Badge>}
          </div>
          {canWrite && (
            <Button size="sm" disabled={!dirty || save.isPending} onClick={submit}>
              <Save className="h-3.5 w-3.5" /> Enregistrer
            </Button>
          )}
        </div>

        {mode === 'rythme' ? (
          <div className="flex flex-wrap gap-1.5">
            {JOURS.map((j) => {
              const on = days.includes(j.iso);
              return (
                <button
                  key={j.iso}
                  type="button"
                  disabled={!canWrite}
                  onClick={() => toggleDay(j.iso)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                    on
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                    !canWrite && 'cursor-not-allowed opacity-60'
                  )}
                >
                  {j.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {!slots.length && (
              <p className="text-sm text-muted-foreground">
                Aucune séance. Une classe de ce cycle n'attendra aucun appel.
              </p>
            )}
            {slots.map((s, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <span className="w-20 text-sm font-medium text-muted-foreground">Séance {i + 1}</span>
                <Input
                  className="w-40"
                  placeholder="Libellé (optionnel)"
                  value={s.label ?? ''}
                  disabled={!canWrite}
                  onChange={(e) => setSlot(i, 'label', e.target.value)}
                />
                <Input
                  type="time"
                  className="w-32"
                  value={s.startTime ?? ''}
                  disabled={!canWrite}
                  onChange={(e) => setSlot(i, 'startTime', e.target.value)}
                />
                <span className="text-muted-foreground">→</span>
                <Input
                  type="time"
                  className="w-32"
                  value={s.endTime ?? ''}
                  disabled={!canWrite}
                  onChange={(e) => setSlot(i, 'endTime', e.target.value)}
                />
                {canWrite && (
                  <Button variant="ghost" size="icon" title="Retirer" onClick={() => removeSlot(i)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
            {canWrite && slots.length < 12 && (
              <Button variant="outline" size="sm" onClick={addSlot}>
                <Plus className="h-3.5 w-3.5" /> Ajouter une séance
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * L'aperçu — ce qui rend le réglage vérifiable.
 *
 * On choisit une date, et le produit dit ce qu'il en pense. C'est la MÊME règle
 * qui refusera une absence saisie ce jour-là : si l'aperçu et la saisie
 * divergeaient, ce serait ici qu'on le verrait.
 */
function Apercu({ academicYearId }) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cycle, setCycle] = useState('Primaire');
  const { data } = useDayStatus(academicYearId ? { date, cycle, academicYearId } : undefined);

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <h3 className="text-sm font-semibold">Vérifier une date</h3>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Date</Label>
            <Input type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Cycle</Label>
            <Select className="w-auto min-w-36" value={cycle} onChange={(e) => setCycle(e.target.value)}>
              {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
        </div>

        {data && (
          <div
            className={cn(
              'flex items-start gap-2.5 rounded-xl border p-3 text-sm',
              data.open ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'
            )}
          >
            {data.open ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
            ) : (
              <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            )}
            <div>
              <p className="font-medium">
                {data.open ? "L'école est ouverte" : `Fermée — ${data.label ?? data.reason}`}
              </p>
              {data.open && (
                <p className="text-muted-foreground">
                  {data.seances?.length
                    ? `${data.seances.length} séance${data.seances.length > 1 ? 's' : ''} : `
                      + data.seances
                        .map((s) => `${s.label}${s.startTime ? ` (${s.startTime}–${s.endTime ?? ''})` : ''}`)
                        .join(' · ')
                    : "Aucune séance réglée pour ce cycle — aucun appel ne sera attendu."}
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
