import { useMemo, useState } from 'react';
import {
  Plus, CalendarDays, AlertTriangle, Check, Clock, XCircle, Info,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { libelleEtat } from '@boti/core/evaluation';
import { useGrilleEvaluations } from './evaluation.api';

/**
 * La grille de programmation : une classe, une période, matière par matière.
 *
 * ------------------------------------------------------------------------
 * LES COLONNES VIENNENT DU QUOTA, PAS DE CE QUI EST POSÉ.
 * ------------------------------------------------------------------------
 *
 * La programmation dit « 3 contrôles continus et 1 activité intégrée » : la
 * grille affiche CC 1, CC 2, CC 3, AI 1 — même vides. C'est tout l'intérêt par
 * rapport à une liste : ce qui MANQUE se voit d'un regard, et une liste ne
 * montre jamais un manque.
 *
 * Une cellule vide porte un « + » : on planifie là où le trou est, sans avoir à
 * se rappeler combien d'épreuves la programmation prévoyait ni combien sont
 * déjà posées.
 *
 * Les épreuves AU-DELÀ du quota n'ont pas de colonne. Elles sont rendues à
 * part, sous la grille, plutôt que masquées : une épreuve qu'on a posée et qui
 * n'apparaît nulle part est pire qu'une épreuve en trop.
 */

const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');

const ETAT_STYLE = {
  proposed: { anneau: 'ring-amber-400', fond: 'bg-amber-50', icone: Clock, ton: 'text-amber-700' },
  validated: { anneau: 'ring-emerald-500', fond: 'bg-emerald-50', icone: Check, ton: 'text-emerald-700' },
  refused: { anneau: 'ring-border', fond: 'bg-muted/40', icone: XCircle, ton: 'text-muted-foreground' },
};

/** Le raccourci d'un type, comme la référence l'écrit : CC 1, AI 2. */
const CODE_COURT = {
  controle_continu: 'CC',
  activite_integree: 'AI',
  examen_local: 'EL',
  examen_regional: 'ER',
  examen_national: 'EN',
};

export default function GrilleEvaluations({
  academicYearId, classId, classes, onChoisirClasse, canWrite, onPlanifier, onOuvrir,
}) {
  const [periodId, setPeriodId] = useState('');
  const { data, isLoading } = useGrilleEvaluations(
    academicYearId && classId ? { academicYearId, classId, ...(periodId ? { periodId } : {}) } : undefined
  );

  const lignes = data?.lignes ?? [];
  const periodes = data?.periodes ?? [];

  // Les colonnes de la grille : celles de la ligne qui en a le plus. Une unité
  // sans activité intégrée ne doit pas faire disparaître la colonne pour les
  // autres — sa cellule reste simplement vide et grisée.
  const colonnes = useMemo(() => {
    const vues = new Map();
    for (const l of lignes) {
      // Les créneaux de l'unité ET ceux de ses matières : une unité qui ne
      // s'évalue qu'au niveau de ses matières n'a aucune colonne propre, et
      // ses colonnes disparaîtraient si on ne regardait qu'elle.
      const toutes = [...l.colonnes, ...(l.matieres ?? []).flatMap((m) => m.colonnes)];
      for (const c of toutes) {
        const cle = `${c.kind}|${c.rang}`;
        if (!vues.has(cle)) vues.set(cle, { kind: c.kind, kindLabel: c.kindLabel, rang: c.rang });
      }
    }
    return [...vues.values()];
  }, [lignes]);

  // Regroupées par type pour le sur-titre « Contrôle Continu » / « Activité
  // Intégrée », comme la référence les présente.
  const groupes = useMemo(() => {
    const out = [];
    for (const c of colonnes) {
      const dernier = out.at(-1);
      if (dernier && dernier.kind === c.kind) dernier.n += 1;
      else out.push({ kind: c.kind, label: c.kindLabel, n: 1 });
    }
    return out;
  }, [colonnes]);

  const manquantes = lignes.reduce(
    (n, l) => n
      + l.colonnes.filter((c) => !c.evaluation).length
      + (l.matieres ?? []).reduce(
        (m, mat) => m + mat.colonnes.filter((c) => !c.evaluation).length, 0
      ),
    0
  );

  return (
    <div className="space-y-4">
      {/* --------------------------------------------------------- les filtres */}
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-[11px]">Classe</Label>
              <Select className="h-9 w-auto min-w-44" value={classId ?? ''}
                onChange={(e) => onChoisirClasse?.(e.target.value)}>
                {(classes ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.displayName}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Période</Label>
              <Select className="h-9 w-auto min-w-40" value={data?.periodeId ?? ''}
                onChange={(e) => setPeriodId(e.target.value)}>
                {periodes.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </Select>
            </div>
          </div>

          {lignes.length > 0 && (
            <span className="text-sm text-muted-foreground tabular-nums">
              {manquantes === 0
                ? <span className="font-medium text-emerald-700">Toutes les épreuves sont planifiées</span>
                : <><strong className="text-foreground">{manquantes}</strong> créneau
                  {manquantes > 1 ? 'x' : ''} encore vide{manquantes > 1 ? 's' : ''}</>}
            </span>
          )}
        </CardContent>
      </Card>

      {/* ------------------------------------------------------------ la grille */}
      {isLoading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
      ) : data?.raison === 'aucune-periode' ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="py-12 text-center text-sm text-amber-900">
            <AlertTriangle className="mx-auto mb-2 h-8 w-8 opacity-70" />
            <p><strong>Aucune période pour ce cycle.</strong></p>
            <p className="mt-1 text-xs">
              Une évaluation appartient à une période — sans elles, aucun créneau ne peut être
              proposé. Elles se définissent dans Paramétrage › Année scolaire.
            </p>
          </CardContent>
        </Card>
      ) : !lignes.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <CalendarDays className="mx-auto mb-2 h-8 w-8 opacity-40" />
            <p>La programmation de ce niveau ne prévoit aucune évaluation sur cette période.</p>
            <p className="mt-1 text-xs">
              Les colonnes de cette grille viennent de la programmation pédagogique : c'est là
              qu'on déclare combien de contrôles chaque matière comporte.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th rowSpan={2} className="sticky left-0 z-10 border-r bg-muted/40 px-4 py-2 text-left font-semibold">
                    Unité / Matière
                  </th>
                  {groupes.map((g) => (
                    <th key={g.kind} colSpan={g.n}
                      className="border-r px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {g.label}
                    </th>
                  ))}
                </tr>
                <tr className="border-b bg-muted/25">
                  {colonnes.map((c) => (
                    <th key={`${c.kind}|${c.rang}`}
                      className="border-r px-3 py-1.5 text-center text-xs font-bold">
                      {CODE_COURT[c.kind] ?? '?'} {c.rang}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y">
                {lignes.flatMap((l) => {
                  const matieres = l.matieres ?? [];
                  // L'unité ne s'affiche en ligne cochable que si elle a des
                  // créneaux à elle. Sinon elle sert d'EN-TÊTE à ses matières :
                  // afficher une rangée de « + » sur l'unité inviterait à poser
                  // une épreuve d'unité là où l'école a choisi la matière.
                  const propres = l.colonnes.length > 0;
                  const rangees = [];

                  if (propres || !matieres.length) {
                    rangees.push(
                      <LigneGrille
                        key={l.unite.id}
                        titre={l.unite.labelFr}
                        sousTitre={l.unite.labelAr}
                        couleur={l.unite.colorBg}
                        colonnes={l.colonnes}
                        toutes={colonnes}
                        canWrite={canWrite}
                        cible={{ uniteId: l.unite.id }}
                        onPlanifier={onPlanifier}
                        onOuvrir={onOuvrir}
                      />
                    );
                  } else {
                    rangees.push(
                      <tr key={`${l.unite.id}-entete`} className="bg-muted/30">
                        <td colSpan={colonnes.length + 1}
                          className="sticky left-0 px-4 py-2 text-sm font-bold"
                          style={{ color: l.unite.colorBg || undefined }}>
                          {l.unite.labelFr}
                          {l.unite.labelAr && (
                            <span className="ml-2 text-xs font-normal text-muted-foreground" dir="rtl">
                              {l.unite.labelAr}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  }

                  for (const m of matieres) {
                    rangees.push(
                      <LigneGrille
                        key={`${l.unite.id}-${m.subject.id}`}
                        titre={m.subject.labelFr}
                        sousTitre={m.subject.labelAr}
                        decalee
                        colonnes={m.colonnes}
                        toutes={colonnes}
                        canWrite={canWrite}
                        cible={{ uniteId: l.unite.id, subjectId: m.subject.id }}
                        onPlanifier={onPlanifier}
                        onOuvrir={onOuvrir}
                      />
                    );
                  }
                  return rangees;
                })}
              </tbody>

            </table>
          </div>
        </Card>
      )}

      {/* Les épreuves sans colonne — au-delà du quota. Montrées, jamais tues. */}
      {lignes.some((l) => l.horsQuota?.length > 0) && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="space-y-1.5 p-4 text-sm text-amber-900">
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" /> Au-delà de ce que la programmation prévoit
            </span>
            {lignes.flatMap((l) => (l.horsQuota ?? []).map((e) => (
              <p key={e.id} className="text-xs">
                {l.unite.labelFr} · {e.kindLabel} · {frDate(e.date)} — {e.title}
              </p>
            )))}
            <p className="text-xs opacity-80">
              Ces épreuves existent et comptent ; elles n'ont simplement pas de créneau prévu.
              Ajustez la programmation du niveau, ou retirez-les.
            </p>
          </CardContent>
        </Card>
      )}

      {(data?.refusees ?? []).length > 0 && (
        <Card>
          <CardContent className="space-y-1.5 p-4 text-sm">
            <span className="flex items-center gap-2 font-semibold text-muted-foreground">
              <XCircle className="h-4 w-4" /> Refusées sur cette période
            </span>
            {data.refusees.map((e) => (
              <p key={e.id} className="text-xs text-muted-foreground">
                {e.uniteLabel} · {frDate(e.date)} — {e.title}
                {e.decisionNote && <span className="text-destructive"> · {e.decisionNote}</span>}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Les colonnes viennent de la <strong>programmation pédagogique</strong> du niveau : elle dit
        combien d'épreuves chaque matière comporte, cette grille dit quand. Un créneau vide est une
        épreuve qui reste à poser. Les matières listées sont celles que la programmation a
        <strong> activées</strong> — une matière désactivée ne pèse pas dans la moyenne, et
        n'appelle donc aucune épreuve.
      </p>
    </div>
  );
}

/**
 * Une rangée : l'unité, ou l'une de ses matières évaluées.
 *
 * Le décalage visuel dit la subordination — la lecture appartient à l'arabe —
 * sans répéter le nom de l'unité sur chaque ligne.
 */
function LigneGrille({
  titre, sousTitre, couleur, decalee, colonnes, toutes, canWrite, cible, onPlanifier, onOuvrir,
}) {
  const vides = colonnes.filter((c) => !c.evaluation);
  return (
    <tr className="align-top">
      <td className={cn('sticky left-0 z-10 border-r bg-card px-4 py-3', decalee && 'pl-8')}>
        <span className={cn('block font-semibold', decalee && 'text-sm font-medium')}
          style={couleur ? { color: couleur } : undefined}>
          {titre}
        </span>
        {sousTitre && (
          <span className="block text-xs text-muted-foreground" dir="rtl">{sousTitre}</span>
        )}
        {canWrite && vides.length > 0 && (
          <button
            type="button"
            onClick={() => onPlanifier?.({ ...cible, creneaux: vides })}
            className="mt-1 text-xs font-medium text-primary hover:underline"
          >
            + Planifier les évaluations
          </button>
        )}
      </td>

      {toutes.map((col) => {
        const c = colonnes.find((x) => x.kind === col.kind && x.rang === col.rang);
        // Ce créneau n'est pas prévu ici : grisé, et pas un « + » qui laisserait
        // croire qu'on peut l'ajouter.
        if (!c) {
          return <td key={`${col.kind}|${col.rang}`} className="border-r bg-muted/20 px-3 py-3" />;
        }
        return (
          <td key={`${col.kind}|${col.rang}`} className="border-r px-3 py-3 text-center">
            <Cellule
              creneau={c}
              cible={cible}
              canWrite={canWrite}
              onPlanifier={onPlanifier}
              onOuvrir={onOuvrir}
            />
          </td>
        );
      })}
    </tr>
  );
}

function Cellule({ creneau, cible, canWrite, onPlanifier, onOuvrir }) {
  const e = creneau.evaluation;

  if (!e) {
    if (!canWrite) return <span className="text-xs text-muted-foreground">—</span>;
    return (
      <button
        type="button"
        title={`Planifier ${creneau.kindLabel} ${creneau.rang}`}
        onClick={() => onPlanifier?.({ ...cible, creneaux: [creneau] })}
        className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary transition hover:bg-primary hover:text-primary-foreground"
      >
        <Plus className="h-5 w-5" strokeWidth={3} />
      </button>
    );
  }

  const style = ETAT_STYLE[e.state] ?? ETAT_STYLE.proposed;
  const Icone = style.icone;

  return (
    <button
      type="button"
      onClick={() => onOuvrir?.(e)}
      className={cn(
        'mx-auto flex w-full max-w-[9rem] flex-col items-center gap-1 rounded-xl px-2 py-2 ring-1 transition hover:shadow-md',
        style.fond, style.anneau
      )}
    >
      <span className={cn('flex items-center gap-1 text-xs font-semibold', style.ton)}>
        <Icone className="h-3.5 w-3.5" /> {libelleEtat(e.state)}
      </span>
      <span className="text-sm font-bold tabular-nums">{frDate(e.date)}</span>
      {e.startTime && (
        <span className="text-[11px] tabular-nums text-muted-foreground">{e.startTime}</span>
      )}
      <span className="line-clamp-2 text-[11px] text-muted-foreground">{e.title}</span>
    </button>
  );
}
