import { useMemo, useRef, useState } from 'react';
import {
  CalendarRange, Trash2, AlertTriangle, Check, Info, Settings2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { creneaux, conflits, minutes, hhmm } from '@boti/core/edt';
import {
  useEdtClasse, useSetCanevas, useSalles,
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
 *
 * LA GRILLE S'ADAPTE À L'ÉCRAN. Les hauteurs sont en POURCENTAGE, pas en
 * pixels : la journée entière tient à l'image, quelle que soit sa longueur.
 * Une hauteur fixe obligeait à faire défiler pour voir l'après-midi — donc à
 * poser un cours sans voir le reste de la journée, ce qui est précisément ce
 * qu'on cherche à éviter.
 *
 * ET LE CANEVAS EST SUR L'ÉCRAN, pas dans un dialogue. « De 8 h à 17 h,
 * lundi–vendredi » est ce qu'on veut changer EN REGARDANT la grille — parce
 * qu'on s'aperçoit qu'il manque une heure le soir en constatant qu'un bloc ne
 * rentre pas. Le cacher derrière un bouton obligeait à ouvrir, régler, fermer,
 * regarder.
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



/** 90 → « 1 h 30 ». */
const hm = (min) => {
  const m = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  // Zéro se dit « 0 h » et non « 0 min » : « 0 min posées sur 29 h 30 » mélange
  // deux unités dans la même phrase et se lit deux fois.
  if (!m) return '0 h';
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
            <BarreCanevas canevas={canevas} canWrite={canWrite} />
            <CardContent className="overflow-x-auto p-0">
              {isLoading ? (
                <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
              ) : (
                <div
                  className="flex min-w-[680px] select-none flex-col"
                  style={{ height: 'clamp(420px, calc(100vh - 340px), 900px)' }}
                >
                  {/* Les jours */}
                  <div
                    className="grid shrink-0 border-b bg-muted/30"
                    style={{ gridTemplateColumns: `54px repeat(${jours.length}, 1fr)` }}
                  >
                    <div />
                    {jours.map((j) => (
                      <div key={j.iso} className="border-l px-2 py-1.5 text-center text-sm font-semibold">
                        {j.label}
                      </div>
                    ))}
                  </div>

                  {/* Le corps : il prend toute la hauteur restante, et les
                      créneaux se la partagent. C'est ce qui fait tenir la
                      journée entière à l'image. */}
                  <div
                    className="grid min-h-0 flex-1"
                    style={{ gridTemplateColumns: `54px repeat(${jours.length}, 1fr)` }}
                  >
                    {/* La colonne des heures : une étiquette à l'heure ronde
                        seulement. Étiqueter chaque demi-heure double le bruit
                        sans rien apprendre. */}
                    <div className="relative">
                      {grille.map((cr, i) => (
                        cr.minutes % 60 === 0 ? (
                          <div
                            key={cr.startTime}
                            className="absolute right-0 w-full -translate-y-1/2 pr-2 text-right text-[11px] font-medium tabular-nums text-muted-foreground"
                            style={{ top: `${(i / grille.length) * 100}%` }}
                          >
                            {cr.startTime}
                          </div>
                        ) : null
                      ))}
                    </div>

                    {jours.map((j, idx) => (
                      <Colonne
                        key={j.iso}
                        jour={j}
                        idx={idx}
                        grille={grille}
                        cours={cours.filter((c) => c.weekday === j.iso)}
                        conflitsPar={conflitsPar}
                        validite={validite}
                        porte={porte}
                        cible={cible}
                        canWrite={canWrite}
                        salles={salles}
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
              <CardContent className="max-h-[46vh] space-y-1.5 overflow-y-auto p-2">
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
  jour, idx, grille, cours, conflitsPar, validite, porte, cible, canWrite, salles,
  onSurvol, onDepot, onPrendre, onLacher, onSupprimer, onSalle,
}) {
  const n = grille.length;
  const debutGrille = grille[0]?.minutes ?? 0;
  const finGrille = (grille.at(-1)?.minutes ?? 0) + (grille[1]?.minutes - grille[0]?.minutes || 30);
  const etendue = Math.max(1, finGrille - debutGrille);
  const pct = (m) => ((m - debutGrille) / etendue) * 100;

  return (
    <div
      className={cn(
        'relative border-l',
        // Une colonne sur deux très légèrement teintée : l'œil suit la
        // verticale sans avoir à compter les colonnes.
        idx % 2 === 1 && 'bg-muted/20'
      )}
    >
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
              cr.minutes % 60 === 0 ? 'border-border/60' : 'border-border/20',
              porte && (ok ? 'bg-emerald-500/10' : 'bg-destructive/10'),
              vise && (ok ? 'bg-emerald-500/40' : 'bg-destructive/30')
            )}
            style={{ top: `${(i / n) * 100}%`, height: `${100 / n}%` }}
          />
        );
      })}

      {/* Les cours posés */}
      {cours.map((c) => {
        const debut = minutes(c.startTime);
        const fin = minutes(c.endTime);
        return (
          <Bloc
            key={c.id}
            cours={c}
            top={pct(debut)}
            hauteur={pct(fin) - pct(debut)}
            enConflit={conflitsPar.has(c.id)}
            conflits={conflitsPar.get(c.id)}
            porteCelui={porte?.coursId === c.id}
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
  cours, top, hauteur, enConflit, conflits: cs, porteCelui, salles, canWrite,
  onPrendre, onLacher, onSupprimer, onSalle,
}) {
  const bg = cours.unite?.colorBg || '#94a3b8';
  const fg = encre(bg, cours.unite?.colorText);
  // Sous 7 % de la journée — moins d'une demi-heure sur neuf heures — il n'y a
  // pas la place pour trois lignes. En entasser trois donne trois lignes
  // illisibles plutôt qu'une claire.
  const court = hauteur < 7;

  return (
    <div
      draggable={canWrite}
      onDragStart={onPrendre}
      onDragEnd={onLacher}
      className={cn(
        'group absolute inset-x-[3px] overflow-hidden rounded-md px-1.5 py-1 text-[11px] leading-tight shadow-sm ring-1 ring-black/5 transition-all',
        canWrite && 'cursor-grab hover:shadow-md active:cursor-grabbing',
        enConflit && 'ring-2 ring-destructive',
        porteCelui && 'opacity-30'
      )}
      style={{ top: `calc(${top}% + 1px)`, height: `calc(${hauteur}% - 2px)`, background: bg, color: fg }}
      title={enConflit ? cs.map((x) => x.label).join('\n') : `${cours.unite?.labelFr} · ${cours.startTime}–${cours.endTime}`}
    >
      <p className="truncate font-semibold">{cours.unite?.labelFr}</p>
      {!court && (
        <>
          <p className="truncate opacity-85">
            {cours.employee ? cours.employee.lastName : 'sans enseignant'}
          </p>
          <p className="truncate tabular-nums opacity-65">
            {cours.startTime}–{cours.endTime}{cours.room ? ` · ${cours.room.name}` : ''}
          </p>
        </>
      )}

      {canWrite && (
        <div className="absolute right-0.5 top-0.5 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <select
            value={cours.roomId ?? ''}
            onChange={(e) => onSalle(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="max-w-14 rounded bg-white/95 px-1 text-[10px] text-black shadow"
            title="Salle"
          >
            <option value="">salle…</option>
            {salles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button
            type="button"
            title="Retirer"
            onClick={(e) => { e.stopPropagation(); onSupprimer(); }}
            className="rounded bg-white/95 p-0.5 text-destructive shadow"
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
 * Le cadre de la grille, réglable SANS la quitter.
 *
 * « De 8 h à 17 h, lundi–vendredi » est ce qu'on veut changer EN REGARDANT la
 * grille : on s'aperçoit qu'il manque une heure le soir en constatant qu'un
 * bloc ne rentre pas. Derrière un bouton, il fallait ouvrir, régler, fermer,
 * regarder — quatre gestes pour un réglage qu'on ajuste trois fois de suite.
 *
 * Chaque champ enregistre en le quittant : pas de bouton, parce qu'un bouton
 * « Enregistrer » sur une barre de réglage se fait oublier, et l'école croit
 * avoir changé la journée alors que rien n'est parti.
 *
 * `teachingDays` sert AUSSI au calendrier scolaire — un samedi retiré ici
 * cesse d'y compter comme jour d'école. C'est écrit dans l'infobulle plutôt que
 * découvert.
 */
function BarreCanevas({ canevas, canWrite }) {
  const save = useSetCanevas();
  const [local, setLocal] = useState(null);
  const v = local ?? canevas;

  const envoyer = (patch) => {
    setLocal({ ...v, ...patch });
    save.mutate(patch, {
      onSuccess: () => setLocal(null),
      onError: (e) => { setLocal(null); toast.error(e.message || 'Échec'); },
    });
  };

  const bascule = (iso) => {
    const cur = v.teachingDays ?? [];
    const next = cur.includes(iso) ? cur.filter((x) => x !== iso) : [...cur, iso].sort();
    if (!next.length) return toast.error('Il faut au moins un jour travaillé');
    envoyer({ teachingDays: next });
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-muted/20 px-3 py-2 text-xs">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <Settings2 className="h-3.5 w-3.5" /> Canevas
      </span>

      <div
        className="flex items-center gap-0.5"
        title="Ces jours servent aussi au calendrier scolaire : un samedi retiré ici cesse d'y compter comme jour d'école."
      >
        {JOURS.map((j) => {
          const on = (v.teachingDays ?? []).includes(j.iso);
          return (
            <button
              key={j.iso}
              type="button"
              disabled={!canWrite}
              onClick={() => bascule(j.iso)}
              className={cn(
                'rounded px-1.5 py-0.5 font-medium transition-colors',
                on ? 'bg-primary text-primary-foreground' : 'text-muted-foreground/60 hover:bg-muted',
                !canWrite && 'cursor-default'
              )}
            >
              {j.court}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="time"
          disabled={!canWrite}
          value={v.dayStartTime ?? '08:00'}
          onChange={(e) => setLocal({ ...v, dayStartTime: e.target.value })}
          onBlur={(e) => e.target.value !== canevas.dayStartTime && envoyer({ dayStartTime: e.target.value })}
          className="rounded border border-border/60 bg-card px-1.5 py-0.5 tabular-nums"
        />
        <span className="text-muted-foreground">→</span>
        <input
          type="time"
          disabled={!canWrite}
          value={v.dayEndTime ?? '18:00'}
          onChange={(e) => setLocal({ ...v, dayEndTime: e.target.value })}
          onBlur={(e) => e.target.value !== canevas.dayEndTime && envoyer({ dayEndTime: e.target.value })}
          className="rounded border border-border/60 bg-card px-1.5 py-0.5 tabular-nums"
        />
      </div>

      <label className="flex items-center gap-1.5 text-muted-foreground">
        pas
        <select
          disabled={!canWrite}
          value={String(v.slotMinutes ?? 30)}
          onChange={(e) => envoyer({ slotMinutes: Number(e.target.value) })}
          className="rounded border border-border/60 bg-card px-1.5 py-0.5"
        >
          {[15, 20, 30, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
        </select>
      </label>

      {save.isPending && <span className="text-muted-foreground">enregistrement…</span>}
    </div>
  );
}
