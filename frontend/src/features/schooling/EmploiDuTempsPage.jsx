import { useMemo, useRef, useState } from 'react';
import {
  CalendarRange, Trash2, AlertTriangle, Check, Info, Settings2, X, Save, GripVertical,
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
import { creneaux, conflits, minutes, hhmm } from '@boti/core/edt';
import {
  useEdtClasse, useCanevas, useSetCanevas, useSalles,
  useCreerCours, useMajCours, useRetirerCours,
} from './edt.api';
import { useAffectationApercu } from './affectation-prof.api';

/**
 * L'emploi du temps — on glisse les blocs sur la grille.
 *
 * LA GRILLE EST UN AXE DE TEMPS, pas une liste de séances numérotées. Un cours
 * est (jour, heure de début, durée) et se pose où l'on veut ; il occupe autant
 * de place que sa durée.
 *
 * LES BLOCS DE LA PALETTE VIENNENT DE LA MAQUETTE. On ne dessine pas une durée
 * à la main : la maquette a déjà dit « l'arabe, c'est huit séances d'une
 * heure », et la palette propose ces blocs-là avec ce qu'il en reste. C'est ce
 * qui permet d'écrire « il reste 2 h d'arabe » — une grille seule montre ce qui
 * EST posé, jamais ce qui manque.
 *
 * PENDANT LE GLISSEMENT, TOUTE LA GRILLE RÉPOND. Chaque case se teinte selon
 * qu'elle accepte le bloc ou non, calculée par le MÊME moteur que celui du
 * serveur (`@boti/core/edt`). Voir où ça tient avant de lâcher vaut mieux que
 * lâcher puis lire un message d'erreur : sur une semaine à trente cours, on
 * cherche une place, on ne la devine pas.
 *
 * Les blocs POSÉS se glissent aussi : déplacer un cours est le geste le plus
 * fréquent une fois la grille remplie, et le refaire en supprimant/reposant
 * ferait perdre sa salle et son enseignant.
 */

const JOURS = [
  { iso: 1, label: 'Lundi', court: 'Lun' },
  { iso: 2, label: 'Mardi', court: 'Mar' },
  { iso: 3, label: 'Mercredi', court: 'Mer' },
  { iso: 4, label: 'Jeudi', court: 'Jeu' },
  { iso: 5, label: 'Vendredi', court: 'Ven' },
  { iso: 6, label: 'Samedi', court: 'Sam' },
  { iso: 7, label: 'Dimanche', court: 'Dim' },
];

/** Hauteur d'un créneau, en pixels. Assez haut pour qu'un bloc reste lisible. */
const H = 34;

/** 90 → « 1 h 30 ». */
const hm = (min) => {
  const m = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
};

/** Le texte lisible sur un fond donné — un bleu foncé ne supporte pas du noir. */
const encre = (bg, fallback) => {
  if (fallback) return fallback;
  const hex = String(bg ?? '').replace('#', '');
  if (hex.length !== 6) return '#111827';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  // Luminance perçue : le vert pèse plus que le rouge, le bleu presque rien.
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#ffffff';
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
  // Ce qu'on tient : un bloc neuf venu de la palette, ou un cours déjà posé.
  const [porte, setPorte] = useState(null);
  const [cible, setCible] = useState(null); // { weekday, minutes }
  // `dragover` se déclenche en rafale ; un ref évite de reconstruire l'état à
  // chaque pixel alors que seule la case survolée compte.
  const derniereCible = useRef(null);

  // Stabilisés : sans `useMemo`, ces deux valeurs se recréent à chaque rendu et
  // font retourner les 90 calculs de validité à chaque pixel du glissement.
  const canevas = useMemo(
    () => data?.canevas ?? {
      teachingDays: [1, 2, 3, 4, 5, 6], dayStartTime: '08:00', dayEndTime: '18:00', slotMinutes: 30,
    },
    [data]
  );
  const cours = useMemo(() => data?.cours ?? [], [data]);
  const grille = useMemo(() => creneaux(canevas), [canevas]);
  const jours = JOURS.filter((j) => (canevas.teachingDays ?? []).includes(j.iso));
  const reste = data?.reste ?? [];
  const salles = sallesData?.rooms ?? [];
  const pas = canevas.slotMinutes ?? 30;

  /** Les conflits de chaque cours posé — calculés à l'affichage, jamais stockés. */
  const conflitsPar = useMemo(() => {
    const out = new Map();
    for (const c of cours) {
      const cs = conflits(c, { autres: cours, canevas });
      if (cs.length) out.set(c.id, cs);
    }
    return out;
  }, [cours, canevas]);

  /**
   * Où le bloc porté peut se poser — pour toute la grille, d'un coup.
   *
   * Le même moteur que le serveur. Quatre-vingt-dix cases contre trente cours,
   * c'est trivial à calculer et ça change tout à l'usage : on VOIT la place
   * libre au lieu de la chercher.
   */
  const validite = useMemo(() => {
    if (!porte) return null;
    const autres = porte.coursId ? cours.filter((c) => c.id !== porte.coursId) : cours;
    const out = new Map();
    for (const j of jours) {
      for (const cr of grille) {
        const fin = cr.minutes + porte.minutes;
        const cs = conflits(
          {
            id: porte.coursId,
            classId: active?.id,
            employeeId: porte.employeeId ?? null,
            roomId: porte.roomId ?? null,
            weekday: j.iso,
            startTime: hhmm(cr.minutes),
            endTime: hhmm(fin),
          },
          { autres, canevas }
        );
        out.set(`${j.iso}:${cr.minutes}`, cs);
      }
    }
    return out;
  }, [porte, cours, grille, jours, canevas, active]);

  const deposer = (weekday, debutMin) => {
    if (!porte || !canWrite) return;
    const fin = debutMin + porte.minutes;

    if (porte.coursId) {
      maj.mutate(
        { id: porte.coursId, weekday, startTime: hhmm(debutMin), endTime: hhmm(fin) },
        { onError: (e) => toast.error(e.message || 'Échec') }
      );
    } else {
      creer.mutate(
        {
          academicYearId: yearId,
          classId: active.id,
          uniteId: porte.uniteId,
          weekday,
          startTime: hhmm(debutMin),
          endTime: hhmm(fin),
        },
        {
          onSuccess: (r) => {
            if (r.conflits?.length) toast.error(r.conflits[0].label);
          },
          onError: (e) => toast.error(e.message || 'Échec'),
        }
      );
    }
    setPorte(null);
    setCible(null);
  };

  const totalRestant = reste.reduce((s, r) => s + Math.max(0, r.minutesRestantes), 0);
  const complet = totalRestant === 0 && (data?.minutesDues ?? 0) > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarRange className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Emploi du temps</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Glissez un bloc depuis la droite, ou déplacez un cours déjà posé.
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
        <Etat titre="Aucune classe pour cette année scolaire" lien="/class-generation" libelle="Générer les classes" />
      ) : data?.maquetteVide ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
            <span>
              Le niveau <strong>{data.class.level?.labelFr}</strong> n'a pas de maquette horaire.
              Il n'y a donc aucun bloc à poser — cet écran part de ce que la maquette prévoit.
            </span>
            <a href="/settings/maquette"
              className="whitespace-nowrap rounded-full border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium">
              Remplir la maquette
            </a>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_290px]">
          {/* ---------------------------------------------------- la grille */}
          <Card className="overflow-hidden">
            <CardContent className="overflow-x-auto p-0">
              {isLoading ? (
                <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
              ) : (
                <div className="min-w-[680px] select-none">
                  {/* Les jours */}
                  <div
                    className="sticky top-0 z-10 grid border-b bg-card"
                    style={{ gridTemplateColumns: `56px repeat(${jours.length}, 1fr)` }}
                  >
                    <div />
                    {jours.map((j) => (
                      <div key={j.iso} className="border-l px-2 py-2 text-center text-sm font-semibold">
                        {j.label}
                      </div>
                    ))}
                  </div>

                  <div
                    className="grid"
                    style={{ gridTemplateColumns: `56px repeat(${jours.length}, 1fr)` }}
                  >
                    {/* La colonne des heures : une étiquette à l'heure ronde
                        seulement. Étiqueter chaque demi-heure double le bruit
                        sans rien apprendre. */}
                    <div className="relative" style={{ height: grille.length * H }}>
                      {grille.map((cr, i) => (
                        <div
                          key={cr.startTime}
                          className={cn(
                            'absolute right-0 w-full pr-2 text-right text-[11px] tabular-nums',
                            cr.minutes % 60 === 0 ? 'font-medium text-foreground' : 'text-muted-foreground/50'
                          )}
                          style={{ top: i * H - 6, height: H }}
                        >
                          {cr.minutes % 60 === 0 ? cr.startTime : ''}
                        </div>
                      ))}
                    </div>

                    {jours.map((j) => (
                      <Colonne
                        key={j.iso}
                        jour={j}
                        grille={grille}
                        cours={cours.filter((c) => c.weekday === j.iso)}
                        conflitsPar={conflitsPar}
                        validite={validite}
                        porte={porte}
                        cible={cible}
                        canWrite={canWrite}
                        salles={salles}
                        pas={pas}
                        onSurvol={(min) => {
                          const cle = `${j.iso}:${min}`;
                          if (derniereCible.current === cle) return;
                          derniereCible.current = cle;
                          setCible({ weekday: j.iso, minutes: min });
                        }}
                        onDepot={(min) => deposer(j.iso, min)}
                        onPrendre={(c) => setPorte({
                          coursId: c.id,
                          uniteId: c.uniteId,
                          minutes: minutes(c.endTime) - minutes(c.startTime),
                          employeeId: c.employeeId,
                          roomId: c.roomId,
                          label: c.unite?.labelFr,
                          colorBg: c.unite?.colorBg,
                        })}
                        onLacher={() => { setPorte(null); setCible(null); derniereCible.current = null; }}
                        onSupprimer={(c) => retirer.mutate(c.id, {
                          onSuccess: () => toast.success('Cours retiré'),
                          onError: (e) => toast.error(e.message || 'Échec'),
                        })}
                        onSalle={(c, roomId) => maj.mutate(
                          { id: c.id, roomId: roomId || null },
                          { onError: (e) => toast.error(e.message || 'Échec') }
                        )}
                      />
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* --------------------------------------------------- la palette */}
          <div className="space-y-3">
            <Card className={cn(complet && 'border-emerald-300 bg-emerald-50/40')}>
              <CardContent className="p-4">
                {complet ? (
                  <span className="flex items-center gap-2 text-sm font-medium text-emerald-800">
                    <Check className="h-4 w-4" /> Toute la maquette est posée.
                  </span>
                ) : (
                  <>
                    <div className="mb-1 flex items-baseline justify-between">
                      <span className="text-sm font-semibold">Reste à poser</span>
                      <span className="text-sm font-semibold tabular-nums text-amber-700">
                        {hm(totalRestant)}
                      </span>
                    </div>
                    {/* La barre dit d'un coup d'œil où en est la semaine. Un
                        pourcentage seul demande une conversion mentale. */}
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{
                          width: `${Math.round(((data?.minutesPosees ?? 0) / Math.max(1, data?.minutesDues ?? 1)) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {hm(data?.minutesPosees ?? 0)} posées sur {hm(data?.minutesDues ?? 0)}
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-2 p-3">
                {reste.map((r) => (
                  <LigneReste
                    key={r.uniteId}
                    reste={r}
                    porte={porte}
                    canWrite={canWrite}
                    onPrendre={setPorte}
                    onLacher={() => { setPorte(null); setCible(null); derniereCible.current = null; }}
                  />
                ))}
                {!reste.length && (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Aucune unité à la maquette de ce niveau.
                  </p>
                )}
              </CardContent>
            </Card>

            {conflitsPar.size > 0 && (
              <Card className="border-destructive/40 bg-destructive/5">
                <CardContent className="space-y-1 p-3 text-xs text-destructive">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {conflitsPar.size} cours en conflit
                  </span>
                  {[...conflitsPar.values()].slice(0, 3).map((cs, i) => (
                    <p key={i} className="truncate opacity-90">{cs[0].label}</p>
                  ))}
                  <p className="pt-1 opacity-70">
                    Ils restent enregistrés — à vous de trancher.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Pendant le glissement, les cases vertes acceptent le bloc et les rouges expliquent pourquoi
        elles le refusent. L'enseignant est repris de l'affectation de la classe.
      </p>

      {reglage && <CanevasDialog onClose={() => setReglage(false)} />}
    </div>
  );
}

/* ------------------------------------------------------- une colonne -- */

/**
 * Un jour : les cases de dépôt en fond, les cours posés par-dessus.
 *
 * Les blocs sont positionnés en absolu plutôt qu'étalés sur des lignes de
 * grille : un bloc doit pouvoir se poser à 8 h 15 sur une grille au pas de 30,
 * et surtout les cases de dépôt doivent rester atteignables SOUS lui — sans
 * quoi on ne peut plus rien déposer là où quelque chose est déjà posé.
 */
function Colonne({
  jour, grille, cours, conflitsPar, validite, porte, cible, canWrite, salles, pas,
  onSurvol, onDepot, onPrendre, onLacher, onSupprimer, onSalle,
}) {
  const hauteurTotale = grille.length * H;
  const debutGrille = grille[0]?.minutes ?? 0;

  return (
    <div className="relative border-l" style={{ height: hauteurTotale }}>
      {/* Les cases de dépôt */}
      {grille.map((cr, i) => {
        const cs = validite?.get(`${jour.iso}:${cr.minutes}`);
        const ok = cs && cs.length === 0;
        const vise = porte && cible
          && cible.weekday === jour.iso
          && cr.minutes >= cible.minutes
          && cr.minutes < cible.minutes + porte.minutes;

        return (
          <div
            key={cr.startTime}
            onDragOver={(e) => { if (porte) { e.preventDefault(); onSurvol(cr.minutes); } }}
            onDrop={(e) => { e.preventDefault(); onDepot(cr.minutes); }}
            className={cn(
              'absolute inset-x-0 border-b transition-colors',
              // L'heure ronde tranche : sans ça, dix-huit lignes identiques
              // rendent la lecture d'une heure précise pénible.
              cr.minutes % 60 === 0 ? 'border-border/70' : 'border-border/25',
              porte && (ok ? 'bg-emerald-500/10' : 'bg-destructive/10'),
              vise && (ok ? 'bg-emerald-500/35' : 'bg-destructive/30')
            )}
            style={{ top: i * H, height: H }}
          />
        );
      })}

      {/* Les cours posés */}
      {cours.map((c) => {
        const debut = minutes(c.startTime);
        const fin = minutes(c.endTime);
        const top = ((debut - debutGrille) / pas) * H;
        const h = ((fin - debut) / pas) * H;
        const enConflit = conflitsPar.has(c.id);
        const porteCelui = porte?.coursId === c.id;

        return (
          <Bloc
            key={c.id}
            cours={c}
            top={top}
            hauteur={h}
            enConflit={enConflit}
            conflits={conflitsPar.get(c.id)}
            estimé={porteCelui}
            salles={salles}
            canWrite={canWrite}
            onPrendre={() => onPrendre(c)}
            onLacher={onLacher}
            onSupprimer={() => onSupprimer(c)}
            onSalle={(id) => onSalle(c, id)}
          />
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ un bloc -- */

function Bloc({
  cours, top, hauteur, enConflit, conflits: cs, estimé, salles, canWrite,
  onPrendre, onLacher, onSupprimer, onSalle,
}) {
  const bg = cours.unite?.colorBg || '#94a3b8';
  const fg = encre(bg, cours.unite?.colorText);
  const court = hauteur < 56;

  return (
    <div
      draggable={canWrite}
      onDragStart={onPrendre}
      onDragEnd={onLacher}
      className={cn(
        'group absolute inset-x-0.5 overflow-hidden rounded-md px-1.5 py-1 text-[11px] leading-tight shadow-sm transition-opacity',
        canWrite && 'cursor-grab active:cursor-grabbing',
        enConflit && 'ring-2 ring-destructive ring-offset-1',
        estimé && 'opacity-40'
      )}
      style={{ top: top + 1, height: hauteur - 2, background: bg, color: fg }}
      title={enConflit ? cs.map((x) => x.label).join('\n') : `${cours.startTime}–${cours.endTime}`}
    >
      <div className="flex items-start gap-1">
        {canWrite && (
          <GripVertical className="mt-0.5 h-3 w-3 shrink-0 opacity-40 group-hover:opacity-80" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{cours.unite?.labelFr}</p>
          {!court && (
            <p className="truncate opacity-80">
              {cours.employee ? cours.employee.lastName : 'sans enseignant'}
              {cours.room ? ` · ${cours.room.name}` : ''}
            </p>
          )}
          <p className="truncate tabular-nums opacity-60">{cours.startTime}–{cours.endTime}</p>
        </div>
      </div>

      {canWrite && (
        <div className="absolute right-0.5 top-0.5 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <select
            value={cours.roomId ?? ''}
            onChange={(e) => onSalle(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            className="max-w-14 rounded bg-white/90 px-1 text-[10px] text-black"
            title="Salle"
          >
            <option value="">salle…</option>
            {salles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button
            type="button"
            title="Retirer"
            onClick={(e) => { e.stopPropagation(); onSupprimer(); }}
            className="rounded bg-white/90 p-0.5 text-destructive"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------- une ligne de palette -- */

/**
 * Une unité et ses blocs restants, chacun saisissable.
 *
 * Une pastille par durée que la maquette prévoit — on ne dessine pas une durée
 * à la main. Le compte restant se lit en heures, pas en minutes : « reste 2 h »
 * se comprend, « reste 120 min » demande une conversion.
 */
function LigneReste({ reste, porte, canWrite, onPrendre, onLacher }) {
  const restantes = Math.max(0, reste.minutesRestantes);
  const durees = [...new Set(reste.seances?.length ? reste.seances : [60])];
  const bg = reste.unite?.colorBg || '#94a3b8';
  const fini = restantes === 0;

  return (
    <div className={cn('rounded-lg border p-2 transition-opacity', fini && 'opacity-50')}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: bg }} />
          <span className="truncate text-sm font-medium">{reste.unite?.labelFr}</span>
        </span>
        <span className={cn(
          'shrink-0 text-xs tabular-nums',
          fini ? 'text-emerald-700' : 'text-amber-700'
        )}>
          {fini ? '✓' : hm(restantes)}
        </span>
      </div>

      {canWrite && !fini && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {durees.map((min) => {
            const tenu = porte && !porte.coursId && porte.uniteId === reste.uniteId && porte.minutes === min;
            return (
              <div
                key={min}
                draggable
                onDragStart={() => onPrendre({
                  uniteId: reste.uniteId,
                  minutes: min,
                  employeeId: reste.employee?.id ?? null,
                  label: reste.unite?.labelFr,
                  colorBg: bg,
                })}
                onDragEnd={onLacher}
                className={cn(
                  'cursor-grab select-none rounded-md px-2 py-1 text-xs font-medium shadow-sm transition-transform active:cursor-grabbing',
                  tenu ? 'scale-95 opacity-50' : 'hover:-translate-y-0.5'
                )}
                style={{ background: bg, color: encre(bg, reste.unite?.colorText) }}
              >
                {hm(min)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Etat({ titre, lien, libelle }) {
  return (
    <Card>
      <CardContent className="space-y-2 py-10 text-center text-sm text-muted-foreground">
        <p>{titre}</p>
        {lien && <a href={lien} className="inline-block text-primary underline">{libelle}</a>}
      </CardContent>
    </Card>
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
                {j.court}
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
