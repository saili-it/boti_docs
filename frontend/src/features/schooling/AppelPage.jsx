import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck, Check, Clock, AlertTriangle, ChevronLeft, ChevronRight,
  Users, Info, Search, ArrowLeft, CalendarDays, Sparkles, UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { etatFeuille } from '@boti/core/appel';
import PerimetreNote from '@/components/PerimetreNote';
import { useSeancesDuJour, useFeuille, useEnregistrerAppel } from './appel.api';

/**
 * L'appel, séance par séance.
 *
 * ------------------------------------------------------------------------
 * DEUX ÉCRANS EN UN, ET JAMAIS LES DEUX À LA FOIS.
 * ------------------------------------------------------------------------
 *
 * LA JOURNÉE : une frise horaire. Un professeur ouvre cet écran six fois par
 * jour et doit répondre à « qu'est-ce qu'il me reste » sans lire — d'où l'heure
 * en gros à gauche, l'état en couleur pleine à droite, et une barre de
 * progression qui dit l'essentiel avant tout le reste.
 *
 * LA FEUILLE : elle REMPLACE la journée au lieu de s'ajouter dessous. Faire
 * l'appel est une tâche à part entière ; garder la liste des autres séances
 * sous les yeux allonge la page, disperse, et fait perdre la ligne qu'on
 * cherchait. On revient d'un clic.
 *
 * ON NE TOUCHE QUE LES EXCEPTIONS. Trois états par élève, « Présent » étant le
 * défaut DÉJÀ sélectionné : « tous présents » s'enregistre sans toucher un seul
 * nom. Demander trente clics pour dire que tout va bien est la façon la plus
 * sûre de faire abandonner la saisie en deux semaines — et c'est le vrai risque
 * de ce module, pas la technique.
 */

const JOURS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const frDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const jourDe = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  const w = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  return JOURS[w] ?? '';
};
const decale = (iso, jours) =>
  new Date(new Date(`${iso}T00:00:00Z`).getTime() + jours * 86400000).toISOString().slice(0, 10);

const initiales = (e) =>
  `${(e?.lastName ?? '?')[0] ?? ''}${(e?.firstName ?? '')[0] ?? ''}`.toUpperCase();

/** Le texte lisible sur un fond donné — un violet sombre veut du blanc. */
const encre = (bg) => {
  const h = String(bg ?? '').replace('#', '');
  if (h.length !== 6) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#ffffff';
};

export default function AppelPage() {
  const canWrite = useAuthStore((s) => s.can('attendance:write'));
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const [date, setDate] = useState(aujourdhui());
  const [ouverte, setOuverte] = useState(null);

  const { data, isLoading } = useSeancesDuJour(
    yearId ? { date, academicYearId: yearId } : undefined
  );
  const seances = data?.seances ?? [];
  // Sans année scolaire, la requête ne part MÊME PAS. Confondre ce cas avec
  // « aucune séance » envoie chercher un trou dans un emploi du temps complet.
  const sansAnnee = !yearId && !(years ?? []).length;

  // Changer de jour referme la feuille : garder ouverte celle de la veille
  // ferait saisir l'appel d'hier en croyant faire celui d'aujourd'hui.
  useEffect(() => { setOuverte(null); }, [date, yearId]);

  // Trois états, et ils ne se confondent pas : aucune séance ouverte (l'école
  // est fermée, rien n'est dû), toutes faites, ou il en reste.
  const ouvertes = seances.filter((s) => !s.refus?.length);
  const faites = ouvertes.filter((s) => s.faite).length;
  const restantes = ouvertes.length - faites;
  const toutBloque = seances.length > 0 && ouvertes.length === 0;
  const raisonBlocage = toutBloque ? seances[0]?.refus?.[0]?.label : null;
  const rentree = data?.bornes?.debut ?? null;

  const seanceOuverte = seances.find((s) => s.cours.id === ouverte) ?? null;

  if (seanceOuverte) {
    return (
      <Feuille
        seance={seanceOuverte}
        date={date}
        canWrite={canWrite}
        onRetour={() => setOuverte(null)}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* ================================================= l'en-tête du jour */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <ClipboardCheck className="h-4 w-4" /> Appel
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {jourDe(date)} {frDate(date)}
              </h1>
              <Resume
                bloque={toutBloque}
                total={ouvertes.length}
                restantes={restantes}
                vide={seances.length === 0}
              />
            </div>

            {/* La navigation par jour : trois gestes, gros et côte à côte. */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl bg-white/15 p-1">
                <button
                  type="button"
                  title="Jour précédent"
                  onClick={() => setDate(decale(date, -1))}
                  className="rounded-xl p-2 transition hover:bg-white/25"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value || aujourdhui())}
                  className="rounded-xl bg-transparent px-2 py-1.5 text-sm font-semibold outline-none [color-scheme:dark]"
                />
                <button
                  type="button"
                  title="Jour suivant"
                  onClick={() => setDate(decale(date, 1))}
                  className="rounded-xl p-2 transition hover:bg-white/25"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDate(aujourdhui())}
                className="rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
              >
                Aujourd'hui
              </button>
              <select
                value={yearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none [&>option]:text-foreground"
              >
                {(years ?? []).map((y) => (
                  <option key={y.id} value={y.id}>{y.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* La barre de progression : l'information la plus utile de l'écran,
              lisible sans lire un mot. */}
          {ouvertes.length > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.round((faites / ouvertes.length) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {faites}/{ouvertes.length}
              </span>
            </div>
          )}
        </div>
      </Card>

      <PerimetreNote quoi="les séances que vous assurez" />

      {/* Des lignes grisées sans un mot laissent croire à une panne. On dit
          POURQUOI, et on propose la date qui marche. */}
      {toutBloque && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
            <span className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>
                <strong>{raisonBlocage}.</strong> Les {seances.length} séances de ce jour existent
                bien à l'emploi du temps, mais aucun appel n'y est dû.
              </span>
            </span>
            {rentree && rentree > date && (
              <Button variant="outline" size="sm" onClick={() => setDate(rentree)}>
                <CalendarDays className="h-4 w-4" /> Aller au {frDate(rentree)}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* ==================================================== la frise du jour */}
      {sansAnnee ? (
        <EtatVide
          ton="amber"
          icone={AlertTriangle}
          titre="Aucune année scolaire lisible"
          texte="L'appel se rattache à une année scolaire, et ce compte n'en voit aucune — il lui
                 manque le droit « Années scolaires : consulter ». Sans lui, cet écran ne peut rien
                 afficher, même si l'emploi du temps est rempli."
        />
      ) : isLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[86px] animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !seances.length ? (
        <EtatVide
          icone={ClipboardCheck}
          titre="Aucune séance ce jour-là"
          texte="L'appel se fait séance par séance, et les séances viennent de l'emploi du temps.
                 Une classe dont la grille n'est pas remplie n'a donc aucune feuille à faire."
        />
      ) : (
        <div className="space-y-2.5">
          {seances.map((s) => (
            <LigneSeance key={s.cours.id} seance={s} onOuvrir={() => setOuverte(s.cours.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ================================================== le résumé de la journée */

function Resume({ bloque, total, restantes, vide }) {
  if (vide) return null;
  if (bloque) return <p className="mt-1.5 text-sm opacity-85">Aucun appel n'est dû ce jour-là</p>;
  if (restantes === 0) {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold">
        <Sparkles className="h-4 w-4" /> Journée terminée — {total} appel{total > 1 ? 's' : ''} fait{total > 1 ? 's' : ''}
      </p>
    );
  }
  return (
    <p className="mt-1.5 text-sm opacity-90">
      <strong className="text-base">{restantes}</strong> appel{restantes > 1 ? 's' : ''} à faire
      sur {total}
    </p>
  );
}

/* ====================================================== une ligne de séance */

function LigneSeance({ seance, onOuvrir }) {
  const { cours, faite, etat, refus } = seance;
  const bloque = Boolean(refus?.length);
  const bg = cours.unite?.colorBg || '#64748b';

  return (
    <button
      type="button"
      onClick={bloque ? undefined : onOuvrir}
      disabled={bloque}
      className={cn(
        'group flex w-full items-stretch overflow-hidden rounded-2xl border bg-card text-left shadow-sm transition',
        bloque
          ? 'cursor-not-allowed opacity-55'
          : 'hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-lg'
      )}
    >
      {/* L'heure, en gros et à gauche : c'est ce qu'on cherche du regard en
          ouvrant l'écran entre deux cours. */}
      <span className="flex w-24 shrink-0 flex-col items-center justify-center border-r bg-muted/40 px-2 py-4">
        <span className="text-lg font-bold leading-none tabular-nums">{cours.startTime}</span>
        <span className="mt-1 text-[11px] tabular-nums text-muted-foreground">{cours.endTime}</span>
      </span>

      <span className="w-1.5 shrink-0" style={{ background: bg }} />

      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <span className="min-w-0">
          <span className="block truncate text-base font-bold leading-tight">
            {cours.class?.displayName}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-2">
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
              style={{ background: bg, color: encre(bg) }}
            >
              {cours.unite?.labelFr}
            </span>
            {!cours.employee && (
              <span className="text-xs font-medium text-amber-700">Aucun enseignant</span>
            )}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-2.5">
          {bloque ? (
            <Badge variant="muted">{refus[0].label}</Badge>
          ) : faite ? (
            <>
              {etat?.signales ? (
                <span className="flex flex-wrap justify-end gap-1.5">
                  {etat.absents > 0 && (
                    <Badge variant="warning">
                      {etat.absents} absent{etat.absents > 1 ? 's' : ''}
                    </Badge>
                  )}
                  {etat.retards > 0 && (
                    <Badge variant="info">
                      {etat.retards} retard{etat.retards > 1 ? 's' : ''}
                    </Badge>
                  )}
                </span>
              ) : (
                <Badge variant="success">Tous présents</Badge>
              )}
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-600 text-white">
                <Check className="h-5 w-5" strokeWidth={3} />
              </span>
            </>
          ) : (
            <span className="rounded-full bg-amber-500 px-4 py-2 text-sm font-bold text-white transition group-hover:bg-amber-600">
              Faire l'appel
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/* ================================================================= un vide */

function EtatVide({ icone: Icone, titre, texte, ton }) {
  const amber = ton === 'amber';
  return (
    <Card className={cn(amber && 'border-amber-300 bg-amber-50')}>
      <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
        <Icone className={cn('h-10 w-10 opacity-40', amber && 'text-amber-700 opacity-70')} />
        <p className={cn('text-base font-semibold', amber && 'text-amber-900')}>{titre}</p>
        <p className={cn('max-w-lg text-sm text-muted-foreground', amber && 'text-amber-900/80')}>
          {texte}
        </p>
      </CardContent>
    </Card>
  );
}

/* ================================================================ la feuille */

/**
 * Les trois états d'un élève, dans l'ordre où on les pense.
 *
 * « Présent » porte le code `null` : ne rien signaler EST l'état normal, et
 * c'est ce qui permet de n'écrire que l'exception en base.
 */
const ETATS = [
  { code: null, label: 'Présent', actif: 'bg-green-600 text-white shadow-sm' },
  { code: 'absent', label: 'Absent', actif: 'bg-red-600 text-white shadow-sm' },
  { code: 'retard', label: 'Retard', actif: 'bg-amber-500 text-white shadow-sm' },
];

function Feuille({ seance, date, canWrite, onRetour }) {
  const coursId = seance.cours.id;
  const { data, isLoading } = useFeuille({ coursId, date });
  const enregistrer = useEnregistrerAppel();

  // Le brouillon local : on coche la classe entière puis on enregistre d'un
  // geste, parce que c'est UNE décision — pas trente.
  const [marques, setMarques] = useState({});
  const [note, setNote] = useState('');
  const [recherche, setRecherche] = useState('');

  useEffect(() => {
    const depuis = {};
    for (const e of data?.feuille?.entries ?? []) {
      depuis[e.studentId] = { kind: e.kind, minutes: e.minutes ?? 10, justified: e.justified };
    }
    setMarques(depuis);
    setNote(data?.feuille?.note ?? '');
  }, [data]);

  // Mémoïsé : une nouvelle liste à chaque rendu ferait recalculer le filtre de
  // recherche à chaque frappe sur toute autre chose.
  const eleves = useMemo(() => data?.eleves ?? [], [data]);
  const bloque = Boolean(data?.refus?.length);
  const bg = seance.cours.unite?.colorBg || '#64748b';

  const marquer = (studentId, kind) =>
    setMarques((m) => {
      if (!kind) {
        const { [studentId]: _retire, ...reste } = m;
        return reste;
      }
      return { ...m, [studentId]: { ...m[studentId], kind, minutes: m[studentId]?.minutes ?? 10 } };
    });

  const etat = etatFeuille({
    expectedCount: data?.feuille?.expectedCount ?? eleves.length,
    entries: Object.values(marques),
  });

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return eleves;
    return eleves.filter((e) => `${e.lastName} ${e.firstName}`.toLowerCase().includes(q));
  }, [eleves, recherche]);

  const soumettre = () =>
    enregistrer.mutate(
      {
        coursId,
        date,
        note: note.trim() || null,
        entries: Object.entries(marques).map(([studentId, m]) => ({
          studentId,
          kind: m.kind,
          minutes: m.kind === 'retard' && m.minutes !== '' ? Number(m.minutes) : null,
        })),
      },
      {
        onSuccess: () => {
          toast.success(
            etat.signales
              ? `Appel enregistré — ${etat.signales} signalement${etat.signales > 1 ? 's' : ''}`
              : 'Appel enregistré — tous présents'
          );
          onRetour?.();
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <div className="space-y-4 pb-24">
      {/* -------------------------------------------------- l'en-tête, coloré */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="p-5" style={{ background: bg, color: encre(bg) }}>
          <button
            type="button"
            onClick={onRetour}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-black/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour à la journée
          </button>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold leading-tight tracking-tight">
                {seance.cours.class?.displayName}
              </h1>
              <p className="mt-1 text-sm opacity-90">
                {seance.cours.unite?.labelFr} · {seance.cours.startTime}–{seance.cours.endTime}
                {' · '}{jourDe(date)} {frDate(date)}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-black/15 px-4 py-2.5">
              <Users className="h-5 w-5" />
              <span className="text-xl font-bold tabular-nums">
                {etat.presents}
                <span className="text-sm font-medium opacity-80">/{etat.attendus}</span>
              </span>
              <span className="text-xs opacity-85">présents</span>
            </div>
          </div>
        </div>
      </Card>

      {bloque && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-start gap-2 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{data.refus.map((r) => r.label).join(' · ')}</span>
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------- la classe */}
      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !eleves.length ? (
        <EtatVide
          icone={Users}
          titre="Aucun élève dans cette classe"
          texte="Personne n'y est affecté — il n'y a donc personne à appeler."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {eleves.length > 10 && (
              <div className="relative min-w-56 flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-11 pl-9"
                  placeholder="Chercher un élève…"
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                />
              </div>
            )}
            {canWrite && etat.signales > 0 && !bloque && (
              <Button variant="outline" onClick={() => setMarques({})}>
                <UserCheck className="h-4 w-4" /> Tout remettre à présent
              </Button>
            )}
          </div>

          <div className="space-y-2">
            {filtres.map((el, i) => {
              const m = marques[el.id];
              return (
                <div
                  key={el.id}
                  className={cn(
                    'flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 shadow-sm transition',
                    m?.kind === 'absent' && 'border-red-300 bg-red-50/70',
                    m?.kind === 'retard' && 'border-amber-300 bg-amber-50/70'
                  )}
                >
                  <span className="w-6 shrink-0 text-center text-xs font-medium tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <span
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                      m?.kind === 'absent' ? 'bg-red-600 text-white'
                        : m?.kind === 'retard' ? 'bg-amber-500 text-white'
                          : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {initiales(el)}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold leading-tight">
                      {el.lastName} {el.firstName}
                    </span>
                    {m?.justified && <Badge variant="success" className="mt-1">Justifiée</Badge>}
                  </span>

                  {m?.kind === 'retard' && (
                    <span className="flex shrink-0 items-center gap-1.5">
                      <Input
                        type="number"
                        min="0"
                        max="600"
                        className="h-10 w-20 text-center"
                        value={m.minutes}
                        disabled={!canWrite || bloque}
                        onChange={(e) => setMarques((s) => ({
                          ...s, [el.id]: { ...s[el.id], minutes: e.target.value },
                        }))}
                      />
                      <span className="text-xs text-muted-foreground">min</span>
                    </span>
                  )}

                  {/* Trois états, un seul geste. « Présent » est déjà choisi :
                      on ne touche que ce qui sort de l'ordinaire. */}
                  <span className="flex shrink-0 gap-0.5 rounded-xl bg-muted p-1">
                    {ETATS.map((e) => {
                      const choisi = (m?.kind ?? null) === e.code;
                      return (
                        <button
                          key={e.label}
                          type="button"
                          disabled={!canWrite || bloque}
                          onClick={() => marquer(el.id, e.code)}
                          className={cn(
                            'rounded-lg px-3.5 py-2 text-sm font-semibold transition',
                            choisi ? e.actif : 'text-muted-foreground hover:bg-background',
                            (!canWrite || bloque) && 'cursor-not-allowed opacity-60'
                          )}
                        >
                          {e.label}
                        </button>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Note de séance</Label>
            <Input
              className="h-11"
              value={note}
              disabled={!canWrite || bloque}
              placeholder="Sortie pédagogique, contrôle surveillé…"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            On ne signale que les <strong>exceptions</strong> : ne rien changer veut dire que tout
            le monde était là. Refaire l'appel plus tard met la feuille à jour, il ne s'en crée pas
            une seconde.
          </p>
        </>
      )}

      {/* ------------------------------------------- la barre d'enregistrement
          Collée en bas : sur une classe de trente, le bouton serait autrement
          hors de l'écran au moment précis où l'on finit de cocher. */}
      {canWrite && !!eleves.length && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-2 text-sm">
              {etat.signales === 0 ? (
                <Badge variant="success" className="px-3 py-1 text-sm">Tous présents</Badge>
              ) : (
                <>
                  {etat.absents > 0 && (
                    <Badge variant="warning" className="px-3 py-1 text-sm">
                      {etat.absents} absent{etat.absents > 1 ? 's' : ''}
                    </Badge>
                  )}
                  {etat.retards > 0 && (
                    <Badge variant="info" className="px-3 py-1 text-sm">
                      {etat.retards} retard{etat.retards > 1 ? 's' : ''}
                    </Badge>
                  )}
                </>
              )}
              <span className="text-muted-foreground tabular-nums">
                {etat.presents}/{etat.attendus} présents
              </span>
            </span>

            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onRetour}>Annuler</Button>
              <Button
                size="lg"
                className="min-w-52"
                onClick={soumettre}
                disabled={bloque || enregistrer.isPending}
              >
                {etat.signales ? <Clock className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                {enregistrer.isPending
                  ? 'Enregistrement…'
                  : etat.signales
                    ? `Enregistrer — ${etat.signales} signalement${etat.signales > 1 ? 's' : ''}`
                    : 'Enregistrer — tous présents'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
