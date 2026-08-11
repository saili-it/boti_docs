import { Fragment, useMemo, useState } from 'react';
import {
  CalendarRange, Trash2, AlertTriangle, Check, Info, Settings2, X, Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { creneaux, hauteur, minutes, hhmm } from '@boti/core/edt';
import {
  useEdtClasse, useCanevas, useSetCanevas, useSalles,
  useCreerCours, useMajCours, useRetirerCours,
} from './edt.api';
import { useAffectationApercu } from './affectation-prof.api';

/**
 * L'emploi du temps — on glisse les unités sur la grille.
 *
 * LA GRILLE EST UN AXE DE TEMPS, pas une liste de séances numérotées. Un cours
 * est (jour, heure de début, durée) et se pose où l'on veut ; il occupe autant
 * de cases que sa durée. Des créneaux figés obligeaient à déclarer d'avance
 * chaque durée possible.
 *
 * LES BLOCS DE LA PALETTE VIENNENT DE LA MAQUETTE. On ne dessine pas une durée
 * à la main : la maquette a déjà dit « l'arabe, c'est huit séances d'une
 * heure », et la palette propose ces blocs-là, avec ce qu'il en reste. C'est ce
 * qui permet d'écrire « il reste 2 h d'arabe à poser » — une grille seule
 * montre ce qui EST posé, jamais ce qui manque.
 *
 * LES CONFLITS SONT AFFICHÉS, PAS OPPOSÉS. Une école pose sa grille en
 * plusieurs passes et vit une heure avec deux cours superposés en attendant de
 * trancher. Le bloc fautif se borde de rouge et dit pourquoi ; il ne disparaît
 * pas.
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

/** 90 → « 1 h 30 ». */
const hm = (min) => {
  const m = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
};

export default function EmploiDuTempsPage() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const { data: apercu } = useAffectationApercu(yearId ? { academicYearId: yearId } : undefined);
  const classes = apercu?.classes ?? [];
  const [classId, setClassId] = useState('');
  const active = classes.find((c) => c.id === classId) ?? classes[0];

  const { data, isLoading } = useEdtClasse(
    active && yearId ? { classId: active.id, academicYearId: yearId } : undefined
  );
  const { data: sallesData } = useSalles();
  const creer = useCreerCours();
  const maj = useMajCours();
  const retirer = useRetirerCours();

  const [reglage, setReglage] = useState(false);
  const [selection, setSelection] = useState(null); // le bloc pris dans la palette
  const [survol, setSurvol] = useState(null); // { weekday, minutes }

  const canevas = data?.canevas ?? { teachingDays: [1, 2, 3, 4, 5, 6], dayStartTime: '08:00', dayEndTime: '18:00', slotMinutes: 30 };
  const grille = useMemo(() => creneaux(canevas), [canevas]);
  const jours = JOURS.filter((j) => (canevas.teachingDays ?? []).includes(j.iso));
  const cours = data?.cours ?? [];
  const reste = data?.reste ?? [];
  const salles = sallesData?.rooms ?? [];

  /** Les conflits de chaque cours, calculés à l'affichage — jamais stockés. */
  const conflitsPar = useMemo(() => {
    const out = new Map();
    for (const c of cours) {
      const autres = cours.filter((x) => x.id !== c.id);
      const chevauchants = autres.filter(
        (x) => x.weekday === c.weekday
          && minutes(x.startTime) < minutes(c.endTime)
          && minutes(c.startTime) < minutes(x.endTime)
      );
      if (chevauchants.length) out.set(c.id, chevauchants);
    }
    return out;
  }, [cours]);

  const poser = (weekday, debutMin) => {
    if (!selection || !canWrite) return;
    const fin = debutMin + selection.minutes;
    creer.mutate(
      {
        academicYearId: yearId,
        classId: active.id,
        uniteId: selection.uniteId,
        weekday,
        startTime: hhmm(debutMin),
        endTime: hhmm(fin),
      },
      {
        onSuccess: (r) => {
          if (r.conflits?.length) {
            toast.error(r.conflits[0].label);
          } else {
            toast.success('Cours posé');
          }
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const supprimer = (c) =>
    retirer.mutate(c.id, {
      onSuccess: () => toast.success('Cours retiré'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  const changerSalle = (c, roomId) =>
    maj.mutate(
      { id: c.id, roomId: roomId || null },
      { onError: (e) => toast.error(e.message || 'Échec') }
    );

  const totalRestant = reste.reduce((s, r) => s + Math.max(0, r.minutesRestantes), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarRange className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Emploi du temps</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Choisissez un bloc à droite, puis cliquez sur la grille pour le poser.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-auto min-w-32" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Classe</Label>
            <Select className="w-auto min-w-36" value={active?.id ?? ''}
              onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </Select>
          </div>
          {canWrite && (
            <Button variant="outline" onClick={() => setReglage(true)}>
              <Settings2 className="h-4 w-4" /> Canevas
            </Button>
          )}
        </div>
      </div>

      {!classes.length ? (
        <Card>
          <CardContent className="space-y-2 py-10 text-center text-sm text-muted-foreground">
            <p>Aucune classe pour cette année scolaire.</p>
            <a href="/class-generation" className="inline-block text-primary underline">
              Générer les classes
            </a>
          </CardContent>
        </Card>
      ) : data?.maquetteVide ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
            <span>
              Le niveau <strong>{data.class.level?.labelFr}</strong> n'a pas de maquette horaire.
              Il n'y a donc aucun bloc à poser — cet écran part de ce que la maquette prévoit.
            </span>
            <a
              href="/settings/maquette"
              className="whitespace-nowrap rounded-full border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium"
            >
              Remplir la maquette
            </a>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          {/* ---------------------------------------------------- la grille */}
          <Card className="overflow-hidden">
            <CardContent className="overflow-x-auto p-0">
              {isLoading ? (
                <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
              ) : (
                <div className="min-w-[720px]">
                  <div
                    className="grid border-b border-border/60 bg-muted/50 text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
                    style={{ gridTemplateColumns: `70px repeat(${jours.length}, 1fr)` }}
                  >
                    <div className="px-2 py-2" />
                    {jours.map((j) => (
                      <div key={j.iso} className="border-l border-border/60 px-2 py-2 text-center">
                        {j.label}
                      </div>
                    ))}
                  </div>

                  <div
                    className="relative grid"
                    style={{ gridTemplateColumns: `70px repeat(${jours.length}, 1fr)` }}
                  >
                    {/* La colonne des heures, puis une case par (jour, créneau). */}
                    {grille.map((cr) => (
                      <Fragment key={cr.startTime}>
                        <div className="h-9 border-b border-border/40 px-2 py-1 text-right text-[11px] tabular-nums text-muted-foreground">
                          {cr.startTime}
                        </div>
                        {jours.map((j) => {
                          const occupe = cours.find(
                            (c) => c.weekday === j.iso
                              && minutes(c.startTime) <= cr.minutes
                              && minutes(c.endTime) > cr.minutes
                          );
                          const debut = occupe && minutes(occupe.startTime) === cr.minutes;

                          // Une case déjà couverte par un bloc n'affiche rien :
                          // le bloc est dessiné une seule fois, sur sa première
                          // case, et s'étire par `gridRow`.
                          if (occupe && !debut) return <div key={j.iso} className="border-b border-l border-border/40" />;

                          if (occupe && debut) {
                            const enConflit = conflitsPar.has(occupe.id);
                            return (
                              <div
                                key={j.iso}
                                className="relative border-b border-l border-border/40 p-0.5"
                                style={{ gridRow: `span ${hauteur(occupe, canevas.slotMinutes)}` }}
                              >
                                <Bloc
                                  cours={occupe}
                                  enConflit={enConflit}
                                  conflits={conflitsPar.get(occupe.id)}
                                  salles={salles}
                                  canWrite={canWrite}
                                  onDelete={() => supprimer(occupe)}
                                  onSalle={(id) => changerSalle(occupe, id)}
                                />
                              </div>
                            );
                          }

                          const vise = selection && survol
                            && survol.weekday === j.iso
                            && cr.minutes >= survol.minutes
                            && cr.minutes < survol.minutes + selection.minutes;

                          return (
                            <button
                              key={j.iso}
                              type="button"
                              disabled={!canWrite || !selection}
                              onMouseEnter={() => setSurvol({ weekday: j.iso, minutes: cr.minutes })}
                              onMouseLeave={() => setSurvol(null)}
                              onClick={() => poser(j.iso, cr.minutes)}
                              className={cn(
                                'h-9 border-b border-l border-border/40 transition-colors',
                                selection && canWrite && 'cursor-pointer hover:bg-primary/5',
                                vise && 'bg-primary/15'
                              )}
                            />
                          );
                        })}
                      </Fragment>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* --------------------------------------------------- la palette */}
          <div className="space-y-3">
            <Card>
              <CardContent className="space-y-3 p-4">
                <div>
                  <p className="text-sm font-semibold">Blocs à poser</p>
                  <p className="text-xs text-muted-foreground">
                    Les séances que la maquette prévoit. Choisissez-en un, puis cliquez sur la
                    grille.
                  </p>
                </div>

                <div className="space-y-2">
                  {reste.map((r) => (
                    <LigneReste
                      key={r.uniteId}
                      reste={r}
                      selection={selection}
                      canWrite={canWrite}
                      onPick={setSelection}
                    />
                  ))}
                </div>

                {selection && (
                  <button
                    type="button"
                    onClick={() => setSelection(null)}
                    className="w-full rounded-lg border border-border/60 px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted/50"
                  >
                    Annuler la sélection
                  </button>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-sm">
                {totalRestant > 0 ? (
                  <span className="flex items-start gap-2 text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <strong>{hm(totalRestant)}</strong> encore à poser sur{' '}
                      {hm(data?.minutesDues ?? 0)}.
                    </span>
                  </span>
                ) : (
                  <span className="flex items-center gap-2 text-emerald-700">
                    <Check className="h-4 w-4" /> Toute la maquette est posée.
                  </span>
                )}
              </CardContent>
            </Card>

            {conflitsPar.size > 0 && (
              <Card className="border-destructive/40 bg-destructive/5">
                <CardContent className="p-4 text-sm text-destructive">
                  <span className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {conflitsPar.size} cours se chevauchent. Ils restent enregistrés — à vous de
                      trancher.
                    </span>
                  </span>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        L'enseignant est repris de l'affectation de la classe : poser un bloc d'arabe pose le cours
        avec son professeur. Les conflits sont signalés, jamais bloqués — une grille se construit
        en plusieurs passes.
      </p>

      {reglage && <CanevasDialog onClose={() => setReglage(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------ un bloc -- */

function Bloc({ cours, enConflit, conflits, salles, canWrite, onDelete, onSalle }) {
  return (
    <div
      className={cn(
        'group relative flex h-full flex-col justify-between overflow-hidden rounded-md px-1.5 py-1 text-[11px] leading-tight',
        enConflit && 'ring-2 ring-destructive'
      )}
      style={{
        background: cours.unite?.colorBg || '#e5e7eb',
        color: cours.unite?.colorText || '#111827',
      }}
      title={enConflit
        ? `Chevauche : ${conflits.map((c) => c.unite?.labelFr ?? 'un cours').join(', ')}`
        : undefined}
    >
      <div className="min-w-0">
        <p className="truncate font-semibold">{cours.unite?.labelFr}</p>
        <p className="truncate opacity-80">
          {cours.employee ? `${cours.employee.lastName}` : 'sans enseignant'}
        </p>
      </div>

      <div className="flex items-center justify-between gap-1">
        <span className="truncate opacity-70">{cours.startTime}–{cours.endTime}</span>
        {canWrite && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            <select
              value={cours.roomId ?? ''}
              onChange={(e) => onSalle(e.target.value)}
              className="max-w-16 rounded bg-white/80 px-1 text-[10px] text-black"
              title="Salle"
            >
              <option value="">salle…</option>
              {salles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button type="button" title="Retirer" onClick={onDelete} className="rounded bg-white/80 p-0.5 text-destructive">
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------- une ligne de reste */

/**
 * Une unité et ses blocs restants.
 *
 * Les durées viennent de la maquette : on ne dessine pas une durée à la main.
 * Une pastille par séance encore à poser — ce qui rend le compte lisible d'un
 * coup d'œil, là où « il reste 240 min » demande un calcul.
 */
function LigneReste({ reste, selection, canWrite, onPick }) {
  const restantes = Math.max(0, reste.minutesRestantes);
  const durees = reste.seances?.length ? reste.seances : [60];
  const choisi = selection?.uniteId === reste.uniteId;

  return (
    <div className={cn('rounded-lg border p-2', choisi ? 'border-primary bg-primary/5' : 'border-border/60')}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-3 w-3 shrink-0 rounded-sm"
            style={{ background: reste.unite?.colorBg || 'var(--muted)' }}
          />
          <span className="truncate text-sm font-medium">{reste.unite?.labelFr}</span>
        </span>
        <span className={cn(
          'shrink-0 text-xs tabular-nums',
          restantes > 0 ? 'text-amber-700' : 'text-emerald-700'
        )}>
          {restantes > 0 ? `reste ${hm(restantes)}` : 'complet'}
        </span>
      </div>

      {canWrite && restantes > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {[...new Set(durees)].map((min) => (
            <button
              key={min}
              type="button"
              onClick={() => onPick(
                choisi && selection.minutes === min
                  ? null
                  : { uniteId: reste.uniteId, minutes: min, label: reste.unite?.labelFr }
              )}
              className={cn(
                'rounded-md border px-2 py-0.5 text-xs transition-colors',
                choisi && selection.minutes === min
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border/60 hover:bg-muted/60'
              )}
            >
              {hm(min)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ le canevas -- */

/**
 * Le cadre de la grille : quels jours, de quand à quand, à quel pas.
 *
 * `teachingDays` sert AUSSI au calendrier scolaire, qui retombait sur un
 * lundi–samedi présumé faute de savoir. Le dire ici évite qu'on se demande
 * pourquoi le calendrier change en réglant l'emploi du temps.
 */
function CanevasDialog({ onClose }) {
  const { data } = useCanevas();
  const save = useSetCanevas();
  const [form, setForm] = useState(null);
  const v = form ?? data ?? {};

  const set = (k, val) => setForm({ ...(form ?? data ?? {}), [k]: val });
  const bascule = (iso) => {
    const cur = v.teachingDays ?? [];
    set('teachingDays', cur.includes(iso) ? cur.filter((x) => x !== iso) : [...cur, iso].sort());
  };

  const submit = () =>
    save.mutate(
      {
        teachingDays: v.teachingDays,
        dayStartTime: v.dayStartTime,
        dayEndTime: v.dayEndTime,
        slotMinutes: Number(v.slotMinutes),
      },
      {
        onSuccess: () => { toast.success('Canevas enregistré'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Canevas horaire"
        description="Le cadre de la grille : quels jours, de quelle heure à quelle heure."
      />

      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Jours travaillés</Label>
          <div className="flex flex-wrap gap-1">
            {JOURS.map((j) => (
              <button
                key={j.iso}
                type="button"
                onClick={() => bascule(j.iso)}
                className={cn(
                  'rounded-md border px-2.5 py-1 text-xs transition-colors',
                  (v.teachingDays ?? []).includes(j.iso)
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border/60 hover:bg-muted/60'
                )}
              >
                {j.label.slice(0, 3)}
              </button>
            ))}
          </div>
          <p className="pt-1 text-xs text-muted-foreground">
            Ils servent aussi au calendrier scolaire : un samedi retiré ici cesse d'y compter comme
            jour d'école.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Début</Label>
            <Input type="time" value={v.dayStartTime ?? '08:00'}
              onChange={(e) => set('dayStartTime', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Fin</Label>
            <Input type="time" value={v.dayEndTime ?? '18:00'}
              onChange={(e) => set('dayEndTime', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Pas</Label>
            <Select value={String(v.slotMinutes ?? 30)} onChange={(e) => set('slotMinutes', e.target.value)}>
              {[5, 10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </Select>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={save.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={save.isPending}>
          <Save className="h-4 w-4" /> {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
