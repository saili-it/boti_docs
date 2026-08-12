import { useMemo, useState } from 'react';
import {
  Plus, CalendarDays, AlertTriangle, Check, Clock, XCircle, Info, ChevronDown,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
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
 * Une unité dont les matières s'évaluent devient un EN-TÊTE : ses matières
 * prennent les rangées. Lui laisser une rangée de « + » inviterait à poser une
 * épreuve d'unité là où l'école a choisi la matière.
 *
 * LA PASTILLE DE LA CELLULE porte aujourd'hui l'état et la date. Sa place est
 * celle de la moyenne de la classe, qui viendra avec les notes : le dessin est
 * fait pour l'accueillir, un chiffre remplacera l'icône sans que rien d'autre
 * bouge.
 */

const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');

const ETAT = {
  proposed: { pastille: 'bg-amber-500', texte: 'text-amber-700', icone: Clock },
  validated: { pastille: 'bg-emerald-600', texte: 'text-emerald-700', icone: Check },
  refused: { pastille: 'bg-muted-foreground/50', texte: 'text-muted-foreground', icone: XCircle },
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
  years, yearId, onChoisirAnnee, enAttente, onVoirFile,
}) {
  const [periodId, setPeriodId] = useState('');
  const { data, isLoading } = useGrilleEvaluations(
    academicYearId && classId
      ? { academicYearId, classId, ...(periodId ? { periodId } : {}) }
      : undefined
  );

  // Mémoïsées : une nouvelle liste à chaque rendu ferait recalculer les
  // colonnes et les groupes à chaque frappe ailleurs sur la page.
  const lignes = useMemo(() => data?.lignes ?? [], [data]);
  const periodes = data?.periodes ?? [];

  // Les colonnes : celles de l'unité ET celles de ses matières. Une unité qui
  // ne s'évalue qu'au niveau de ses matières n'a aucune colonne propre, et ses
  // colonnes disparaîtraient si on ne regardait qu'elle.
  const colonnes = useMemo(() => {
    const vues = new Map();
    for (const l of lignes) {
      const toutes = [...l.colonnes, ...(l.matieres ?? []).flatMap((m) => m.colonnes)];
      for (const c of toutes) {
        const cle = `${c.kind}|${c.rang}`;
        if (!vues.has(cle)) vues.set(cle, { kind: c.kind, kindLabel: c.kindLabel, rang: c.rang });
      }
    }
    return [...vues.values()];
  }, [lignes]);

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
      + (l.matieres ?? []).reduce((m, mat) => m + mat.colonnes.filter((c) => !c.evaluation).length, 0),
    0
  );

  return (
    <div className="space-y-4">
      {/* Le rappel de la référence : rouge, souligné, juste sous le titre. */}
      {enAttente > 0 && (
        <button
          type="button"
          onClick={onVoirFile}
          className="text-sm font-medium text-destructive underline underline-offset-2 hover:opacity-80"
        >
          {enAttente} évaluation{enAttente > 1 ? 's' : ''} proposée{enAttente > 1 ? 's' : ''} par les
          enseignants à valider
        </button>
      )}

      <Card className="overflow-hidden">
        {/* ------------------------------------------ les filtres, centrés */}
        <div className="flex flex-wrap items-center justify-center gap-3 border-b px-4 py-4">
          <Select className="h-11 w-auto min-w-36 rounded-xl" value={yearId ?? ''}
            onChange={(e) => onChoisirAnnee?.(e.target.value)}>
            {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </Select>
          <Select className="h-11 w-auto min-w-44 rounded-xl" value={classId ?? ''}
            onChange={(e) => onChoisirClasse?.(e.target.value)}>
            {(classes ?? []).map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
          </Select>
          <Select className="h-11 w-auto min-w-40 rounded-xl" value={data?.periodeId ?? ''}
            onChange={(e) => setPeriodId(e.target.value)}>
            {periodes.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
          {lignes.length > 0 && (
            <span className="text-sm text-muted-foreground tabular-nums">
              {manquantes === 0
                ? <span className="font-medium text-emerald-700">tout est planifié</span>
                : <>{manquantes} créneau{manquantes > 1 ? 'x' : ''} vide{manquantes > 1 ? 's' : ''}</>}
            </span>
          )}
        </div>

        {/* --------------------------------------------------------- la grille */}
        {isLoading ? (
          <div className="m-4 h-64 animate-pulse rounded-2xl bg-muted/60" />
        ) : data?.raison === 'aucune-periode' ? (
          <Vide
            ton="amber"
            titre="Aucune période pour ce cycle"
            texte="Une évaluation appartient à une période — sans elles, aucun créneau ne peut être
                   proposé. Elles se définissent dans Paramétrage › Année scolaire."
          />
        ) : !lignes.length ? (
          <Vide
            titre="La programmation ne prévoit aucune évaluation sur cette période"
            texte="Les colonnes de cette grille viennent de la programmation pédagogique : c'est là
                   qu'on déclare combien de contrôles chaque matière comporte."
          />
        ) : (
          <div className="overflow-x-auto px-2 pb-6 pt-2">
            <table className="w-full min-w-[820px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th rowSpan={2}
                    className="w-56 px-4 pb-3 pt-2 text-center text-xs font-bold uppercase tracking-wide">
                    Unité / Matière
                  </th>
                  {groupes.map((g) => (
                    <th key={g.kind} colSpan={g.n}
                      className="px-3 pb-1 pt-2 text-center text-xs font-bold uppercase tracking-wide">
                      {g.label}
                    </th>
                  ))}
                </tr>
                <tr>
                  {colonnes.map((c) => (
                    <th key={`${c.kind}|${c.rang}`} className="px-3 pb-3 text-center">
                      <span className="inline-flex items-center gap-1 text-sm font-bold">
                        {CODE_COURT[c.kind] ?? '?'} {c.rang}
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {lignes.flatMap((l) => {
                  const matieres = l.matieres ?? [];
                  const rangees = [];

                  const videsUnite = [
                    ...l.colonnes.filter((c) => !c.evaluation),
                    ...matieres.flatMap((m) => m.colonnes.filter((c) => !c.evaluation)),
                  ];

                  // L'ÉTIQUETTE DE L'UNITÉ, dans sa pastille grise, avec son
                  // lien de planification groupée — et les intitulés complets
                  // au-dessus de ses colonnes : « CC 1 » seul en tête de tableau
                  // ne dit pas ce qu'est un contrôle continu.
                  rangees.push(
                    <tr key={`${l.unite.id}-titre`}>
                      <td className="px-3 pb-1 pt-5 align-bottom">
                        <div className="rounded-md bg-muted/70 px-4 py-3 text-center">
                          <span className="block text-sm font-bold text-primary">
                            {l.unite.labelFr}
                          </span>
                          {canWrite && videsUnite.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onPlanifier?.({
                                uniteId: l.unite.id,
                                subjectId: matieres.length ? matieres[0].subject.id : null,
                                creneaux: videsUnite,
                              })}
                              className="mt-0.5 text-xs text-primary underline underline-offset-2 hover:opacity-80"
                            >
                              + Planifier les évaluations
                            </button>
                          )}
                        </div>
                      </td>
                      {colonnes.map((c) => (
                        <td key={`${c.kind}|${c.rang}`}
                          className="px-3 pb-1 pt-5 text-center align-bottom">
                          <span className="text-xs font-semibold">{c.kindLabel} {c.rang}</span>
                        </td>
                      ))}
                    </tr>
                  );

                  const rangee = (cle, titre, sousTitre, cols, cible) => (
                    <tr key={cle}>
                      <td className="px-4 py-6 text-center align-middle">
                        <span className="block text-sm">{titre}</span>
                        {sousTitre && (
                          <span className="block text-sm text-muted-foreground" dir="rtl">
                            {sousTitre}
                          </span>
                        )}
                      </td>
                      {colonnes.map((col) => {
                        const c = cols.find((x) => x.kind === col.kind && x.rang === col.rang);
                        if (!c) {
                          // Créneau non prévu ici : un aplat gris, jamais un
                          // « + » qui laisserait croire qu'on peut l'ajouter.
                          return (
                            <td key={`${col.kind}|${col.rang}`} className="p-2 align-middle">
                              <div className="mx-auto h-24 w-full max-w-[10rem] rounded bg-muted/50" />
                            </td>
                          );
                        }
                        return (
                          <td key={`${col.kind}|${col.rang}`} className="p-2 text-center align-middle">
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

                  // L'unité garde une rangée quand elle a des créneaux à elle
                  // — ou quand aucune de ses matières n'est activée.
                  if (l.colonnes.length > 0 || !matieres.length) {
                    rangees.push(rangee(
                      l.unite.id, l.unite.labelFr, l.unite.labelAr, l.colonnes,
                      { uniteId: l.unite.id }
                    ));
                  }
                  for (const m of matieres) {
                    rangees.push(rangee(
                      `${l.unite.id}-${m.subject.id}`,
                      m.subject.labelFr, m.subject.labelAr, m.colonnes,
                      { uniteId: l.unite.id, subjectId: m.subject.id }
                    ));
                  }
                  return rangees;
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Les épreuves sans colonne — au-delà du quota. Montrées, jamais tues. */}
      {lignes.some((l) => l.horsQuota?.length > 0) && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="space-y-1.5 p-4 text-sm text-amber-900">
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" /> Au-delà de ce que la programmation prévoit
            </span>
            {lignes.flatMap((l) => (l.horsQuota ?? []).map((e) => (
              <p key={e.id} className="text-xs">
                {l.unite.labelFr}
                {e.subject?.labelFr ? ` · ${e.subject.labelFr}` : ''}
                {' · '}{e.kindLabel} · {frDate(e.date)} — {e.title}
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
        combien d'épreuves chaque matière comporte, cette grille dit quand. Les matières listées sont
        celles que la programmation a <strong>activées</strong> — une matière désactivée ne pèse pas
        dans la moyenne, et n'appelle donc aucune épreuve.
      </p>
    </div>
  );
}

function Vide({ titre, texte, ton }) {
  const amber = ton === 'amber';
  return (
    <div className={cn('px-6 py-16 text-center', amber && 'bg-amber-50')}>
      {amber
        ? <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-amber-700 opacity-70" />
        : <CalendarDays className="mx-auto mb-2 h-8 w-8 opacity-40" />}
      <p className={cn('text-sm font-semibold', amber && 'text-amber-900')}>{titre}</p>
      <p className={cn(
        'mx-auto mt-1 max-w-lg text-xs text-muted-foreground',
        amber && 'text-amber-900/80'
      )}>
        {texte}
      </p>
    </div>
  );
}

/**
 * Une case de la grille.
 *
 * La PASTILLE porte l'état ; sa place est celle de la moyenne de la classe, qui
 * viendra avec les notes. Un chiffre y remplacera l'icône sans que rien d'autre
 * bouge.
 */
function Cellule({ creneau, cible, canWrite, onPlanifier, onOuvrir }) {
  const e = creneau.evaluation;

  if (!e) {
    if (!canWrite) {
      return <div className="mx-auto h-24 w-full max-w-[10rem] rounded bg-muted/50" />;
    }
    return (
      <button
        type="button"
        title={`Planifier ${creneau.kindLabel} ${creneau.rang}`}
        onClick={() => onPlanifier?.({ ...cible, creneaux: [creneau] })}
        className="mx-auto flex h-24 w-full max-w-[10rem] items-center justify-center rounded transition hover:bg-primary/5"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500 text-white shadow-sm transition hover:bg-sky-600">
          <Plus className="h-5 w-5" strokeWidth={3} />
        </span>
      </button>
    );
  }

  const style = ETAT[e.state] ?? ETAT.proposed;
  const Icone = style.icone;

  return (
    <button
      type="button"
      onClick={() => onOuvrir?.(e)}
      title={`${libelleEtat(e.state)} — ${e.title}`}
      className="mx-auto flex h-24 w-full max-w-[10rem] flex-col items-center justify-center gap-1 rounded transition hover:bg-muted/40"
    >
      <span className={cn(
        'flex h-10 w-10 items-center justify-center rounded-full text-white shadow-sm',
        style.pastille
      )}>
        <Icone className="h-5 w-5" strokeWidth={2.5} />
      </span>
      <span className="text-xs font-semibold tabular-nums">{frDate(e.date)}</span>
      <span className={cn('text-[11px]', style.texte)}>{libelleEtat(e.state)}</span>
    </button>
  );
}
