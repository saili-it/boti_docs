import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck, Check, Clock, AlertTriangle, Save, ChevronLeft, ChevronRight,
  CircleCheck, CircleDashed, Users, Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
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
 * DEUX TEMPS, ET LE PREMIER TIENT EN UN COUP D'ŒIL.
 * ------------------------------------------------------------------------
 *
 * D'abord LA JOURNÉE : les séances du jour, chacune marquée faite ou non.
 * C'est l'écran qu'un professeur ouvre six fois par jour, et il doit répondre
 * à « qu'est-ce qu'il me reste » sans lire.
 *
 * Ensuite LA FEUILLE : la liste de la classe, où l'on ne touche QUE les
 * exceptions. Personne n'est coché « présent » — le présent est le défaut, et
 * demander trente clics pour dire « tout va bien » est la façon la plus sûre de
 * faire abandonner la saisie en deux semaines.
 *
 * LE RISQUE DE CE MODULE N'EST PAS TECHNIQUE. Six appels par jour, c'est six
 * fois la discipline d'un appel par demi-journée ; sur la plateforme de
 * référence, dix-neuf professeurs sur quarante n'avaient pas saisi la première
 * séance. Tout ici est dessiné contre ça : deux clics pour une classe sans
 * absent, un bouton qui dit ce qu'il enregistre, et le compte de ce qui reste.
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

/** Le texte lisible sur un fond donné. */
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
  const [ouverte, setOuverte] = useState(null); // le cours dont on fait l'appel

  const { data, isLoading } = useSeancesDuJour(
    yearId ? { date, academicYearId: yearId } : undefined
  );
  // Sans année scolaire, la requête ne part MÊME PAS. Confondre ce cas avec
  // « aucune séance ce jour-là » envoie chercher un trou dans l'emploi du temps
  // alors que le compte n'a simplement pas le droit de lire les années.
  const sansAnnee = !yearId && !(years ?? []).length;
  const seances = data?.seances ?? [];

  // Changer de jour referme la feuille : garder ouverte celle de la veille
  // ferait saisir l'appel d'hier en croyant faire celui d'aujourd'hui.
  useEffect(() => { setOuverte(null); }, [date, yearId]);

  // Trois états, et ils ne se confondent pas :
  //   - aucune séance OUVERTE  → l'école est fermée ce jour-là, rien n'est dû
  //   - des séances ouvertes, toutes faites → tout est saisi
  //   - des séances ouvertes, certaines non faites → il en reste
  //
  // La première version comptait `!faite && !refus` puis annonçait « tout est
  // saisi » à zéro — donc aussi quand TOUT était bloqué et que rien n'avait été
  // saisi. Un écran qui se félicite d'un travail qui n'a pas eu lieu.
  const ouvertes = seances.filter((s) => !s.refus?.length);
  const restantes = ouvertes.filter((s) => !s.faite).length;
  const toutBloque = seances.length > 0 && ouvertes.length === 0;
  const raisonBlocage = toutBloque ? seances[0]?.refus?.[0]?.label : null;
  const rentree = data?.bornes?.debut ?? null;

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------- l'en-tête */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <ClipboardCheck className="h-5 w-5" /> Appel
          </h1>
          <p className="text-sm text-muted-foreground">
            {jourDe(date)} {frDate(date)}
            {seances.length > 0 && (
              <>
                {' · '}
                {toutBloque ? (
                  <span className="font-medium text-muted-foreground">
                    aucun appel n'est dû ce jour-là
                  </span>
                ) : restantes === 0 ? (
                  <span className="font-medium text-emerald-700">tout est saisi</span>
                ) : (
                  <span className="font-medium text-amber-700">
                    {restantes} séance{restantes > 1 ? 's' : ''} à faire
                  </span>
                )}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <Button variant="outline" size="icon" title="Jour précédent"
            onClick={() => setDate(decale(date, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="space-y-1">
            <Label className="text-[11px]">Jour</Label>
            <Input type="date" className="h-9 w-auto" value={date}
              onChange={(e) => setDate(e.target.value || aujourdhui())} />
          </div>
          <Button variant="outline" size="icon" title="Jour suivant"
            onClick={() => setDate(decale(date, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => setDate(aujourdhui())}>Aujourd'hui</Button>
          <div className="space-y-1">
            <Label className="text-[11px]">Année</Label>
            <Select className="h-9 w-auto min-w-28" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
        </div>
      </div>

      <PerimetreNote quoi="séances que vous assurez" />

      {/* Douze cartes grisées sans un mot laissent croire à une panne. On dit
          POURQUOI, et on propose la date qui marche — sans quoi il faut deviner
          quel jour accepte un appel. */}
      {toutBloque && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
            <span className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>{raisonBlocage}.</strong> Les {seances.length} séances de ce jour existent
                bien à l'emploi du temps, mais aucun appel n'y est dû — et aucune ne peut donc être
                saisie.
              </span>
            </span>
            {rentree && rentree > date && (
              <Button variant="outline" size="sm" onClick={() => setDate(rentree)}>
                Aller au {frDate(rentree)}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------- 1. la journée */}
      {sansAnnee ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-col items-center gap-2 py-14 text-center text-sm text-amber-900">
            <AlertTriangle className="h-8 w-8 opacity-70" />
            <p><strong>Aucune année scolaire lisible.</strong></p>
            <p className="max-w-md text-xs">
              L'appel se rattache à une année scolaire, et ce compte n'en voit aucune — il lui
              manque le droit « Années scolaires : consulter ». Demandez-le à l'administrateur ;
              sans lui, cet écran ne peut rien afficher, même si l'emploi du temps est rempli.
            </p>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !seances.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-14 text-center text-sm text-muted-foreground">
            <ClipboardCheck className="h-8 w-8 opacity-40" />
            <p>Aucune séance ce jour-là.</p>
            <p className="max-w-md text-xs">
              L'appel se fait séance par séance, et les séances viennent de l'emploi du temps.
              Une classe dont la grille n'est pas remplie n'a donc aucune feuille à faire.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {seances.map((s) => (
            <CarteSeance
              key={s.cours.id}
              seance={s}
              choisie={ouverte === s.cours.id}
              onOuvrir={() => setOuverte(ouverte === s.cours.id ? null : s.cours.id)}
            />
          ))}
        </div>
      )}

      {/* ---------------------------------------------------- 2. la feuille */}
      {ouverte && (
        <Feuille
          coursId={ouverte}
          date={date}
          canWrite={canWrite}
          onFini={() => setOuverte(null)}
        />
      )}
    </div>
  );
}

/* ========================================================== une séance ==== */

function CarteSeance({ seance, choisie, onOuvrir }) {
  const { cours, faite, etat, refus } = seance;
  const bloque = Boolean(refus?.length);
  const bg = cours.unite?.colorBg || '#64748b';

  return (
    <button
      type="button"
      onClick={bloque ? undefined : onOuvrir}
      disabled={bloque}
      className={cn(
        'rounded-2xl border bg-card p-3 text-left shadow-sm transition',
        choisie && 'ring-2 ring-foreground',
        bloque ? 'cursor-not-allowed opacity-60' : 'hover:shadow-md'
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 h-9 w-1.5 shrink-0 rounded-full" style={{ background: bg }} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{cours.class?.displayName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {cours.unite?.labelFr} · {cours.startTime}–{cours.endTime}
          </p>
        </div>
        {faite ? (
          <CircleCheck className="h-5 w-5 shrink-0 text-emerald-600" />
        ) : (
          <CircleDashed className="h-5 w-5 shrink-0 text-muted-foreground/60" />
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        {bloque ? (
          <span className="flex items-center gap-1 text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" /> {refus[0].label}
          </span>
        ) : faite ? (
          etat?.signales ? (
            <>
              {etat.absents > 0 && (
                <Badge variant="secondary">{etat.absents} absent{etat.absents > 1 ? 's' : ''}</Badge>
              )}
              {etat.retards > 0 && (
                <Badge variant="muted">{etat.retards} retard{etat.retards > 1 ? 's' : ''}</Badge>
              )}
              <span className="text-muted-foreground tabular-nums">
                {etat.presents}/{etat.attendus} présents
              </span>
            </>
          ) : (
            <span className="text-emerald-700">Tous présents</span>
          )
        ) : (
          <span className="font-medium text-amber-700">Appel à faire</span>
        )}
      </div>
    </button>
  );
}

/* ========================================================== la feuille ==== */

/**
 * La liste de la classe.
 *
 * ON NE TOUCHE QUE LES EXCEPTIONS. Trois états par élève — rien, absent,
 * retard — et le premier est le défaut. « Tous présents » s'enregistre sans
 * toucher un seul nom.
 */
function Feuille({ coursId, date, canWrite, onFini }) {
  const { data, isLoading } = useFeuille({ coursId, date });
  const enregistrer = useEnregistrerAppel();

  // Le brouillon local : on coche la classe entière puis on enregistre d'un
  // geste, parce que c'est UNE décision — pas trente.
  const [marques, setMarques] = useState({});
  const [note, setNote] = useState('');

  useEffect(() => {
    const depuis = {};
    for (const e of data?.feuille?.entries ?? []) {
      depuis[e.studentId] = { kind: e.kind, minutes: e.minutes ?? '', justified: e.justified };
    }
    setMarques(depuis);
    setNote(data?.feuille?.note ?? '');
  }, [data]);

  const eleves = data?.eleves ?? [];
  const bloque = Boolean(data?.refus?.length);

  const basculer = (studentId, kind) =>
    setMarques((m) => {
      const actuel = m[studentId];
      if (actuel?.kind === kind) {
        const { [studentId]: _retire, ...reste } = m;
        return reste;
      }
      return { ...m, [studentId]: { kind, minutes: kind === 'retard' ? 10 : '' } };
    });

  const etat = etatFeuille({
    expectedCount: data?.feuille?.expectedCount ?? eleves.length,
    entries: Object.values(marques),
  });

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
          onFini?.();
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement de la classe…</p>;
  if (!data) return null;

  const bg = data.cours?.unite?.colorBg || '#64748b';

  return (
    <Card className="overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        style={{ background: bg, color: encre(bg) }}
      >
        <div className="min-w-0">
          <p className="truncate font-bold">{data.cours?.class?.displayName}</p>
          <p className="truncate text-xs opacity-90">
            {data.cours?.unite?.labelFr} · {data.cours?.startTime}–{data.cours?.endTime}
            {data.feuille?.takenByLabel && ` · saisi par ${data.feuille.takenByLabel}`}
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
          <Users className="h-4 w-4" /> {etat.presents}/{etat.attendus}
        </span>
      </div>

      <CardContent className="space-y-3 p-4">
        {bloque && (
          <p className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {data.refus.map((r) => r.label).join(' · ')}
          </p>
        )}

        {!eleves.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Aucun élève affecté à cette classe — il n'y a personne à appeler.
          </p>
        ) : (
          <div className="divide-y rounded-xl border">
            {eleves.map((el, i) => {
              const m = marques[el.id];
              return (
                <div
                  key={el.id}
                  className={cn(
                    'flex flex-wrap items-center gap-2 px-3 py-2',
                    m?.kind === 'absent' && 'bg-destructive/5',
                    m?.kind === 'retard' && 'bg-amber-50'
                  )}
                >
                  <span className="w-6 shrink-0 text-xs tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <strong>{el.lastName}</strong> {el.firstName}
                    {m?.justified && (
                      <Badge variant="muted" className="ml-2">justifiée</Badge>
                    )}
                  </span>

                  {m?.kind === 'retard' && (
                    <Input
                      type="number"
                      min="0"
                      max="600"
                      className="h-8 w-20"
                      value={m.minutes}
                      disabled={!canWrite || bloque}
                      onChange={(e) => setMarques((s) => ({
                        ...s, [el.id]: { ...s[el.id], minutes: e.target.value },
                      }))}
                      title="Minutes de retard"
                    />
                  )}

                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant={m?.kind === 'absent' ? 'destructive' : 'outline'}
                      disabled={!canWrite || bloque}
                      onClick={() => basculer(el.id, 'absent')}
                    >
                      Absent
                    </Button>
                    <Button
                      size="sm"
                      variant={m?.kind === 'retard' ? 'default' : 'outline'}
                      disabled={!canWrite || bloque}
                      onClick={() => basculer(el.id, 'retard')}
                    >
                      <Clock className="h-3.5 w-3.5" /> Retard
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs">Note de séance</Label>
          <Input
            value={note}
            disabled={!canWrite || bloque}
            placeholder="Sortie pédagogique, contrôle surveillé…"
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          On ne signale que les <strong>exceptions</strong> : ne rien cocher veut dire que tout le
          monde était là. Refaire l'appel plus tard met la feuille à jour, il ne s'en crée pas une
          seconde.
        </p>

        {canWrite && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" onClick={onFini}>Fermer</Button>
            <Button onClick={soumettre} disabled={bloque || enregistrer.isPending}>
              {etat.signales ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              {enregistrer.isPending
                ? 'Enregistrement…'
                : etat.signales
                  ? `Enregistrer — ${etat.signales} signalement${etat.signales > 1 ? 's' : ''}`
                  : 'Enregistrer — tous présents'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
