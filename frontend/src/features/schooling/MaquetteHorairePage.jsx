import { useEffect, useMemo, useState } from 'react';
import {
  Clock, Save, Copy, FileSpreadsheet, Info, AlertTriangle, X, Check, Plus, Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource, levelsResource } from '@/lib/resources';
import {
  useMaquette, useMaquetteApercu, useSaveMaquette, useCopyMaquette,
} from './maquette.api';

/**
 * La maquette horaire — combien d'heures chaque niveau doit à chaque unité,
 * par semaine.
 *
 * On REMPLIT une grille, on ne l'assemble pas : toutes les unités sont
 * affichées, y compris à zéro, et le responsable pédagogique recopie une
 * colonne de chiffres depuis son document officiel. Obliger à « ajouter une
 * unité » avant d'en saisir le volume aurait ajouté un geste par ligne pour
 * rien.
 *
 * UN SEUL bouton d'enregistrement, contrairement aux autres écrans du
 * référentiel : une maquette est UNE décision — « voilà la répartition de
 * l'année » — et une grille à moitié enregistrée se lit comme une grille
 * voulue. Ce bouton est COLLÉ EN BAS : la grille fait vingt lignes, et un
 * bouton resté en haut serait hors de l'écran au moment précis où l'on finit
 * de saisir. Tant qu'il reste des modifications, il le dit.
 *
 * Les SÉANCES découpent ces heures en blocs placeables. « Arabe : 8 h » ne
 * suffit pas à un générateur d'emploi du temps — il ne sait pas s'il doit poser
 * huit blocs d'une heure ou quatre de deux heures. Des durées libres, parce
 * qu'une école dit « 2 séances de 2 h + 4 séances de 1 h », ce qu'un nombre et
 * une durée uniforme n'auraient pas su exprimer.
 *
 * L'écart entre les heures dues et les séances posées est SIGNALÉ, jamais
 * bloquant : une école saisit sa grille en plusieurs fois, et refuser
 * l'enregistrement l'empêcherait de sauvegarder un travail à moitié fait.
 *
 * L'aperçu de droite est ce qu'on vient vraiment chercher en septembre : le
 * niveau dont la grille est restée vide. Consulté niveau par niveau, ce trou
 * resterait invisible.
 */

/** 90 → « 1 h 30 ». Les minutes se stockent, les heures se lisent. */
const hm = (minutes) => {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
};

export default function MaquetteHorairePage() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: years } = academicYearsResource.useList();
  const { data: levels } = levelsResource.useList();

  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const [levelId, setLevelId] = useState('');

  const yearId = academicYearId || currentYear?.id || '';
  const niveaux = useMemo(() => (levels ?? []).filter((l) => l.isActive !== false), [levels]);
  const level = niveaux.find((l) => l.id === levelId) ?? niveaux[0];

  const { data, isLoading } = useMaquette(
    level && yearId ? { levelId: level.id, academicYearId: yearId } : undefined
  );
  const { data: apercu } = useMaquetteApercu(yearId ? { academicYearId: yearId } : undefined);
  const save = useSaveMaquette();
  const [copying, setCopying] = useState(false);

  // Le brouillon : on modifie toute la grille puis on enregistre d'un geste.
  const [draft, setDraft] = useState({});
  useEffect(() => {
    setDraft(Object.fromEntries((data?.lignes ?? []).map((l) => [
      l.unite.id,
      { heures: String(l.heures), seances: l.seances.map((x) => ({ ...x })) },
    ])));
  }, [data]);

  const setHeures = (uniteId, v) =>
    setDraft((d) => ({ ...d, [uniteId]: { ...d[uniteId], heures: v } }));
  const setSeances = (uniteId, next) =>
    setDraft((d) => ({ ...d, [uniteId]: { ...d[uniteId], seances: next } }));

  const lignes = data?.lignes ?? [];
  const total = useMemo(
    () => Math.round(
      Object.values(draft).reduce((s, v) => s + (Number(v?.heures) || 0), 0) * 100
    ) / 100,
    [draft]
  );
  const enseignees = Object.values(draft).filter((v) => Number(v?.heures) > 0).length;

  /** L'écart d'une ligne, en minutes : positif = il manque des séances. */
  const ecartDe = (uniteId) => {
    const d = draft[uniteId];
    if (!d) return 0;
    const posees = (d.seances ?? []).reduce((s, x) => s + (Number(x.minutes) || 0), 0);
    return Math.round((Number(d.heures) || 0) * 60) - posees;
  };
  const incoherentes = lignes.filter(
    (l) => Number(draft[l.unite.id]?.heures) > 0 && ecartDe(l.unite.id) !== 0
  ).length;

  const dirty = lignes.some((l) => {
    const d = draft[l.unite.id];
    if (!d) return false;
    if ((Number(d.heures) || 0) !== l.heures) return true;
    const a = (d.seances ?? []).map((x) => x.minutes).join(',');
    const b = l.seances.map((x) => x.minutes).join(',');
    return a !== b;
  });

  const submit = () =>
    save.mutate(
      {
        academicYearId: yearId,
        levelId: level.id,
        lignes: lignes.map((l) => ({
          uniteId: l.unite.id,
          heures: Number(draft[l.unite.id]?.heures) || 0,
          note: l.note ?? null,
          seances: (draft[l.unite.id]?.seances ?? [])
            .filter((x) => Number(x.minutes) > 0)
            .map((x) => ({ minutes: Number(x.minutes), label: x.label ?? null })),
        })),
      },
      {
        onSuccess: () => toast.success('Maquette enregistrée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  const exporter = () =>
    downloadCsv(
      `maquette-${level?.labelFr ?? ''}.csv`,
      ['Unité', 'Heures / semaine', 'Séances'],
      lignes.map((l) => [
        l.unite.labelFr,
        draft[l.unite.id]?.heures ?? 0,
        (draft[l.unite.id]?.seances ?? []).map((x) => hm(x.minutes)).join(' + ') || '—',
      ])
    );

  const vides = (apercu?.levels ?? []).filter((l) => l.vide).length;

  return (
    <div className={cn('space-y-5', canWrite && !!lignes.length && 'pb-24')}>
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <Clock className="h-4 w-4" /> Maquette horaire
              </p>
              <h1 className="mt-1 truncate text-2xl font-bold leading-tight tracking-tight">
                {level?.labelFr ?? 'Aucun niveau'}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {!lignes.length ? (
                  'Les heures dues chaque semaine, unité par unité'
                ) : enseignees === 0 ? (
                  'Aucune heure saisie — ce niveau n\'a pas encore de grille'
                ) : incoherentes > 0 ? (
                  <>
                    <strong className="text-base tabular-nums">{incoherentes}</strong> ligne
                    {incoherentes > 1 ? 's' : ''} dont les séances ne couvrent pas les heures ·{' '}
                    <span className="tabular-nums">{total} h</span> par semaine
                  </>
                ) : (
                  <>
                    <strong className="text-base tabular-nums">{total} h</strong> par semaine sur{' '}
                    <span className="tabular-nums">{enseignees}</span> unité
                    {enseignees > 1 ? 's' : ''}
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
              <select
                aria-label="Niveau"
                value={level?.id ?? ''}
                onChange={(e) => setLevelId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {niveaux.map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
              </select>
            </div>
          </div>

          {/* Les heures découpées en séances : c'est ce qui rend la grille
              exploitable par l'emploi du temps, donc c'est l'avancement. */}
          {enseignees > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.round(((enseignees - incoherentes) / enseignees) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {enseignees - incoherentes}/{enseignees}
              </span>
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* ---------------------------------------------------- la grille */}
        <div className="min-w-0 space-y-3">
          {canWrite && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="outline" onClick={() => setCopying(true)} disabled={niveaux.length < 2}>
                <Copy className="h-4 w-4" /> Copier un niveau
              </Button>
              <Button variant="outline" onClick={exporter} disabled={!lignes.length}>
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
              </Button>
            </div>
          )}

          <Card className="overflow-hidden">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="space-y-2 p-4">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-14 animate-pulse rounded-xl bg-muted/60" />
                  ))}
                </div>
              ) : !lignes.length ? (
                <div className="flex flex-col items-center gap-2.5 px-6 py-16 text-center">
                  <Clock className="h-10 w-10 opacity-40" />
                  <p className="text-base font-semibold">Aucune unité d'enseignement</p>
                  <p className="max-w-lg text-sm text-muted-foreground">
                    Cette grille liste les unités du référentiel pour leur donner un volume
                    horaire. Tant qu'aucune n'existe, il n'y a rien à répartir.
                  </p>
                  <a
                    href="/settings/unites"
                    className="mt-1 inline-block rounded-2xl border border-border bg-card px-4 py-2.5 text-sm font-semibold transition hover:bg-muted"
                  >
                    Créer les unités
                  </a>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-separate border-spacing-0 text-sm">
                    <thead>
                      <tr className="[&>th]:border-b [&>th]:bg-muted/50 [&>th]:px-3 [&>th]:py-3 [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                        <th className="text-left">Unité d'enseignement</th>
                        <th className="w-[130px] text-center">Heures / sem.</th>
                        <th className="text-left">Séances de la semaine</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lignes.map((l) => {
                        const d = draft[l.unite.id] ?? { heures: '0', seances: [] };
                        const actif = Number(d.heures) > 0;
                        const ecart = ecartDe(l.unite.id);
                        return (
                          <tr
                            key={l.unite.id}
                            className={cn(
                              'border-b align-top transition-colors last:border-0',
                              actif ? 'hover:bg-muted/20' : 'bg-muted/20'
                            )}
                          >
                            <td className="px-3 py-3">
                              {/* La couleur de l'unité, comme partout ailleurs :
                                  on la reconnaît sans lire son nom. */}
                              <span className="flex items-center gap-2.5">
                                <span
                                  className={cn('h-7 w-1.5 shrink-0 rounded-full', !actif && 'opacity-40')}
                                  style={{ background: l.unite.colorBg || 'var(--muted)' }}
                                />
                                <span className={cn(
                                  'font-semibold leading-tight',
                                  !actif && 'font-normal text-muted-foreground'
                                )}>
                                  {l.unite.labelFr}
                                </span>
                              </span>
                            </td>

                            <td className="px-3 py-2.5">
                              {/* Le pas de 0,5 : une heure et demie de sport est
                                  banale, et c'est pour ça que les heures ne sont
                                  pas un entier. */}
                              <Input
                                type="number"
                                step="0.5"
                                min="0"
                                max="40"
                                className={cn(
                                  'h-11 text-center text-base font-semibold tabular-nums',
                                  !actif && 'bg-muted/40 font-normal text-muted-foreground'
                                )}
                                value={d.heures}
                                disabled={!canWrite}
                                onChange={(e) => setHeures(l.unite.id, e.target.value)}
                              />
                            </td>

                            <td className="px-3 py-2.5">
                              <SeancesCell
                                seances={d.seances ?? []}
                                heures={Number(d.heures) || 0}
                                ecart={ecart}
                                actif={actif}
                                canWrite={canWrite}
                                onChange={(next) => setSeances(l.unite.id, next)}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="[&>td]:border-t-2 [&>td]:bg-muted/40 [&>td]:px-3 [&>td]:py-3 [&>td]:font-semibold">
                        <td>
                          Total hebdomadaire
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {enseignees} unité{enseignees > 1 ? 's' : ''} enseignée
                            {enseignees > 1 ? 's' : ''}
                          </span>
                        </td>
                        <td className="text-center text-base tabular-nums">{total} h</td>
                        <td className="text-sm font-normal">
                          {incoherentes > 0 ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {incoherentes} ligne{incoherentes > 1 ? 's' : ''} à découper
                            </span>
                          ) : enseignees > 0 ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white">
                              <Check className="h-3.5 w-3.5" strokeWidth={3} />
                              Toutes les heures sont découpées
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Une unité à <strong>0 h</strong> n'est pas enseignée à ce niveau — elle reste affichée
            pour qu'on puisse la remplir, mais rien n'est conservé en base. Les séances découpent
            ces heures en blocs que l'emploi du temps saura poser ; un écart est signalé mais
            <strong> n'empêche jamais d'enregistrer</strong>, parce qu'une grille se saisit en
            plusieurs fois.
          </p>
        </div>

        {/* --------------------------------------------------- l'aperçu */}
        <Card className="h-fit">
          <CardContent className="space-y-3 p-4">
            <div>
              <p className="text-sm font-semibold">Toute l'école</p>
              <p className="text-xs text-muted-foreground">
                Le total hebdomadaire de chaque niveau. C'est ici qu'on repère la grille oubliée.
              </p>
            </div>

            <div className="space-y-1">
              {(apercu?.levels ?? []).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLevelId(l.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                    l.id === level?.id
                      ? 'bg-muted font-semibold'
                      : l.vide ? 'hover:bg-amber-50' : 'hover:bg-muted/50'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {l.vide ? (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                        <AlertTriangle className="h-3 w-3" />
                      </span>
                    ) : (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    )}
                    <span className="truncate">{l.labelFr}</span>
                  </span>
                  <span className={cn(
                    'shrink-0 tabular-nums',
                    l.vide ? 'font-semibold text-amber-700' : 'text-muted-foreground'
                  )}>
                    {l.vide ? '—' : `${l.total} h`}
                  </span>
                </button>
              ))}
              {!(apercu?.levels ?? []).length && (
                <p className="py-4 text-center text-xs text-muted-foreground">Aucun niveau actif.</p>
              )}
            </div>

            {vides > 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <strong className="tabular-nums">{vides}</strong> niveau{vides > 1 ? 'x' : ''} sans
                maquette. L'emploi du temps ne saura pas quoi y placer, ni quand il est complet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ------------------------------------------ la barre d'enregistrement
          Collée en bas : la grille fait vingt lignes, et le bouton serait
          autrement hors de l'écran au moment où l'on finit de la remplir. */}
      {canWrite && !!lignes.length && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-2 text-sm">
              {dirty ? (
                <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
                  Modifications non enregistrées
                </span>
              ) : (
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                  Grille à jour
                </span>
              )}
              <span className="tabular-nums text-muted-foreground">
                {total} h · {enseignees} unité{enseignees > 1 ? 's' : ''}
              </span>
            </span>
            <Button size="lg" className="min-w-56" onClick={submit} disabled={!dirty || save.isPending}>
              <Save className="h-4 w-4" />
              {save.isPending ? 'Enregistrement…' : 'Enregistrer la maquette'}
            </Button>
          </div>
        </div>
      )}

      {copying && (
        <CopieDialog
          niveaux={niveaux.filter((l) => l.id !== level?.id)}
          academicYearId={yearId}
          toLevelId={level?.id}
          toLabel={level?.labelFr}
          onClose={() => setCopying(false)}
        />
      )}
    </div>
  );
}

/**
 * Les séances d'une unité : des durées libres, éditables sur place.
 *
 * Une durée par champ plutôt qu'un « nombre × durée » : l'école a demandé de
 * pouvoir dire « 2 séances de 2 h + 4 séances de 1 h », ce que deux cases
 * n'auraient pas su exprimer.
 *
 * « Compléter » n'apparaît que s'il manque des heures. Poser huit séances d'une
 * heure à la main, c'est huit clics et huit saisies — exactement le genre de
 * corvée qui fait qu'on ne remplit pas la grille.
 */
function SeancesCell({ seances, heures, ecart, actif, canWrite, onChange }) {
  const set = (i, minutes) =>
    onChange(seances.map((x, j) => (j === i ? { ...x, minutes } : x)));
  const drop = (i) => onChange(seances.filter((_, j) => j !== i));
  const add = () => onChange([...seances, { minutes: 60, label: null }]);

  /** Combler le manque par des séances d'une heure, la dernière prenant le reste. */
  const completer = () => {
    let reste = ecart;
    const ajout = [];
    while (reste >= 60) { ajout.push({ minutes: 60, label: null }); reste -= 60; }
    if (reste > 0) ajout.push({ minutes: reste, label: null });
    onChange([...seances, ...ajout]);
  };

  if (!actif) return <span className="text-xs text-muted-foreground">—</span>;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {seances.map((x, i) => (
          <span
            key={i}
            className="inline-flex items-center rounded-lg border border-border/60 bg-card pl-1"
          >
            <Input
              type="number"
              step="5"
              min="5"
              max="480"
              className="h-8 w-14 border-0 px-1 text-center font-semibold tabular-nums shadow-none focus-visible:ring-0"
              value={x.minutes}
              disabled={!canWrite}
              onChange={(e) => set(i, Number(e.target.value) || 0)}
            />
            <span className="pr-1 text-[10px] text-muted-foreground">min</span>
            {canWrite && (
              <button
                type="button"
                title="Retirer cette séance"
                onClick={() => drop(i)}
                className="px-1 text-muted-foreground transition-colors hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}

        {canWrite && (
          <>
            <Button variant="outline" size="sm" className="h-8" onClick={add}>
              <Plus className="h-3 w-3" /> Séance
            </Button>
            {ecart > 0 && (
              <Button variant="ghost" size="sm" className="h-8 text-primary" onClick={completer}>
                <Wand2 className="h-3 w-3" /> Compléter
              </Button>
            )}
          </>
        )}
      </div>

      {/* Le découpage manquant est un TROU, pas une nuance : aplat plein. */}
      {!seances.length ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
          <AlertTriangle className="h-3 w-3" />
          Aucune séance — l'emploi du temps ne saura pas quoi poser
        </span>
      ) : ecart === 0 ? (
        <span className="block text-xs text-muted-foreground">
          {seances.length} séance{seances.length > 1 ? 's' : ''} ·{' '}
          {seances.map((x) => hm(x.minutes)).join(' + ')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
          <AlertTriangle className="h-3 w-3" />
          {hm(heures * 60 - ecart)} posées sur {hm(heures * 60)} —{' '}
          {ecart > 0 ? `il manque ${hm(ecart)}` : `${hm(-ecart)} de trop`}
        </span>
      )}
    </div>
  );
}

function CopieDialog({ niveaux, academicYearId, toLevelId, toLabel, onClose }) {
  const copy = useCopyMaquette();
  const [fromLevelId, setFrom] = useState(niveaux[0]?.id ?? '');

  const submit = () =>
    copy.mutate(
      { academicYearId, fromLevelId, toLevelId },
      {
        onSuccess: () => { toast.success('Maquette recopiée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Copier un niveau"
        description={`Reprendre la maquette d'un autre niveau sur ${toLabel ?? '—'}.`}
      />
      <div className="space-y-1">
        <Label className="text-xs">Copier depuis</Label>
        <Select className="h-11" value={fromLevelId} onChange={(e) => setFrom(e.target.value)}>
          {niveaux.map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
        </Select>
        <p className="pt-2 text-xs text-muted-foreground">
          Le niveau affiché doit être vide : recopier par-dessus écraserait un travail déjà fait,
          et c'est un refus plutôt qu'une surprise.
        </p>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={copy.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!fromLevelId || copy.isPending}>
          <Copy className="h-4 w-4" /> {copy.isPending ? 'Copie…' : 'Copier'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
