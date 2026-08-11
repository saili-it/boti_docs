import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown, ChevronRight, ChevronUp, Plus, Save, Info, Copy, FileSpreadsheet, X,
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
  useProgrammation, useAttachUnite, useSaveUnite, useDetachUnite,
  useSaveMatiere, useReorderMatieres, useCopyPeriod,
} from './programmation.api';

/**
 * Programmation pédagogique — comment un niveau est noté, période par période.
 *
 * LES COLONNES VIENNENT DU NIVEAU. « Contrôle Continu », « Activité Intégrée »
 * ne sont pas écrites en dur : ce sont les `evaluationKinds` déclarés sur
 * l'écran des niveaux. Un niveau qui ajoute « Examen Régional » voit sa colonne
 * apparaître ; un niveau qui n'en déclare aucun voit un message plutôt qu'un
 * tableau vide dont personne ne comprendrait le vide.
 *
 * Les PÉRIODES viennent des périodes de l'année, filtrées par le cycle du
 * niveau — et non de deux boutons « 1er / 2ème semestre ». Un cycle à
 * trimestres coexiste avec un cycle à semestres dans la même école, et deux
 * boutons figés auraient rendu le premier improgrammable.
 */

const NUM = 'h-9 w-full min-w-0 text-center tabular-nums';

export default function ProgrammationPage() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: years } = academicYearsResource.useList();
  const { data: levels } = levelsResource.useList();

  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [periodId, setPeriodId] = useState('');

  const yearId = academicYearId || currentYear?.id || '';
  const niveaux = useMemo(() => (levels ?? []).filter((l) => l.isActive !== false), [levels]);
  const level = niveaux.find((l) => l.id === levelId) ?? niveaux[0];

  // Changer de niveau peut changer de cycle, donc de périodes : garder l'ancienne
  // enverrait une période d'un autre cycle, que le serveur refuse à juste titre.
  useEffect(() => { setPeriodId(''); }, [levelId]);

  const params = level && yearId
    ? { levelId: level.id, academicYearId: yearId, ...(periodId ? { periodId } : {}) }
    : undefined;
  const { data, isLoading } = useProgrammation(params);

  const [adding, setAdding] = useState(false);
  const [copying, setCopying] = useState(false);
  const attach = useAttachUnite();

  const periods = data?.periods ?? [];
  const activePeriod = data?.periodId ?? '';
  const kinds = data?.evaluationKinds ?? [];

  const exporter = () =>
    downloadCsv(
      `programmation-${level?.labelFr ?? ''}.csv`,
      ['Unité', 'Base', 'Coef interne', 'Coef Massar',
        ...kinds.flatMap((k) => [`${LABEL[k] ?? k} — nombre`, `${LABEL[k] ?? k} — coef`])],
      (data?.unites ?? []).map((u) => [
        u.unite.labelFr, u.base, u.coefInterne, u.coefMassar,
        ...u.evaluations.flatMap((e) => [e.nombre, e.coef]),
      ])
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Programmation pédagogique</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Programmation des évaluations
            {level && <> : <span className="font-semibold text-primary">{level.labelFr}</span></>}
          </p>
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
            <Label className="text-xs">Niveau</Label>
            <Select className="w-auto min-w-32" value={level?.id ?? ''}
              onChange={(e) => setLevelId(e.target.value)}>
              {niveaux.map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
          </div>
        </div>
      </div>

      {/* Le sélecteur de période, en pilule — comme l'écran de référence, mais
          nourri par les VRAIES périodes du cycle. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-full border border-primary/30 p-1">
          {periods.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriodId(p.id)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                p.id === activePeriod ? 'bg-[#1e2a5a] text-white' : 'text-primary hover:bg-muted'
              )}
            >
              {p.label}
            </button>
          ))}
          {!periods.length && !isLoading && (
            <span className="px-3 py-1.5 text-sm text-muted-foreground">Aucune période</span>
          )}
        </div>

        {canWrite && (
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setAdding(true)}
              disabled={!activePeriod || !(data?.available ?? []).length}
            >
              <Plus className="h-4 w-4" /> Nouvelle affectation
            </Button>
            <Button variant="outline" onClick={() => setCopying(true)} disabled={periods.length < 2}>
              <Copy className="h-4 w-4" /> Copier une période
            </Button>
            <Button variant="outline" onClick={exporter} disabled={!(data?.unites ?? []).length}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
            </Button>
          </div>
        )}
      </div>

      {/* Les deux cas où le tableau serait vide sans que ce soit une erreur.
          Les nommer évite de chercher pourquoi « ça ne marche pas ». */}
      {data?.reason === 'aucune-periode' && (
        <Etat titre="Aucune période pour ce cycle">
          Les périodes se règlent avec l'année scolaire, par cycle. Sans elles, il n'y a pas de
          semestre ni de trimestre sur lequel programmer les évaluations.
        </Etat>
      )}
      {data?.reason === 'aucun-type-evaluation' && (
        <Etat titre={`Aucun type d'évaluation déclaré pour ${level?.labelFr}`}>
          Les colonnes de ce tableau viennent des types d'évaluation du niveau. Déclarez-les sur
          l'écran des niveaux — Contrôle Continu, Activité Intégrée, Examen Local… — et elles
          apparaîtront ici.
        </Etat>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !data?.unites?.length ? (
        !data?.reason && (
          <Etat titre="Aucune unité programmée">
            Utilisez « Nouvelle affectation » pour rattacher une unité d'enseignement à ce niveau
            et à cette période.
          </Etat>
        )
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[980px] border-separate border-spacing-0 text-sm">
              <thead>
                {/* Deux rangs d'en-tête, comme la capture : le groupe au-dessus,
                    ses deux colonnes en dessous. */}
                <tr className="[&>th]:border-b [&>th]:bg-muted/40 [&>th]:px-2 [&>th]:pt-3 [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                  <th rowSpan={2} className="w-[220px] border-b px-3 text-left align-bottom pb-3">Unité</th>
                  <th rowSpan={2} className="w-[110px] border-b pb-3 align-bottom">Base</th>
                  <th colSpan={2} className="border-l text-center">Coefficient</th>
                  {kinds.map((k) => (
                    <th key={k} colSpan={2} className="border-l text-center">{LABEL[k] ?? k}</th>
                  ))}
                  <th rowSpan={2} className="w-[60px] border-b border-l pb-3" />
                </tr>
                <tr className="[&>th]:border-b [&>th]:bg-muted/40 [&>th]:px-2 [&>th]:pb-2 [&>th]:text-[11px] [&>th]:font-medium [&>th]:normal-case [&>th]:text-muted-foreground">
                  <th className="w-[130px] border-l">Coefficient interne</th>
                  <th className="w-[130px]">Coefficient Massar</th>
                  {kinds.map((k) => (
                    <Fragmented key={k} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.unites.map((u) => (
                  <UniteRows key={u.id} row={u} kinds={kinds} canWrite={canWrite} />
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Les colonnes d'évaluation viennent des types déclarés sur le niveau. Le coefficient interne
        est celui du bulletin de l'école ; le coefficient Massar est celui de l'export officiel —
        les confondre obligerait à choisir entre mentir à l'un ou à l'autre.
      </p>

      {adding && (
        <AffectationDialog
          available={data?.available ?? []}
          onClose={() => setAdding(false)}
          onPick={(uniteId) =>
            attach.mutate(
              { levelId: level.id, academicYearId: yearId, periodId: activePeriod, uniteId },
              {
                onSuccess: () => { toast.success('Unité affectée'); setAdding(false); },
                onError: (e) => toast.error(e.message || 'Échec'),
              }
            )}
        />
      )}

      {copying && (
        <CopieDialog
          periods={periods}
          current={activePeriod}
          levelId={level?.id}
          academicYearId={yearId}
          onClose={() => setCopying(false)}
        />
      )}
    </div>
  );
}

/** Les libellés des types, côté écran. Le serveur en est la source. */
const LABEL = {
  controle_continu: 'Contrôle Continu',
  activite_integree: 'Activité Intégrée',
  examen_local: 'Examen Local',
  examen_regional: 'Examen Régional',
  examen_national: 'Examen National',
};

/** Les deux sous-colonnes d'un type : le nombre d'épreuves et leur coefficient. */
function Fragmented() {
  return (
    <>
      <th className="w-[100px] border-l">Nombre</th>
      <th className="w-[100px]">Coef</th>
    </>
  );
}

function Etat({ titre, children }) {
  return (
    <Card>
      <CardContent className="space-y-1 py-10 text-center">
        <p className="text-sm font-medium">{titre}</p>
        <p className="mx-auto max-w-xl text-sm text-muted-foreground">{children}</p>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------- une unité -- */

/**
 * La ligne d'une unité, et son détail dépliable.
 *
 * Deux `<tr>` plutôt qu'un tableau imbriqué : le détail doit s'aligner sous la
 * ligne qui l'ouvre, et une carte flottante perdrait ce lien visuel dès qu'on
 * en ouvre deux.
 */
function UniteRows({ row, kinds, canWrite }) {
  const [open, setOpen] = useState(false);
  const save = useSaveUnite();
  const detach = useDetachUnite();

  const [form, setForm] = useState(null);
  useEffect(() => {
    setForm({
      base: row.base,
      coefInterne: row.coefInterne,
      coefMassar: row.coefMassar,
      evaluations: Object.fromEntries(row.evaluations.map((e) => [e.kind, { ...e }])),
    });
  }, [row]);
  if (!form) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setEval = (kind, field, v) =>
    setForm((f) => ({
      ...f,
      evaluations: { ...f.evaluations, [kind]: { ...f.evaluations[kind], [field]: v } },
    }));

  const dirty =
    Number(form.base) !== row.base
    || Number(form.coefInterne) !== row.coefInterne
    || Number(form.coefMassar) !== row.coefMassar
    || row.evaluations.some((e) => {
      const f = form.evaluations[e.kind];
      return !f || Number(f.nombre) !== e.nombre || Number(f.coef) !== e.coef;
    });

  const submit = () =>
    save.mutate(
      {
        id: row.id,
        base: Number(form.base),
        coefInterne: Number(form.coefInterne),
        coefMassar: Number(form.coefMassar),
        evaluations: kinds.map((k) => ({
          kind: k,
          nombre: Number(form.evaluations[k]?.nombre ?? 0),
          coef: Number(form.evaluations[k]?.coef ?? 1),
        })),
      },
      {
        onSuccess: () => toast.success('Unité enregistrée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  const supprimer = () => {
    if (!window.confirm(
      `Retirer « ${row.unite.labelFr} » de cette programmation ?\n\nSon détail par matière sera perdu.`
    )) return;
    detach.mutate(row.id, {
      onSuccess: () => toast.success('Unité retirée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <>
      <tr className="border-b hover:bg-muted/20">
        <td className="px-3 py-2.5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1.5 text-left font-medium"
          >
            {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
            <span dir={row.unite.isRtl ? 'rtl' : 'ltr'}>{row.unite.labelFr}</span>
          </button>
        </td>
        <td className="px-2 py-2.5">
          <Select className="h-9 w-full min-w-0" value={form.base} disabled={!canWrite}
            onChange={(e) => set('base', e.target.value)}>
            {[10, 20, 100].map((b) => <option key={b} value={b}>{b}</option>)}
          </Select>
        </td>
        <td className="border-l px-2 py-2.5">
          <Input className={NUM} type="number" step="0.5" min="0" value={form.coefInterne}
            disabled={!canWrite} onChange={(e) => set('coefInterne', e.target.value)} />
        </td>
        <td className="px-2 py-2.5">
          <Input className={NUM} type="number" step="0.5" min="0" value={form.coefMassar}
            disabled={!canWrite} onChange={(e) => set('coefMassar', e.target.value)} />
        </td>
        {kinds.map((k) => (
          <Fragment key={k}>
            <td className="border-l px-2 py-2.5">
              <Input className={NUM} type="number" min="0" value={form.evaluations[k]?.nombre ?? 0}
                disabled={!canWrite} onChange={(e) => setEval(k, 'nombre', e.target.value)} />
            </td>
            <td className="px-2 py-2.5">
              <Input className={NUM} type="number" step="0.5" min="0" value={form.evaluations[k]?.coef ?? 1}
                disabled={!canWrite} onChange={(e) => setEval(k, 'coef', e.target.value)} />
            </td>
          </Fragment>
        ))}
        <td className="border-l px-2 py-2.5 text-center">
          {canWrite && (
            <Button size="icon" variant={dirty ? 'default' : 'outline'} title="Enregistrer"
              disabled={!dirty || save.isPending} onClick={submit}>
              <Save className="h-4 w-4" />
            </Button>
          )}
        </td>
      </tr>

      {open && (
        <tr className="border-b bg-muted/20">
          <td colSpan={4 + kinds.length * 2 + 1} className="px-4 py-4">
            <MatieresPanel row={row} canWrite={canWrite} onDelete={supprimer} />
          </td>
        </tr>
      )}
    </>
  );
}

/* ---------------------------------------------- le détail par matière -- */

function MatieresPanel({ row, canWrite, onDelete }) {
  const reorder = useReorderMatieres();
  const [ordre, setOrdre] = useState(row.matieres.map((m) => m.id));
  useEffect(() => setOrdre(row.matieres.map((m) => m.id)), [row]);

  const byId = Object.fromEntries(row.matieres.map((m) => [m.id, m]));
  const ordreChange = ordre.join('|') !== row.matieres.map((m) => m.id).join('|');

  const move = (index, delta) => {
    const to = index + delta;
    if (to < 0 || to >= ordre.length) return;
    const next = [...ordre];
    [next[index], next[to]] = [next[to], next[index]];
    setOrdre(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          Matières de l'unité : <span className="font-semibold text-primary">{row.unite.labelFr}</span>
        </p>
        {canWrite && (
          <button type="button" onClick={onDelete} className="text-sm text-destructive underline">
            Supprimer l'unité
          </button>
        )}
      </div>

      {!row.matieres.length ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          Cette unité n'a aucune matière au référentiel. Créez-les depuis le menu Matières :
          elles apparaîtront ici à la prochaine affectation.
        </p>
      ) : (
        <>
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="[&>th]:border-b [&>th]:px-2 [&>th]:py-2 [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                <th className="text-left">Matière</th>
                <th className="w-[240px]">Coefficient interne à l'école</th>
                <th className="w-[240px]">Coefficient Massar</th>
                <th className="w-[100px]" />
              </tr>
            </thead>
            <tbody>
              {ordre.map((id, i) => (
                <MatiereRow
                  key={id}
                  matiere={byId[id]}
                  canWrite={canWrite}
                  onUp={() => move(i, -1)}
                  onDown={() => move(i, 1)}
                  first={i === 0}
                  last={i === ordre.length - 1}
                />
              ))}
            </tbody>
          </table>

          {canWrite && (
            <div className="flex items-center justify-between">
              {/* L'ordre s'enregistre à part : il n'appartient pas à une ligne
                  mais à la suite — monter une matière en descend une autre. */}
              <button
                type="button"
                disabled={!ordreChange || reorder.isPending}
                onClick={() => reorder.mutate(
                  { uniteId: row.id, ids: ordre },
                  {
                    onSuccess: () => toast.success('Ordre enregistré'),
                    onError: (e) => toast.error(e.message || 'Échec'),
                  }
                )}
                className="text-sm text-primary underline disabled:opacity-40 disabled:no-underline"
              >
                Enregistrer l'ordre
              </button>
              <span className="text-xs text-muted-foreground">
                Une matière désactivée garde sa valeur : elle ne pèse simplement pas dans la moyenne.
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MatiereRow({ matiere, canWrite, onUp, onDown, first, last }) {
  const save = useSaveMatiere();
  const [form, setForm] = useState(matiere);
  useEffect(() => setForm(matiere), [matiere]);

  const dirty =
    form.coefInterneActive !== matiere.coefInterneActive
    || Number(form.coefInterne) !== matiere.coefInterne
    || form.coefMassarActive !== matiere.coefMassarActive
    || Number(form.coefMassar) !== matiere.coefMassar;

  const submit = () =>
    save.mutate(
      {
        id: matiere.id,
        coefInterneActive: form.coefInterneActive,
        coefInterne: Number(form.coefInterne),
        coefMassarActive: form.coefMassarActive,
        coefMassar: Number(form.coefMassar),
      },
      {
        onSuccess: () => toast.success('Matière enregistrée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  const label = matiere.subject?.labelAr && !matiere.subject?.labelFr
    ? matiere.subject.labelAr
    : matiere.subject?.labelFr;

  return (
    <tr className="border-b last:border-0">
      <td className="px-2 py-2 font-medium">{label ?? '—'}</td>
      <td className="px-2 py-2">
        <CoefCell
          active={form.coefInterneActive}
          value={form.coefInterne}
          disabled={!canWrite}
          onToggle={(v) => setForm((f) => ({ ...f, coefInterneActive: v }))}
          onValue={(v) => setForm((f) => ({ ...f, coefInterne: v }))}
        />
      </td>
      <td className="px-2 py-2">
        <CoefCell
          active={form.coefMassarActive}
          value={form.coefMassar}
          disabled={!canWrite}
          onToggle={(v) => setForm((f) => ({ ...f, coefMassarActive: v }))}
          onValue={(v) => setForm((f) => ({ ...f, coefMassar: v }))}
        />
      </td>
      <td className="px-2 py-2">
        {canWrite && (
          <div className="flex items-center justify-end gap-0.5">
            <div className="flex flex-col">
              <button type="button" title="Monter" disabled={first} onClick={onUp}
                className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-25">
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" title="Descendre" disabled={last} onClick={onDown}
                className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-25">
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
            <Button size="icon" variant={dirty ? 'default' : 'outline'} title="Enregistrer"
              disabled={!dirty || save.isPending} onClick={submit}>
              <Save className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}

/**
 * Un interrupteur ET une valeur.
 *
 * Le champ reste visible quand l'interrupteur est éteint, mais grisé : masquer
 * la valeur ferait croire qu'elle est perdue, alors qu'elle attend simplement
 * qu'on réactive la matière.
 */
function CoefCell({ active, value, disabled, onToggle, onValue }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={active}
        disabled={disabled}
        onClick={() => onToggle(!active)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          active ? 'bg-green-500' : 'bg-zinc-300 dark:bg-zinc-600',
          disabled && 'cursor-not-allowed opacity-50'
        )}
      >
        <span className={cn(
          'inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform',
          active ? 'translate-x-4' : 'translate-x-0.5'
        )} />
      </button>
      <Input
        className={cn('h-9 w-24 text-center tabular-nums', !active && 'bg-muted/60 text-muted-foreground')}
        type="number"
        step="0.5"
        min="0"
        value={value}
        disabled={disabled || !active}
        onChange={(e) => onValue(e.target.value)}
      />
    </div>
  );
}

/* ------------------------------------------------------------ dialogues -- */

function AffectationDialog({ available, onClose, onPick }) {
  const [uniteId, setUniteId] = useState('');
  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Nouvelle affectation"
        description="Rattacher une unité d'enseignement à ce niveau et à cette période."
      />
      <div className="space-y-1">
        <Label className="text-xs">Unité</Label>
        <Select autoFocus value={uniteId} onChange={(e) => setUniteId(e.target.value)}>
          <option value="">Choisir…</option>
          {available.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
        </Select>
        <p className="pt-2 text-xs text-muted-foreground">
          Ses matières seront reprises du référentiel, désactivées : à vous de choisir lesquelles
          pèsent dans la moyenne.
        </p>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}><X className="h-4 w-4" /> Annuler</Button>
        <Button disabled={!uniteId} onClick={() => onPick(uniteId)}>
          <Plus className="h-4 w-4" /> Affecter
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function CopieDialog({ periods, current, levelId, academicYearId, onClose }) {
  const copy = useCopyPeriod();
  const autres = periods.filter((p) => p.id !== current);
  const [fromPeriodId, setFrom] = useState(autres[0]?.id ?? '');

  const submit = () =>
    copy.mutate(
      { levelId, academicYearId, fromPeriodId, toPeriodId: current },
      {
        onSuccess: () => { toast.success('Programmation recopiée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Copier une période"
        description="Reprendre la programmation d'une autre période sur celle affichée."
      />
      <div className="space-y-1">
        <Label className="text-xs">Copier depuis</Label>
        <Select value={fromPeriodId} onChange={(e) => setFrom(e.target.value)}>
          {autres.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </Select>
        <p className="pt-2 text-xs text-muted-foreground">
          La période affichée doit être vide : recopier par-dessus écraserait un travail déjà
          fait, et c'est un refus plutôt qu'une surprise.
        </p>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={copy.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!fromPeriodId || copy.isPending}>
          <Copy className="h-4 w-4" /> {copy.isPending ? 'Copie…' : 'Copier'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
