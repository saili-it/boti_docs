import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  CalendarRange, Trash2, AlertTriangle, Check, Info, MousePointerClick, X, Save, Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { creneaux, conflits, minutes, hhmm } from '@boti/core/edt';
import { proposables } from '@boti/core/affectation';
import {
  useEdtClasse, useSetCanevas, useSalles,
  useCreerCours, useMajCours, useRetirerCours,
} from './edt.api';
import { useAffectationApercu, useCandidats } from './affectation-prof.api';

/**
 * L'emploi du temps — on glisse les blocs sur la grille.
 *
 * LA GRILLE EST UN AXE DE TEMPS, pas une liste de séances numérotées. Un cours
 * est (jour, heure de début, durée) et se pose où l'on veut.
 *
 * LES BLOCS DE LA PALETTE VIENNENT DE LA MAQUETTE. On ne dessine pas une durée
 * à la main : la maquette a dit « l'arabe, c'est huit séances d'une heure », et
 * la palette propose ces blocs-là avec ce qu'il en RESTE. Une grille seule
 * montre ce qui est posé, jamais ce qui manque.
 *
 * PENDANT LE GLISSEMENT, TOUTE LA GRILLE RÉPOND — vert où le bloc tient, rouge
 * ailleurs, calculé par le MÊME moteur que le serveur. Sur une semaine à trente
 * cours, on cherche une place ; on ne la devine pas.
 *
 * LES HAUTEURS SONT EN POURCENTAGE : la journée entière tient à l'écran, qu'elle
 * fasse six heures ou douze. En pixels, il fallait faire défiler pour voir
 * l'après-midi — donc poser un cours sans voir le reste de la journée.
 *
 * SUR LE CHOIX DES COULEURS : les blocs sont peints en APLAT PLEIN, dans la
 * couleur que l'école a donnée à l'unité. Une matière se reconnaît alors de
 * loin, sans lire — ce qui est le geste réel devant un emploi du temps.
 *
 * Le prix à payer est le contraste du texte, qui ne peut plus être fixe : un
 * rouge sombre veut du blanc, un jaune veut du noir. Il se calcule par
 * luminance, et `colorText` du référentiel prime quand l'école l'a renseigné.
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

const NAVY = '#0f1b3d';

/** 90 → « 1 h 30 ». Zéro se dit « 0 h » : « 0 min » mélange deux unités. */
const hm = (min) => {
  const m = Math.max(0, Math.round(Number(min) || 0));
  if (!m) return '0 h';
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
};

/**
 * Le texte lisible sur un fond donné.
 *
 * Les blocs sont peints en APLAT PLEIN, et les unités portent des couleurs
 * choisies par l'école : un rouge sombre veut du blanc, un jaune veut du noir.
 * Fixer une couleur de texte rendrait la moitié des matières illisibles.
 *
 * `colorText` du référentiel prime quand l'école l'a renseigné : elle a le
 * droit de contredire le calcul.
 */
const encre = (bg, choisie) => {
  if (choisie) return choisie;
  const h = String(bg ?? '').replace('#', '');
  if (h.length !== 6) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  // Luminance perçue : le vert pèse plus que le rouge, le bleu presque rien.
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#ffffff';
};

/** « #b91c1c » + 0.12 → « rgba(185,28,28,0.12) ». */
const teinte = (hex, alpha) => {
  const h = String(hex ?? '').replace('#', '');
  if (h.length !== 6) return `rgba(148,163,184,${alpha})`;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${alpha})`;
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

  // La classe est dans l'ADRESSE, pas seulement dans l'état : on arrive ici
  // depuis la séance d'un enseignant, et retomber sur la première classe de la
  // liste obligerait à retrouver la bonne à la main. L'adresse se partage aussi.
  const [params, setParams] = useSearchParams();
  const classId = params.get('classId') ?? '';
  const setClassId = (id) => setParams(id ? { classId: id } : {}, { replace: true });
  const active = classes.find((c) => c.id === classId) ?? classes[0];

  const { data, isLoading } = useEdtClasse(
    active && yearId ? { classId: active.id, academicYearId: yearId } : undefined
  );
  const { data: sallesData } = useSalles();
  const creer = useCreerCours();
  const maj = useMajCours();
  const retirer = useRetirerCours();

  // La séance ouverte en fiche. Le glisser-déposer et le clic partagent le
  // même bloc : un `ref` distingue les deux, sans quoi tout déplacement
  // finirait par ouvrir la fiche en lâchant.
  const [ouvert, setOuvert] = useState(null);
  const [porte, setPorte] = useState(null);
  const [cible, setCible] = useState(null);
  const derniereCible = useRef(null);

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
  // Les contraintes de chaque enseignant concerné : disponibilités déclarées,
  // plafond journalier, et si le contrat EXIGE des disponibilités. Sans elles,
  // le vert du glissement promettait ce que le serveur refusait ensuite.
  const enseignants = useMemo(() => data?.enseignants ?? {}, [data]);
  const salles = sallesData?.rooms ?? [];


  const conflitsPar = useMemo(() => {
    const out = new Map();
    for (const c of cours) {
      const e = c.employeeId ? enseignants[c.employeeId] : null;
      const cs = conflits(c, {
        autres: cours,
        canevas,
        disponibilites: e?.disponibilites ?? null,
        disponibilitesRequises: e?.disponibilitesRequises ?? false,
        maxHeuresJour: e?.maxHeuresJour ?? null,
      });
      if (cs.length) out.set(c.id, cs);
    }
    return out;
  }, [cours, canevas, enseignants]);

  const validite = useMemo(() => {
    if (!porte) return null;
    const autres = porte.coursId ? cours.filter((c) => c.id !== porte.coursId) : cours;
    const e = porte.employeeId ? enseignants[porte.employeeId] : null;
    const options = {
      autres,
      canevas,
      disponibilites: e?.disponibilites ?? null,
      disponibilitesRequises: e?.disponibilitesRequises ?? false,
      maxHeuresJour: e?.maxHeuresJour ?? null,
    };
    const out = new Map();
    for (const j of jours) {
      for (const cr of grille) {
        out.set(`${j.iso}:${cr.minutes}`, conflits(
          {
            id: porte.coursId,
            classId: active?.id,
            employeeId: porte.employeeId ?? null,
            roomId: porte.roomId ?? null,
            weekday: j.iso,
            startTime: hhmm(cr.minutes),
            endTime: hhmm(cr.minutes + porte.minutes),
          },
          options
        ));
      }
    }
    return out;
  }, [porte, cours, grille, jours, canevas, active, enseignants]);

  const lacher = () => { setPorte(null); setCible(null); derniereCible.current = null; };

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
          academicYearId: yearId, classId: active.id, uniteId: porte.uniteId,
          weekday, startTime: hhmm(debutMin), endTime: hhmm(fin),
        },
        {
          onSuccess: (r) => { if (r.conflits?.length) toast.error(r.conflits[0].label); },
          onError: (e) => toast.error(e.message || 'Échec'),
        }
      );
    }
    lacher();
  };

  const totalRestant = reste.reduce((s, r) => s + Math.max(0, r.minutesRestantes), 0);
  const dues = data?.minutesDues ?? 0;
  const posees = data?.minutesPosees ?? 0;
  const complet = totalRestant === 0 && dues > 0;
  const avancement = dues ? Math.round((posees / dues) * 100) : 0;
  // Un manque se signale UNE fois, en bas de l'écran — pas sur chacune des
  // vingt-sept cases, où il noierait les noms de matière qu'on vient lire.
  const sansProf = cours.filter((c) => !c.employeeId).length;
  // Le cas qui rend TOUTE la grille rouge, et qu'il vaut mieux nommer que
  // laisser deviner.
  const vacatairesSansDispo = [...new Set(
    cours
      .filter((c) => c.employeeId
        && enseignants[c.employeeId]?.disponibilitesRequises
        && !(enseignants[c.employeeId]?.disponibilites ?? []).length)
      .map((c) => c.employee?.lastName)
      .filter(Boolean)
  )];

  return (
    <div className="space-y-4">
      {/* -------------------------------------------------------- l'en-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
            style={{ background: NAVY }}
          >
            <CalendarRange className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold leading-tight tracking-tight">Emploi du temps</h1>
            <p className="text-xs text-muted-foreground">
              {active ? active.displayName : '—'}
              {data?.class?.level?.labelFr ? ` · ${data.class.level.labelFr}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Année</Label>
            <Select className="h-9 w-auto min-w-28" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Classe</Label>
            <Select className="h-9 w-auto min-w-32" value={active?.id ?? ''}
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
        <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
          {/* ---------------------------------------------------- la grille */}
          <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <BarreCanevas canevas={canevas} canWrite={canWrite} />

            <div className="overflow-x-auto">
              {isLoading ? (
                <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
              ) : (
                <div
                  className="flex min-w-[760px] select-none flex-col"
                  style={{ height: 'clamp(560px, calc(100vh - 250px), 1100px)' }}
                >
                  <div
                    className="grid shrink-0 border-b bg-muted/40"
                    style={{ gridTemplateColumns: `48px repeat(${jours.length}, 1fr)` }}
                  >
                    <div />
                    {jours.map((j) => (
                      <div
                        key={j.iso}
                        className="border-l px-2 py-2.5 text-center text-sm font-semibold tracking-tight"
                      >
                        {j.label}
                      </div>
                    ))}
                  </div>

                  <div
                    className="relative grid min-h-0 flex-1 pt-2.5"
                    style={{ gridTemplateColumns: `48px repeat(${jours.length}, 1fr)` }}
                  >
                    {/* Le couloir des heures */}
                    <div className="relative bg-muted/15">
                      {grille.map((cr, i) => (
                        cr.minutes % 60 === 0 ? (
                          <div
                            key={cr.startTime}
                            className={cn(
                              'absolute right-0 w-full pr-2 text-right text-xs font-semibold tabular-nums text-muted-foreground',
                              // Centré sur sa ligne, SAUF le premier : sa moitié
                              // haute déborderait dans l'en-tête des jours.
                              i > 0 && '-translate-y-1/2'
                            )}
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
                          colorBg: c.unite?.colorBg,
                        })}
                        onLacher={lacher}
                        onOuvrir={setOuvert}
                      />
                    ))}

                    {/* Une grille vide n'apprend rien : elle dit quoi faire. */}
                    {!cours.length && !porte && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="flex items-center gap-2 rounded-full bg-card/90 px-4 py-2 text-xs font-medium text-muted-foreground shadow-sm ring-1 ring-border">
                          <MousePointerClick className="h-3.5 w-3.5" />
                          Glissez un bloc depuis la droite
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* --------------------------------------------------- la palette */}
          <div className="space-y-3">
            <div
              className={cn(
                'rounded-2xl px-4 py-3 text-white shadow-sm',
                complet && 'bg-emerald-600'
              )}
              style={complet ? undefined : { background: NAVY }}
            >
              {complet ? (
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Check className="h-4 w-4" /> Semaine complète
                </span>
              ) : (
                <>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs uppercase tracking-wide opacity-70">Reste à poser</span>
                    <span className="text-xl font-bold tabular-nums">{hm(totalRestant)}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-300"
                      style={{ width: `${avancement}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] tabular-nums opacity-70">
                    {hm(posees)} sur {hm(dues)} · {avancement} %
                  </p>
                </>
              )}
            </div>

            <div className="max-h-[52vh] space-y-1.5 overflow-y-auto rounded-2xl border bg-card p-2 shadow-sm">
              {reste.map((r) => (
                <LigneReste
                  key={r.uniteId}
                  reste={r}
                  porte={porte}
                  canWrite={canWrite}
                  onPrendre={setPorte}
                  onLacher={lacher}
                />
              ))}
              {!reste.length && (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Aucune unité à la maquette de ce niveau.
                </p>
              )}
            </div>

            {conflitsPar.size > 0 && (
              <div className="space-y-1 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                <span className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {conflitsPar.size} cours en conflit
                </span>
                {[...conflitsPar.values()].slice(0, 3).map((cs, i) => (
                  <p key={i} className="truncate opacity-90">{cs[0].label}</p>
                ))}
                <p className="pt-0.5 opacity-70">Ils restent enregistrés — à vous de trancher.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {vacatairesSansDispo.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {vacatairesSansDispo.map((n) => n).join(', ')} — vacataire
            {vacatairesSansDispo.length > 1 ? 's' : ''} dont les disponibilités ne sont pas
            saisies. Aucun vacataire n'est disponible à plein temps : tant qu'on ne sait pas
            quand il l'est, toute case est refusée.
          </span>
        </div>
      )}

      {sansProf > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {sansProf} cours sans enseignant — les unités de cette classe ne sont pas toutes
            affectées.
          </span>
          <a href="/settings/affectation-prof"
            className="whitespace-nowrap rounded-full border border-amber-400 bg-white px-3 py-1 text-xs font-medium">
            Affecter les professeurs
          </a>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Cliquez une séance pour l'ouvrir. Pendant le glissement, les cases vertes acceptent le
        bloc et les rouges le refusent.
      </p>

      {ouvert && (
        <SeanceDialog
          cours={cours.find((c) => c.id === ouvert.id) ?? ouvert}
          conflits={conflitsPar.get(ouvert.id) ?? []}
          canevas={canevas}
          jours={jours}
          salles={salles}
          reste={reste}
          academicYearId={yearId}
          canWrite={canWrite}
          onClose={() => setOuvert(null)}
          onSave={(patch) => maj.mutate(
            { id: ouvert.id, ...patch },
            {
              onSuccess: (r) => {
                if (r.conflits?.length) toast.error(r.conflits[0].label);
                else toast.success('Séance enregistrée');
                setOuvert(null);
              },
              onError: (e) => toast.error(e.message || 'Échec'),
            }
          )}
          onDelete={() => retirer.mutate(ouvert.id, {
            onSuccess: () => { toast.success('Séance retirée'); setOuvert(null); },
            onError: (e) => toast.error(e.message || 'Échec'),
          })}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------ une colonne */

function Colonne({
  jour, idx, grille, cours, conflitsPar, validite, porte, cible, canWrite,
  onSurvol, onDepot, onPrendre, onLacher, onOuvrir,
}) {
  const n = grille.length;
  const debutGrille = grille[0]?.minutes ?? 0;
  const pas = (grille[1]?.minutes ?? debutGrille + 30) - debutGrille;
  const finGrille = (grille.at(-1)?.minutes ?? debutGrille) + pas;
  const etendue = Math.max(1, finGrille - debutGrille);
  const pct = (m) => ((m - debutGrille) / etendue) * 100;

  return (
    <div className={cn('relative border-l', idx % 2 === 1 && 'bg-muted/15')}>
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
              'absolute inset-x-0 transition-colors',
              // L'heure ronde tranche ; la demi-heure reste un repère discret.
              cr.minutes % 60 === 0
                ? 'border-b border-border/70'
                : 'border-b border-dashed border-border/30',
              porte && (ok ? 'bg-emerald-500/[0.07]' : 'bg-destructive/[0.07]'),
              vise && (ok ? 'bg-emerald-500/30' : 'bg-destructive/25')
            )}
            style={{ top: `${(i / n) * 100}%`, height: `${100 / n}%` }}
          />
        );
      })}

      {cours.map((c) => (
        <Bloc
          key={c.id}
          cours={c}
          top={pct(minutes(c.startTime))}
          hauteur={pct(minutes(c.endTime)) - pct(minutes(c.startTime))}
          enConflit={conflitsPar.has(c.id)}
          conflits={conflitsPar.get(c.id)}
          porteCelui={porte?.coursId === c.id}
          canWrite={canWrite}
          onPrendre={() => onPrendre(c)}
          onLacher={onLacher}
          onOuvrir={() => onOuvrir(c)}
        />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- un bloc */

/**
 * Un cours posé.
 *
 * PEINT EN APLAT PLEIN, dans la couleur de son unité : une matière se
 * reconnaît de loin, sans lire. Le texte prend sa couleur de la luminance du
 * fond — un rouge sombre veut du blanc, un jaune veut du noir.
 *
 * CE QU'IL AFFICHE DÉPEND DE SA HAUTEUR, et rien n'est jamais coupé en deux.
 * La version précédente écrivait toujours trois lignes : sur un bloc d'une
 * heure, la troisième dépassait et se coupait au milieu des caractères. Trois
 * lignes tronquées valent moins qu'une seule entière.
 *
 * ET « SANS ENSEIGNANT » A DISPARU. Il s'affichait sur chaque bloc d'une classe
 * non affectée — vingt-sept fois la même phrase, qui noyait les noms de
 * matière qu'on venait lire. Un manque se signale une fois, en bas de l'écran,
 * pas sur chaque case.
 */
function Bloc({
  cours, top, hauteur, enConflit, conflits: cs, porteCelui, canWrite,
  onPrendre, onLacher, onOuvrir,
}) {
  const couleur = cours.unite?.colorBg || '#64748b';
  const fg = encre(couleur, cours.unite?.colorText);
  // Les seuils sont en pourcentage de la journée, mais pensés en lignes : sous
  // ~45 px un bloc ne tient qu'un titre, sous ~65 px il tient une ligne de plus.
  const place = hauteur >= 13 ? 3 : hauteur >= 8 ? 2 : 1;
  const detail = [cours.employee?.lastName, cours.room?.name].filter(Boolean).join(' · ');

  // Le glisser-déposer et le clic partagent le même bloc. Sans ce drapeau, tout
  // déplacement ouvrirait la fiche en lâchant.
  const aGlisse = useRef(false);

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={canWrite}
      onDragStart={() => { aGlisse.current = true; onPrendre(); }}
      onDragEnd={onLacher}
      onClick={() => { if (aGlisse.current) { aGlisse.current = false; return; } onOuvrir(); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOuvrir(); } }}
      className={cn(
        'absolute inset-x-1 flex flex-col justify-center overflow-hidden rounded-lg py-1 pl-2.5 pr-1.5 text-left leading-snug ring-1 transition-shadow',
        canWrite ? 'cursor-grab hover:shadow-md active:cursor-grabbing' : 'cursor-pointer',
        enConflit ? 'ring-2 ring-destructive ring-offset-1' : 'ring-white/25',
        porteCelui && 'opacity-30'
      )}
      style={{
        top: `calc(${top}% + 2px)`,
        height: `calc(${hauteur}% - 4px)`,
        background: couleur,
        color: fg,
      }}
      title={enConflit
        ? cs.map((x) => x.label).join('\n')
        : `${cours.unite?.labelFr} · ${cours.startTime}–${cours.endTime}${detail ? ` · ${detail}` : ''}`}
    >
      <p className={cn('font-semibold', place >= 2 ? 'text-[13px]' : 'truncate text-xs')}>
        {cours.unite?.labelFr}
      </p>
      {place >= 2 && (
        <p className="truncate text-[11px] tabular-nums opacity-80">
          {cours.startTime}–{cours.endTime}
        </p>
      )}
      {place >= 3 && detail && (
        <p className="truncate text-[11px] opacity-80">{detail}</p>
      )}
    </div>
  );
}

/* --------------------------------------------------- une ligne de palette */

/**
 * Une unité et ses blocs restants, chacun saisissable.
 *
 * Le filet de couleur à gauche remplace la pastille : il aligne visuellement la
 * palette sur les blocs de la grille, donc on reconnaît une matière au même
 * signe des deux côtés.
 */
function LigneReste({ reste, porte, canWrite, onPrendre, onLacher }) {
  const restantes = Math.max(0, reste.minutesRestantes);
  const durees = [...new Set(reste.seances?.length ? reste.seances : [60])];
  const couleur = reste.unite?.colorBg || '#64748b';
  const fini = restantes === 0;

  return (
    <div
      className={cn(
        'rounded-xl py-2 pl-3 pr-2 transition-opacity',
        fini ? 'opacity-40' : 'hover:bg-muted/40'
      )}
      style={{
        borderLeft: `4px solid ${couleur}`,
        background: fini ? undefined : teinte(couleur, 0.08),
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-medium">{reste.unite?.labelFr}</span>
        <span className={cn(
          'shrink-0 text-[11px] font-semibold tabular-nums',
          fini ? 'text-emerald-700' : 'text-muted-foreground'
        )}>
          {fini ? '✓' : hm(restantes)}
        </span>
      </div>

      {canWrite && !fini && (
        <div className="mt-1 flex flex-wrap gap-1">
          {durees.map((min) => {
            const tenu = porte && !porte.coursId
              && porte.uniteId === reste.uniteId && porte.minutes === min;
            return (
              <div
                key={min}
                draggable
                onDragStart={() => onPrendre({
                  uniteId: reste.uniteId,
                  minutes: min,
                  employeeId: reste.employee?.id ?? null,
                  colorBg: couleur,
                })}
                onDragEnd={onLacher}
                className={cn(
                  'cursor-grab select-none rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm transition-transform active:cursor-grabbing',
                  tenu ? 'scale-95 opacity-40' : 'hover:-translate-y-0.5 hover:shadow'
                )}
                style={{ background: couleur }}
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

/* ------------------------------------------------------------ le canevas */

/**
 * Le cadre de la grille, réglable SANS la quitter.
 *
 * « De 8 h à 17 h, lundi–vendredi » est ce qu'on veut changer EN REGARDANT la
 * grille : on s'aperçoit qu'il manque une heure le soir en constatant qu'un
 * bloc ne rentre pas. Derrière un bouton, il fallait ouvrir, régler, fermer,
 * regarder — quatre gestes pour un réglage qu'on ajuste trois fois de suite.
 *
 * Chaque champ enregistre en le quittant, sans bouton : un « Enregistrer » sur
 * une barre de réglage se fait oublier, et l'école croit avoir changé la
 * journée alors que rien n'est parti.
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
    return envoyer({ teachingDays: next });
  };

  const champ = 'h-7 rounded-lg border border-border/60 bg-card px-2 text-[11px] tabular-nums shadow-sm';

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-muted/25 px-3 py-2">
      <div
        className="flex items-center gap-0.5 rounded-lg bg-card p-0.5 shadow-sm ring-1 ring-border/60"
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
                'rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
                on ? 'text-white' : 'text-muted-foreground/70 hover:bg-muted',
                !canWrite && 'cursor-default'
              )}
              style={on ? { background: NAVY } : undefined}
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
          className={champ}
        />
        <span className="text-muted-foreground">→</span>
        <input
          type="time"
          disabled={!canWrite}
          value={v.dayEndTime ?? '18:00'}
          onChange={(e) => setLocal({ ...v, dayEndTime: e.target.value })}
          onBlur={(e) => e.target.value !== canevas.dayEndTime && envoyer({ dayEndTime: e.target.value })}
          className={champ}
        />
      </div>

      <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        pas
        <select
          disabled={!canWrite}
          value={String(v.slotMinutes ?? 30)}
          onChange={(e) => envoyer({ slotMinutes: Number(e.target.value) })}
          className={champ}
        >
          {[15, 20, 30, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
        </select>
      </label>

      {save.isPending && (
        <span className="text-[11px] text-muted-foreground">enregistrement…</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------- la fiche séance */

/**
 * Une séance, ouverte au clic.
 *
 * Elle remplace les commandes qui apparaissaient AU SURVOL du bloc — une liste
 * de salles et une corbeille tassées dans 34 pixels. Sur un bloc court, elles
 * couvraient le nom de la matière ; sur un bloc en conflit, elles cachaient
 * précisément ce qu'on venait vérifier.
 *
 * Elle porte tout ce qu'on veut changer d'une séance : le jour, l'heure, la
 * durée, l'enseignant, la salle, une note. Et les conflits en toutes lettres —
 * c'est le seul endroit où il y a la place de les écrire, plutôt que de les
 * réduire à un liseré rouge.
 *
 * LA DURÉE SE CHOISIT PARMI CELLES DE LA MAQUETTE quand elle en prévoit : une
 * séance d'arabe dure ce que la maquette a dit, et laisser saisir n'importe
 * quel nombre rouvrirait l'écart entre les deux.
 */
function SeanceDialog({
  cours, conflits: cs, canevas, jours, salles, reste, academicYearId, canWrite,
  onClose, onSave, onDelete,
}) {
  const { data: candidatsData } = useCandidats(
    academicYearId ? { academicYearId, uniteId: cours.uniteId } : undefined
  );
  const candidats = candidatsData?.candidates ?? [];

  const dureeActuelle = minutes(cours.endTime) - minutes(cours.startTime);
  const [form, setForm] = useState({
    weekday: cours.weekday,
    startTime: cours.startTime,
    duree: dureeActuelle,
    employeeId: cours.employeeId ?? '',
    roomId: cours.roomId ?? '',
    note: cours.note ?? '',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const ligne = reste.find((r) => r.uniteId === cours.uniteId);
  const durees = [...new Set([...(ligne?.seances ?? []), dureeActuelle])].sort((a, b) => a - b);

  // Marqués, pas filtrés : une école confie régulièrement une unité à quelqu'un
  // dont ce n'est pas le métier. Même règle que l'écran d'affectation, même
  // fonction.
  const specialistes = new Set(
    proposables(candidats, cours.uniteId, { dejaAffecte: cours.employeeId }).map((c) => c.id)
  );

  const modifie =
    Number(form.weekday) !== cours.weekday
    || form.startTime !== cours.startTime
    || Number(form.duree) !== dureeActuelle
    || (form.employeeId || null) !== (cours.employeeId ?? null)
    || (form.roomId || null) !== (cours.roomId ?? null)
    || (form.note || '') !== (cours.note ?? '');

  const submit = () => onSave({
    weekday: Number(form.weekday),
    startTime: form.startTime,
    endTime: hhmm(minutes(form.startTime) + Number(form.duree)),
    employeeId: form.employeeId || null,
    roomId: form.roomId || null,
    note: form.note.trim() || null,
  });

  const couleur = cours.unite?.colorBg || '#64748b';

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <div className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 h-10 w-1.5 shrink-0 rounded-full" style={{ background: couleur }} />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold tracking-tight">{cours.unite?.labelFr}</h2>
          <p className="text-sm text-muted-foreground">
            {cours.class?.displayName} · {hm(dureeActuelle)}
          </p>
        </div>
      </div>

      {!!cs.length && (
        <div className="mb-4 space-y-1 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
          <span className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" />
            {cs.length === 1 ? 'Un conflit' : `${cs.length} conflits`}
          </span>
          {cs.map((c, i) => <p key={i}>{c.label}</p>)}
        </div>
      )}

      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Jour</Label>
            <Select value={form.weekday} disabled={!canWrite} onChange={set('weekday')}>
              {jours.map((j) => <option key={j.iso} value={j.iso}>{j.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Début</Label>
            <Input
              type="time"
              value={form.startTime}
              min={canevas.dayStartTime}
              max={canevas.dayEndTime}
              disabled={!canWrite}
              onChange={set('startTime')}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Durée</Label>
            <Select value={form.duree} disabled={!canWrite} onChange={set('duree')}>
              {durees.map((m) => <option key={m} value={m}>{hm(m)}</option>)}
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Enseignant</Label>
          <Select value={form.employeeId} disabled={!canWrite} onChange={set('employeeId')}>
            <option value="">— Aucun —</option>
            {candidats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.lastName} {c.firstName}
                {specialistes.has(c.id) ? ' ★' : ''}
              </option>
            ))}
          </Select>
          <p className="text-[11px] text-muted-foreground">
            L'étoile marque ceux qui déclarent cette matière. Ce n'est pas un filtre : une école
            confie parfois une unité à quelqu'un dont ce n'est pas le métier.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Salle</Label>
            <Select value={form.roomId} disabled={!canWrite} onChange={set('roomId')}>
              <option value="">— Aucune —</option>
              {salles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Note</Label>
            <Input
              value={form.note}
              disabled={!canWrite}
              placeholder="Dédoublement, salle info…"
              onChange={set('note')}
            />
          </div>
        </div>

        <p className="flex items-center gap-1.5 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          {form.startTime} → {hhmm(minutes(form.startTime) + Number(form.duree))}
        </p>
      </div>

      <DialogFooter>
        {canWrite && (
          <Button
            variant="ghost"
            className="mr-auto text-destructive"
            onClick={() => {
              if (window.confirm(`Retirer ${cours.unite?.labelFr} de cette semaine ?`)) onDelete();
            }}
          >
            <Trash2 className="h-4 w-4" /> Retirer
          </Button>
        )}
        <Button variant="outline" onClick={onClose}>
          <X className="h-4 w-4" /> Fermer
        </Button>
        {canWrite && (
          <Button onClick={submit} disabled={!modifie}>
            <Save className="h-4 w-4" /> Enregistrer
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}
