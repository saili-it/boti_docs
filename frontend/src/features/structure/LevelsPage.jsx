import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Save, Trash2, GraduationCap, Check, X, ChevronUp, ChevronDown, Info,
  AlertTriangle, ArrowRight, ClipboardCheck, Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { levelsResource } from '@/lib/resources';
import { LEVEL_CYCLES } from './structure.schemas';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Gestion des niveaux d'enseignement.
 *
 * Édition EN LIGNE, un niveau à la fois : on relit toute la scolarité d'un
 * coup d'œil et on corrige celui qui cloche. Chaque niveau garde son propre
 * bouton d'enregistrement, et ne s'allume que s'il a changé.
 *
 * UNE FICHE PAR NIVEAU, PAS UNE LIGNE DE TABLEAU. Les neuf colonnes tenaient
 * sur 1180 px : sur un portable la dernière — celle qui enregistre — sortait
 * de l'écran, les cycles s'affichaient « Préscolair », et l'ensemble devenait
 * une grille de cases grises indistinctes. Une fiche se plie à la largeur
 * disponible, nomme chaque champ, et met l'enregistrement là où l'œil finit
 * sa lecture.
 *
 * L'ORDRE, lui, s'enregistre TOUT DE SUITE et pour la liste entière. Il n'est
 * pas une propriété d'un niveau mais de la suite : monter le CE2 descend le
 * CE1, et laisser ces deux changements en attente derrière deux boutons
 * séparés produirait un ordre à moitié appliqué.
 */

// Chaque cycle reçoit un accent, pour repérer les groupes d'un coup d'œil.
const CYCLE_STYLES = {
  Préscolaire: { bar: 'bg-pink-500', chip: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' },
  Primaire: { bar: 'bg-sky-500', chip: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  Collège: { bar: 'bg-violet-500', chip: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
  Lycée: { bar: 'bg-amber-500', chip: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
};
const cycleStyle = (c) => CYCLE_STYLES[c] || { bar: 'bg-muted-foreground/30', chip: 'bg-muted text-muted-foreground' };

let tmpId = 0;
const blankRow = () => ({
  _tmp: `new-${++tmpId}`,
  cycle: '', code: '', labelFr: '', labelAr: '',
  nextLevelId: '', evaluationKinds: [], admissionTestRequired: false, isActive: true,
});
const toRow = (l) => ({
  id: l.id,
  cycle: l.cycle ?? '', code: l.code ?? '', labelFr: l.labelFr ?? '', labelAr: l.labelAr ?? '',
  nextLevelId: l.nextLevel?.id ?? l.nextLevelId ?? '',
  evaluationKinds: l.evaluationKinds ?? [],
  admissionTestRequired: Boolean(l.admissionTestRequired),
  // Rendu par le serveur, JAMAIS édité ici : c'est un constat (« un
  // questionnaire actif existe-t-il ? »), pas un réglage. Il ne participe donc
  // pas à la détection des fiches modifiées.
  hasAdmissionTest: l.hasAdmissionTest,
  isActive: l.isActive !== false,
  order: l.order ?? 0,
});

/** Le vocabulaire vient du serveur : l'écran ne code pas en dur une liste ministérielle. */
function useEvaluationKinds() {
  return useQuery({
    queryKey: ['/levels', 'vocabulaires'],
    queryFn: () => api.get('/levels/vocabulaires'),
    staleTime: Infinity,
  });
}

/**
 * Réordonner : on envoie la liste COMPLÈTE, pas « monte d'un cran ».
 *
 * Deux clics rapides sur la flèche partiraient du même état et le second
 * annulerait le premier. Envoyer l'ordre entier rend l'opération idempotente.
 */
function useReorderLevels() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids) => api.put('/levels/reorder', { ids }),
    onSuccess: () => qc.invalidateQueries({ queryKey: levelsResource.queryKey }),
  });
}

export default function LevelsPage() {
  const canWrite = useAuthStore((s) => s.can('level:write'));
  const { data: levels, isLoading } = levelsResource.useList();
  const { data: vocab } = useEvaluationKinds();
  const create = levelsResource.useCreate();
  const update = levelsResource.useUpdate();
  const remove = levelsResource.useRemove();
  const reorder = useReorderLevels();

  const KINDS = vocab?.evaluationKinds ?? [];
  const kindLabel = (code) => KINDS.find((k) => k.code === code)?.label ?? code;

  const [rows, setRows] = useState([]);
  const [savingKey, setSavingKey] = useState(null);
  // La suppression demande confirmation : un niveau porte des classes, des
  // programmations et des bulletins, et rien ici ne le rendrait.
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    if (!levels) return;
    setRows((prev) => [...levels.map(toRow), ...prev.filter((r) => r._tmp)]);
  }, [levels]);

  const savedById = useMemo(
    () => Object.fromEntries((levels || []).map((l) => [l.id, toRow(l)])),
    [levels]
  );
  const levelOptions = useMemo(
    () => (levels || []).map((l) => ({ id: l.id, label: l.labelFr })),
    [levels]
  );

  const keyOf = (r) => r.id || r._tmp;
  const setField = (key, field, value) =>
    setRows((rs) => rs.map((r) => (keyOf(r) === key ? { ...r, [field]: value } : r)));
  const addRow = () => setRows((rs) => [...rs, blankRow()]);

  const isDirty = (r) => {
    if (r._tmp) return true;
    const s = savedById[r.id];
    if (!s) return true;
    return (
      r.cycle !== s.cycle || r.code !== s.code || r.labelFr !== s.labelFr
      || r.labelAr !== s.labelAr || r.nextLevelId !== s.nextLevelId
      || r.admissionTestRequired !== s.admissionTestRequired
      || r.isActive !== s.isActive
      // Comparaison par contenu ET par ordre : deux tableaux de mêmes éléments
      // dans un ordre différent affichent la même chose, et signaler « modifié »
      // pour ça userait le bouton pour rien.
      || [...r.evaluationKinds].sort().join('|') !== [...s.evaluationKinds].sort().join('|')
    );
  };

  const payload = (r, index) => ({
    cycle: r.cycle, code: r.code || null, labelFr: r.labelFr, labelAr: r.labelAr || null,
    order: r.order ?? index, nextLevelId: r.nextLevelId || null,
    evaluationKinds: r.evaluationKinds ?? [],
    admissionTestRequired: Boolean(r.admissionTestRequired),
    isActive: Boolean(r.isActive),
  });

  const saveRow = async (r, index) => {
    if (!r.cycle || !r.labelFr) return toast.error('Cycle et Titre sont requis');
    setSavingKey(keyOf(r));
    try {
      if (r.id) await update.mutateAsync({ id: r.id, ...payload(r, index) });
      else {
        await create.mutateAsync(payload(r, index));
        setRows((rs) => rs.filter((x) => x._tmp !== r._tmp));
      }
      toast.success('Niveau enregistré');
    } catch (e) {
      toast.error(e?.message || 'Échec');
    } finally {
      setSavingKey(null);
    }
  };

  // Une fiche jamais enregistrée n'existe que dans cet écran : la jeter ne
  // mérite pas une question.
  const askDelete = (r) => {
    if (r._tmp) return setRows((rs) => rs.filter((x) => x._tmp !== r._tmp));
    setPendingDelete(r);
  };

  const confirmDelete = async () => {
    const r = pendingDelete;
    if (!r) return;
    try {
      await remove.mutateAsync(r.id);
      toast.success('Niveau supprimé');
    } catch (e) {
      toast.error(e?.message || 'Suppression impossible');
    } finally {
      setPendingDelete(null);
    }
  };

  /**
   * Monter ou descendre un niveau.
   *
   * Les fiches non encore enregistrées ne participent pas : elles n'ont pas
   * d'identifiant, et les inclure ferait échouer la requête entière. Elles
   * restent affichées en bas jusqu'à leur enregistrement.
   */
  const move = (index, delta) => {
    const saved = rows.filter((r) => r.id);
    const from = saved.findIndex((r) => keyOf(r) === keyOf(rows[index]));
    const to = from + delta;
    if (from < 0 || to < 0 || to >= saved.length) return;

    const ids = saved.map((r) => r.id);
    [ids[from], ids[to]] = [ids[to], ids[from]];

    // Réordonner localement d'abord : sans ça, la fiche ne bouge qu'au retour
    // du serveur et l'on clique deux fois en croyant que rien ne s'est passé.
    const byId = Object.fromEntries(saved.map((r) => [r.id, r]));
    setRows([...ids.map((id) => byId[id]), ...rows.filter((r) => r._tmp)]);

    reorder.mutate(ids, {
      onError: (e) => toast.error(e?.message || 'Réordonnancement impossible'),
    });
  };

  const count = rows.filter((r) => !r._tmp).length;
  const savedCount = rows.filter((r) => r.id).length;
  // Le nombre de fiches en attente : sur un écran où chacune s'enregistre
  // séparément, partir avec une modification oubliée est l'accident le plus
  // facile à commettre — et le seul qui perde du travail.
  const enAttente = rows.filter((r) => isDirty(r)).length;

  return (
    <div className="space-y-5 pb-4">
      {/* ================================================= l'en-tête des niveaux */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <GraduationCap className="h-4 w-4" /> Structure pédagogique
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Niveaux d'enseignement
              </h1>
              <p className="mt-1.5 max-w-xl text-sm opacity-90">
                {isLoading ? (
                  'La scolarité, du préscolaire au lycée.'
                ) : (
                  <>
                    <strong className="text-base tabular-nums">{count}</strong> niveau
                    {count > 1 ? 'x' : ''} — une fiche par niveau, modifiable sur place.
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {enAttente > 0 && (
                <span className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-3.5 py-2 text-sm font-bold text-amber-950">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-amber-950/70" />
                  {enAttente} fiche{enAttente > 1 ? 's' : ''} non enregistrée{enAttente > 1 ? 's' : ''}
                </span>
              )}
              {canWrite && (
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-sm transition hover:-translate-y-px hover:shadow-md"
                >
                  <Plus className="h-4 w-4" strokeWidth={3} /> Ajouter un niveau
                </button>
              )}
            </div>
          </div>

          {/* Le parcours en une ligne : les quatre cycles et leur compte. C'est
              ce qu'on vient vérifier en premier, et il fallait auparavant
              compter les lignes du tableau une par une. */}
          {!isLoading && count > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {LEVEL_CYCLES.map((c) => {
                const n = rows.filter((r) => r.cycle === c).length;
                return (
                  <span
                    key={c}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold',
                      n ? 'bg-white/20' : 'bg-white/5 opacity-60'
                    )}
                  >
                    <span className={cn('h-2 w-2 rounded-full', cycleStyle(c).bar)} />
                    {c}
                    <span className="tabular-nums opacity-80">{n}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* ==================================================== les fiches niveau */}
      {isLoading && (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={`sk-${i}`} className="h-44 animate-pulse rounded-2xl bg-muted/50" />
          ))}
        </div>
      )}

      {!isLoading && rows.length === 0 && (
        <Card className="border-dashed">
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <div className="rounded-2xl bg-primary/10 p-4 text-primary">
              <GraduationCap className="h-8 w-8" />
            </div>
            <p className="text-lg font-bold">Aucun niveau d'enseignement</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Les niveaux portent tout le reste : une classe, une programmation et un bulletin s'y
              rattachent. Tant qu'il n'y en a aucun, aucune classe ne peut être créée.
            </p>
            {canWrite && (
              <Button className="mt-2" onClick={addRow}>
                <Plus className="h-4 w-4" /> Ajouter le premier niveau
              </Button>
            )}
          </div>
        </Card>
      )}

      <div className="space-y-3">
        {rows.map((r, i) => {
          const key = keyOf(r);
          const disabled = !canWrite;
          const dirty = isDirty(r);
          const cs = cycleStyle(r.cycle);
          const rang = rows.filter((x) => x.id).findIndex((x) => x.id === r.id);
          const saving = savingKey === key;
          // Un intertitre dès que le cycle change : la liste garde son ordre
          // global (les flèches en dépendent) et se lit quand même par groupes.
          const showHeader = i === 0 || rows[i - 1].cycle !== r.cycle;

          return (
            <Fragment key={key}>
              {showHeader && (
                <div className="flex items-center gap-2.5 px-1 pt-3 first:pt-0">
                  <span className={cn('h-2.5 w-2.5 rounded-full', cs.bar)} />
                  <h2 className="text-sm font-bold tracking-tight">
                    {r.cycle || 'Nouveau niveau'}
                  </h2>
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums', cs.chip)}>
                    {rows.filter((x) => x.cycle === r.cycle).length}
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>
              )}

              <div
                className={cn(
                  'group relative overflow-hidden rounded-2xl border bg-card shadow-sm transition-all',
                  dirty
                    // Une fiche modifiée s'entoure d'ambre, de la même couleur
                    // que le compteur du bandeau : le bouton d'enregistrement
                    // seul se remarquait trop tard.
                    ? 'border-amber-300 ring-2 ring-amber-200 dark:border-amber-500/40 dark:ring-amber-500/15'
                    : 'border-border/70 hover:border-border hover:shadow-md',
                  !r.isActive && 'opacity-70'
                )}
              >
                <span className={cn('absolute inset-y-0 left-0 w-1.5', cs.bar)} />

                <div className="space-y-3 p-3.5 pl-5 sm:pl-6">
                  {/* ---------------------------------- identité : rang, code, titres */}
                  <div className="flex flex-wrap items-center gap-3">
                    {canWrite && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <div className="flex flex-col">
                          {/* Les flèches ne servent qu'aux fiches enregistrées :
                              une fiche sans identifiant ferait échouer la
                              requête d'ordre en entier. */}
                          <button
                            type="button"
                            title="Monter"
                            disabled={!r.id || rang <= 0 || reorder.isPending}
                            onClick={() => move(i, -1)}
                            className="rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-20"
                          >
                            <ChevronUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Descendre"
                            disabled={!r.id || rang < 0 || rang >= savedCount - 1 || reorder.isPending}
                            onClick={() => move(i, 1)}
                            className="rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-20"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>
                        </div>
                        <span className="w-5 text-center text-xs font-bold tabular-nums text-muted-foreground">
                          {rang >= 0 ? rang + 1 : '—'}
                        </span>
                      </div>
                    )}

                    <Input
                      className="h-11 w-[5.5rem] shrink-0 text-center font-mono text-sm font-bold uppercase"
                      placeholder="CODE"
                      value={r.code}
                      disabled={disabled}
                      title="Code court du niveau"
                      onChange={(e) => setField(key, 'code', e.target.value)}
                    />
                    <Input
                      className="h-11 min-w-[11rem] flex-[2] text-base font-semibold"
                      placeholder="Nom du niveau"
                      value={r.labelFr}
                      disabled={disabled}
                      onChange={(e) => setField(key, 'labelFr', e.target.value)}
                    />
                    <Input
                      className="h-11 min-w-[9rem] flex-1 text-right text-base"
                      dir="rtl"
                      placeholder="بالعربية"
                      value={r.labelAr}
                      disabled={disabled}
                      onChange={(e) => setField(key, 'labelAr', e.target.value)}
                    />

                    <SwitchRow
                      checked={r.isActive}
                      disabled={disabled}
                      onChange={(v) => setField(key, 'isActive', v)}
                      label={r.isActive ? 'Actif' : 'Inactif'}
                      className="ml-auto"
                    />
                  </div>

                  {/* -------------------------------------------- les réglages du niveau */}
                  <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Field label="Cycle">
                      <Select
                        className="h-10 w-full"
                        value={r.cycle}
                        disabled={disabled}
                        onChange={(e) => setField(key, 'cycle', e.target.value)}
                      >
                        <option value="">Choisir un cycle…</option>
                        {LEVEL_CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </Select>
                    </Field>

                    {/* Niveau supérieur — une seule valeur : c'est le niveau vers
                        lequel l'élève passe, et une promotion ne se dédouble pas. */}
                    <Field label="Passe vers" hint="Le niveau suivant, à la promotion">
                      <ChipField
                        chips={r.nextLevelId
                          ? [{ code: r.nextLevelId, label: levelOptions.find((o) => o.id === r.nextLevelId)?.label ?? '—' }]
                          : []}
                        options={levelOptions
                          .filter((o) => o.id !== r.id && o.id !== r.nextLevelId)
                          .map((o) => ({ code: o.id, label: o.label }))}
                        placeholder="Choisir le niveau suivant…"
                        placeholderWhenSet="Remplacer par…"
                        icon={ArrowRight}
                        tone="sky"
                        disabled={disabled}
                        onAdd={(code) => setField(key, 'nextLevelId', code)}
                        onRemove={() => setField(key, 'nextLevelId', '')}
                      />
                    </Field>

                    {/* Types d'évaluation — plusieurs par niveau : un CE1 fait du
                        contrôle continu ET de l'activité intégrée. */}
                    <Field label="Types d'évaluation">
                      <ChipField
                        chips={r.evaluationKinds.map((c) => ({ code: c, label: kindLabel(c) }))}
                        options={KINDS.filter((k) => !r.evaluationKinds.includes(k.code))}
                        placeholder="Ajouter un type…"
                        icon={ClipboardCheck}
                        tone="indigo"
                        disabled={disabled}
                        onAdd={(code) => setField(key, 'evaluationKinds', [...r.evaluationKinds, code])}
                        onRemove={(code) =>
                          setField(key, 'evaluationKinds', r.evaluationKinds.filter((c) => c !== code))}
                      />
                    </Field>

                    <Field label="Admission">
                      <div className="space-y-1.5">
                        <SwitchRow
                          checked={r.admissionTestRequired}
                          disabled={disabled}
                          onChange={(v) => setField(key, 'admissionTestRequired', v)}
                          label="Test obligatoire"
                        />
                        {/* EXIGÉ MAIS INTROUVABLE. Le bouton commande l'attribution
                            du test ; sans questionnaire actif il n'attribue rien, et
                            personne ne le saurait avant la première inscription. */}
                        {r.admissionTestRequired && r.hasAdmissionTest === false && (
                          <Link
                            to="/settings/tests"
                            className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition-colors hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-300"
                            title="Aucun questionnaire actif : aucun candidat ne passera de test à ce niveau."
                          >
                            <AlertTriangle className="h-3 w-3" /> Aucun questionnaire actif
                          </Link>
                        )}
                      </div>
                    </Field>
                  </div>

                  {/* ------------------------------------------------ enregistrer / jeter */}
                  {canWrite && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                      <p className="text-xs font-medium">
                        {r._tmp ? (
                          <span className="inline-flex items-center gap-1.5 text-primary">
                            <Sparkles className="h-3.5 w-3.5" /> Nouveau niveau — pas encore enregistré
                          </span>
                        ) : dirty ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                            <span className="h-2 w-2 rounded-full bg-amber-500" /> Modifications non enregistrées
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Check className="h-3.5 w-3.5 text-green-600" /> À jour
                          </span>
                        )}
                      </p>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => askDelete(r)}
                        >
                          <Trash2 className="h-4 w-4" /> {r._tmp ? 'Annuler' : 'Supprimer'}
                        </Button>
                        <Button size="sm" disabled={!dirty || saving} onClick={() => saveRow(r, i)}>
                          <Save className="h-4 w-4" />
                          {saving ? 'Enregistrement…' : 'Enregistrer'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>

      {/* Ajouter depuis le BAS de la liste : c'est là que finit la lecture, et
          c'est là qu'atterrit la nouvelle fiche. */}
      {!isLoading && rows.length > 0 && canWrite && (
        <button
          type="button"
          onClick={addRow}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border py-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
        >
          <Plus className="h-4 w-4" strokeWidth={3} /> Ajouter un niveau
        </button>
      )}

      <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Les flèches réordonnent la liste et s'appliquent tout de suite — l'ordre n'appartient pas à
        un niveau mais à la suite. Le reste attend le bouton « Enregistrer » de sa fiche.
      </p>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Supprimer « ${pendingDelete?.labelFr || 'ce niveau'} » ?`}
        message="Les classes, programmations et bulletins rattachés à ce niveau en dépendent. Cette action est définitive."
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

/** Un champ nommé : le libellé au-dessus, en petit, pour que rien ne se devine. */
function Field({ label, hint, children }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground" title={hint}>
        {label}
      </p>
      {children}
    </div>
  );
}

const CHIP_TONES = {
  sky: 'bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/25',
  indigo: 'bg-indigo-100 text-indigo-800 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/25',
};

/**
 * Des puces que l'on retire d'une croix, et une liste pour en ajouter.
 *
 * Une liste déroulante native plutôt qu'un menu maison : elle se navigue au
 * clavier, s'ouvre correctement sur mobile, et ne se retrouve jamais coupée par
 * le bord de la fiche — trois choses qu'un composant sur mesure fait mal avant
 * d'être fini.
 *
 * Les puces sont EN TEINTE CLAIRE, pas en aplat marine : sur une fiche qui en
 * porte déjà plusieurs sortes, des pastilles sombres se lisaient comme des
 * boutons, et l'on cherchait sur quoi cliquer.
 */
function ChipField({
  chips, options, placeholder, placeholderWhenSet, disabled, onAdd, onRemove,
  icon: Icon, tone = 'sky',
}) {
  return (
    <div className="space-y-1.5">
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span
              key={c.code}
              className={cn(
                'inline-flex max-w-full items-center gap-1.5 rounded-full py-1 pl-2.5 text-xs font-semibold ring-1 ring-inset',
                disabled ? 'pr-2.5' : 'pr-1.5',
                CHIP_TONES[tone] || CHIP_TONES.sky
              )}
            >
              {Icon && <Icon className="h-3 w-3 shrink-0 opacity-70" />}
              <span className="truncate">{c.label}</span>
              {!disabled && (
                <button
                  type="button"
                  title="Retirer"
                  onClick={() => onRemove(c.code)}
                  className="shrink-0 rounded-full p-0.5 opacity-60 transition hover:bg-black/10 hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {!disabled && options.length > 0 && (
        <Select
          className="h-9 w-full min-w-0 text-xs"
          value=""
          onChange={(e) => e.target.value && onAdd(e.target.value)}
        >
          {/* Une puce déjà posée là où il n'en tient qu'une : la liste ne
              complète plus, elle remplace — et le dire évite de croire qu'on
              va se retrouver avec deux. */}
          <option value="">
            {chips.length > 0 && placeholderWhenSet ? placeholderWhenSet : placeholder}
          </option>
          {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </Select>
      )}
      {chips.length === 0 && (disabled || options.length === 0) && (
        <p className="py-1 text-xs text-muted-foreground">—</p>
      )}
    </div>
  );
}

/**
 * L'interrupteur, avec son mot à côté et le tout cliquable.
 *
 * Un interrupteur nu de 36 px se rate au doigt et ne dit pas ce qu'il commande ;
 * ici l'étiquette fait partie de la cible, et l'état se lit sans le décoder à
 * la couleur seule.
 */
function SwitchRow({ checked, onChange, disabled, label, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
        checked
          ? 'border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400'
          : 'border-border bg-muted/40 text-muted-foreground',
        disabled ? 'cursor-not-allowed opacity-60' : 'hover:brightness-95',
        className
      )}
    >
      <span
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-green-500' : 'bg-zinc-300 dark:bg-zinc-600'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-4' : 'translate-x-0.5'
          )}
        />
      </span>
      {label}
    </button>
  );
}
