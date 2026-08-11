import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Save, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { durationHours, overlaps, weeklyAvailableHours } from '@boti/core/hr';
import { useAvailability, useSaveAvailability } from './rh.api';

/**
 * Quand l'employé peut travailler chez nous.
 *
 * LA RÈGLE, en une phrase, et elle est écrite à l'écran : des plages existent =
 * ce sont les SEULS moments utilisables ; aucune plage = disponible toute la
 * semaine. Un permanent n'a donc rien à saisir.
 *
 * Le vacataire, lui, est REFUSÉ tant que rien n'est saisi — pour lui, vide veut
 * dire « on ne sait pas encore », pas « libre ». C'est l'avertissement rouge en
 * haut : sans lui, le responsable pédagogique découvrirait le blocage au moment
 * de poser un cours et chercherait la cause ailleurs.
 *
 * Les conflits sont détectés ICI, avec la MÊME fonction que le serveur
 * (`@boti/core/hr`), pour que le refus arrive avant l'enregistrement et non
 * après.
 */

const JOURS = [
  { iso: 1, label: 'Lundi' },
  { iso: 2, label: 'Mardi' },
  { iso: 3, label: 'Mercredi' },
  { iso: 4, label: 'Jeudi' },
  { iso: 5, label: 'Vendredi' },
  { iso: 6, label: 'Samedi' },
  { iso: 7, label: 'Dimanche' },
];

export default function DisponibilitesTab({ employee }) {
  const canWrite = useAuthStore((s) => s.can('employee:write'));
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const { data, isLoading } = useAvailability(employee.id, yearId ? { academicYearId: yearId } : undefined);
  const save = useSaveAvailability();

  // Un brouillon local : on modifie la semaine entière puis on enregistre d'un
  // geste, parce que c'est UNE décision — pas sept.
  const [slots, setSlots] = useState([]);
  useEffect(() => {
    setSlots((data?.slots ?? []).map((s) => ({
      key: s.id,
      weekday: s.weekday,
      startTime: s.startTime,
      endTime: s.endTime,
      note: s.note ?? '',
    })));
  }, [data]);

  const add = (weekday) =>
    setSlots((rows) => [
      ...rows,
      { key: `n${Date.now()}${rows.length}`, weekday, startTime: '08:00', endTime: '12:00', note: '' },
    ]);
  const patch = (key, field, value) =>
    setSlots((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const drop = (key) => setSlots((rows) => rows.filter((r) => r.key !== key));

  /**
   * Les problèmes, détectés avant l'enregistrement.
   *
   * Le serveur les refuse aussi — c'est lui qui fait foi — mais découvrir un
   * chevauchement après avoir saisi la semaine entière, c'est la ressaisir.
   */
  const problemes = useMemo(() => {
    const out = new Set();
    for (const s of slots) {
      if (!(s.endTime > s.startTime)) out.add(s.key);
    }
    for (let i = 0; i < slots.length; i += 1) {
      for (let j = i + 1; j < slots.length; j += 1) {
        const a = slots[i]; const b = slots[j];
        if (a.weekday === b.weekday && overlaps(a.startTime, a.endTime, b.startTime, b.endTime)) {
          out.add(a.key); out.add(b.key);
        }
      }
    }
    return out;
  }, [slots]);

  const total = weeklyAvailableHours(slots);
  const du = data?.contractWeeklyHours ?? null;
  const insuffisant = du != null && total > 0 && total < du;

  const dirty = useMemo(() => {
    const norm = (rows) => JSON.stringify(
      rows
        .map((r) => [r.weekday, r.startTime, r.endTime, (r.note ?? '').trim()])
        .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))
    );
    return norm(slots) !== norm((data?.slots ?? []).map((s) => ({ ...s, note: s.note ?? '' })));
  }, [slots, data]);

  const submit = () =>
    save.mutate(
      {
        employeeId: employee.id,
        academicYearId: yearId,
        slots: slots.map(({ weekday, startTime, endTime, note }) => ({
          weekday, startTime, endTime, note: note?.trim() || null,
        })),
      },
      {
        onSuccess: () => toast.success('Disponibilités enregistrées'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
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
        {canWrite && (
          <Button onClick={submit} disabled={!dirty || problemes.size > 0 || save.isPending || !yearId}>
            <Save className="h-4 w-4" />
            {save.isPending ? 'Enregistrement…' : 'Enregistrer la semaine'}
          </Button>
        )}
      </div>

      {/* L'avertissement qui évite une heure de recherche : un vacataire sans
          disponibilités sera refusé par l'emploi du temps, et il vaut mieux le
          dire ici qu'au moment de poser le cours. */}
      {data?.required && !data?.complete && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-start gap-2 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Aucun vacataire n'est disponible à plein temps.</strong> Tant que sa semaine
              n'est pas déclarée, l'emploi du temps refusera de lui poser un cours : une fiche vide
              veut dire « on ne sait pas encore », pas « libre ». Le poser quelque part
              reviendrait à inventer sa disponibilité.
            </span>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {JOURS.map((j) => {
            const duJour = slots
              .filter((s) => s.weekday === j.iso)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <Card key={j.iso} className={cn(!duJour.length && 'opacity-70')}>
                <CardContent className="space-y-2 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{j.label}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {duJour.reduce((s, r) => s + durationHours(r.startTime, r.endTime), 0) || 0} h
                    </span>
                  </div>

                  {duJour.map((s) => (
                    <div
                      key={s.key}
                      className={cn(
                        'flex flex-wrap items-center gap-1.5 rounded-lg border p-1.5',
                        problemes.has(s.key) ? 'border-destructive bg-destructive/5' : 'border-border/60'
                      )}
                    >
                      <Input
                        type="time"
                        className="w-28"
                        value={s.startTime}
                        disabled={!canWrite}
                        onChange={(e) => patch(s.key, 'startTime', e.target.value)}
                      />
                      <span className="text-xs text-muted-foreground">à</span>
                      <Input
                        type="time"
                        className="w-28"
                        value={s.endTime}
                        disabled={!canWrite}
                        onChange={(e) => patch(s.key, 'endTime', e.target.value)}
                      />
                      <Input
                        className="min-w-32 flex-1"
                        placeholder="Lycée Al Khawarizmi"
                        value={s.note}
                        disabled={!canWrite}
                        onChange={(e) => patch(s.key, 'note', e.target.value)}
                      />
                      {canWrite && (
                        <Button variant="ghost" size="icon" title="Retirer" onClick={() => drop(s.key)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      )}
                    </div>
                  ))}

                  {canWrite && (
                    <Button variant="outline" size="sm" className="w-full" onClick={() => add(j.iso)}>
                      <Plus className="h-3.5 w-3.5" /> Ajouter une plage
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span className="flex items-center gap-2">
            {problemes.size > 0 ? (
              <>
                <AlertTriangle className="h-4 w-4 text-destructive" />
                <span className="text-destructive">
                  {problemes.size} plage{problemes.size > 1 ? 's' : ''} en conflit ou invalide
                  {problemes.size > 1 ? 's' : ''} — corrigez avant d'enregistrer.
                </span>
              </>
            ) : insuffisant ? (
              <>
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span className="text-amber-800">
                  {total} h déclarées pour {du} h dues au contrat. L'emploi du temps ne pourra pas
                  placer toutes ses heures.
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span className="text-muted-foreground">
                  {total > 0
                    ? `${total} h déclarées sur la semaine${du != null ? ` — ${du} h dues au contrat.` : '.'}`
                    : 'Aucune plage : disponible sur toute la semaine d\'école.'}
                </span>
              </>
            )}
          </span>
        </CardContent>
      </Card>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Déclarer une plage, c'est <strong>restreindre</strong> : dès qu'il y en a une, seules les
        heures déclarées sont utilisables. Une note comme « Lycée Al Khawarizmi » rappelle l'an
        prochain d'où venait la contrainte.
      </p>
    </div>
  );
}
