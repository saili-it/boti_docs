import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Save, Trash2, GraduationCap, Check, X, ChevronUp, ChevronDown, Info,
  AlertTriangle,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { levelsResource } from '@/lib/resources';
import { LEVEL_CYCLES } from './structure.schemas';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Gestion des niveaux d'enseignement.
 *
 * Édition EN LIGNE, une ligne à la fois : on relit toute la scolarité d'un
 * coup d'œil et on corrige la ligne qui cloche. Chaque ligne garde son propre
 * bouton d'enregistrement, et ne s'allume que si elle a changé.
 *
 * L'ORDRE, lui, s'enregistre TOUT DE SUITE et pour la liste entière. Il n'est
 * pas une propriété de la ligne mais de la suite : monter le CE2 descend le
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
const cycleStyle = (c) => CYCLE_STYLES[c] || { bar: 'bg-muted-foreground/40', chip: 'bg-muted text-muted-foreground' };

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
  // pas à la détection des lignes modifiées.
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

  const deleteRow = async (r) => {
    if (r._tmp) return setRows((rs) => rs.filter((x) => x._tmp !== r._tmp));
    try {
      await remove.mutateAsync(r.id);
      toast.success('Niveau supprimé');
    } catch (e) {
      toast.error(e?.message || 'Suppression impossible');
    }
  };

  /**
   * Monter ou descendre une ligne.
   *
   * Les lignes non encore enregistrées ne participent pas : elles n'ont pas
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

    // Réordonner localement d'abord : sans ça, la ligne ne bouge qu'au retour
    // du serveur et l'on clique deux fois en croyant que rien ne s'est passé.
    const byId = Object.fromEntries(saved.map((r) => [r.id, r]));
    setRows([...ids.map((id) => byId[id]), ...rows.filter((r) => r._tmp)]);

    reorder.mutate(ids, {
      onError: (e) => toast.error(e?.message || 'Réordonnancement impossible'),
    });
  };

  const count = rows.filter((r) => !r._tmp).length;
  const savedCount = rows.filter((r) => r.id).length;
  // Le nombre de lignes en attente : sur un tableau où chaque ligne s'enregistre
  // séparément, quitter l'écran avec une modification oubliée est l'accident le
  // plus facile à commettre — et le seul qui perde du travail.
  const enAttente = rows.filter((r) => isDirty(r)).length;

  return (
    <div className="space-y-5">
      {/* ================================================= l'en-tête des niveaux */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <GraduationCap className="h-4 w-4" /> Structure pédagogique
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Niveaux d'enseignement
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {isLoading ? (
                  'La scolarité, du préscolaire au lycée.'
                ) : (
                  <>
                    <strong className="text-base tabular-nums">{count}</strong> niveau
                    {count > 1 ? 'x' : ''} — modifiables sur place, enregistrement par ligne.
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {enAttente > 0 && (
                <span className="rounded-2xl bg-amber-500 px-3.5 py-2 text-sm font-bold text-white">
                  {enAttente} ligne{enAttente > 1 ? 's' : ''} non enregistrée{enAttente > 1 ? 's' : ''}
                </span>
              )}
              {canWrite && (
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-sm transition hover:bg-white/90"
                >
                  <Plus className="h-4 w-4" strokeWidth={3} /> Ajouter un niveau
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden border-border/60 shadow-sm">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[1180px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="[&>th]:border-b [&>th]:bg-muted/60 [&>th]:px-2 [&>th]:py-3 [&>th]:text-left [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                <th className="w-[150px] pl-3">Cycle</th>
                <th className="w-[80px]">Code</th>
                <th className="w-[180px]">Titre</th>
                <th className="w-[150px]">Titre arabe</th>
                <th className="w-[180px]">Niveaux supérieurs</th>
                <th className="w-[220px]">Type d'évaluation</th>
                <th className="w-[130px] text-center">Test admission</th>
                <th className="w-[70px] text-center">Active</th>
                <th className="w-[130px] text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {/* Des squelettes plutôt que « Chargement… » : la ligne garde sa
                  hauteur, et le tableau ne saute pas quand les données arrivent. */}
              {isLoading && [0, 1, 2, 3, 4].map((i) => (
                <tr key={`sk-${i}`} className="border-b">
                  <td colSpan={9} className="px-3 py-3">
                    <div className="h-9 animate-pulse rounded-lg bg-muted/60" />
                  </td>
                </tr>
              ))}
              {!isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={9}>
                    <div className="flex flex-col items-center gap-2.5 py-16 text-center">
                      <GraduationCap className="h-10 w-10 opacity-40" />
                      <p className="text-base font-semibold">Aucun niveau d'enseignement</p>
                      <p className="max-w-lg text-sm text-muted-foreground">
                        Les niveaux portent tout le reste : une classe, une programmation et un
                        bulletin s'y rattachent. Tant qu'il n'y en a aucun, aucune classe ne peut
                        être créée.
                      </p>
                      {canWrite && (
                        <Button variant="outline" size="sm" className="mt-1" onClick={addRow}>
                          <Plus className="h-4 w-4" /> Ajouter le premier niveau
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {rows.map((r, i) => {
                const key = keyOf(r);
                const disabled = !canWrite;
                const dirty = isDirty(r);
                const cs = cycleStyle(r.cycle);
                const rang = rows.filter((x) => x.id).findIndex((x) => x.id === r.id);
                return (
                  <tr
                    key={key}
                    className={cn(
                      'group border-b align-top transition-colors hover:bg-muted/30',
                      // Une ligne modifiée se voit en APLAT, de la même couleur
                      // que le compteur du bandeau : le bouton d'enregistrement
                      // seul, en bout de ligne de 1180px, se remarque trop tard.
                      dirty && 'bg-amber-50 hover:bg-amber-100'
                    )}
                  >
                    <td className="py-2.5 pl-3 pr-2">
                      <div className="flex items-center gap-2">
                        <span className={cn('h-11 w-1.5 shrink-0 rounded-full', cs.bar)} />
                        <Select className="h-11 w-full min-w-0" value={r.cycle} disabled={disabled}
                          onChange={(e) => setField(key, 'cycle', e.target.value)}>
                          <option value="">Cycle…</option>
                          {LEVEL_CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </Select>
                      </div>
                    </td>
                    <td className="px-2 py-2.5">
                      <Input className="h-11 w-full min-w-0 font-mono" placeholder="—" value={r.code} disabled={disabled}
                        onChange={(e) => setField(key, 'code', e.target.value)} />
                    </td>
                    <td className="px-2 py-2.5">
                      <Input className="h-11 w-full min-w-0 font-medium" placeholder="Titre" value={r.labelFr} disabled={disabled}
                        onChange={(e) => setField(key, 'labelFr', e.target.value)} />
                    </td>
                    <td className="px-2 py-2.5">
                      <Input className="h-11 w-full min-w-0 text-right" dir="rtl" placeholder="بالعربية" value={r.labelAr} disabled={disabled}
                        onChange={(e) => setField(key, 'labelAr', e.target.value)} />
                    </td>

                    {/* Niveau supérieur — une seule valeur, montrée comme une
                        puce : c'est le niveau vers lequel l'élève passe, et une
                        promotion ne se dédouble pas. */}
                    <td className="px-2 py-2.5">
                      <ChipField
                        chips={r.nextLevelId
                          ? [{ code: r.nextLevelId, label: levelOptions.find((o) => o.id === r.nextLevelId)?.label ?? '—' }]
                          : []}
                        options={levelOptions
                          .filter((o) => o.id !== r.id && o.id !== r.nextLevelId)
                          .map((o) => ({ code: o.id, label: o.label }))}
                        placeholder="Choisir…"
                        disabled={disabled}
                        onAdd={(code) => setField(key, 'nextLevelId', code)}
                        onRemove={() => setField(key, 'nextLevelId', '')}
                      />
                    </td>

                    {/* Types d'évaluation — plusieurs par niveau : un CE1 fait du
                        contrôle continu ET de l'activité intégrée. */}
                    <td className="px-2 py-2.5">
                      <ChipField
                        chips={r.evaluationKinds.map((c) => ({ code: c, label: kindLabel(c) }))}
                        options={KINDS.filter((k) => !r.evaluationKinds.includes(k.code))}
                        placeholder="Ajouter…"
                        disabled={disabled}
                        onAdd={(code) => setField(key, 'evaluationKinds', [...r.evaluationKinds, code])}
                        onRemove={(code) =>
                          setField(key, 'evaluationKinds', r.evaluationKinds.filter((c) => c !== code))}
                      />
                    </td>

                    <td className="px-2 py-2.5">
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex items-center gap-2">
                          <Toggle
                            checked={r.admissionTestRequired}
                            disabled={disabled}
                            onChange={(v) => setField(key, 'admissionTestRequired', v)}
                          />
                          <span className="text-xs text-muted-foreground">Test obligatoire</span>
                        </div>
                        {/* EXIGÉ MAIS INTROUVABLE. Le bouton commande désormais
                            l'attribution du test ; sans questionnaire actif il
                            n'attribue rien, et personne ne le saurait avant la
                            première inscription de septembre. */}
                        {r.admissionTestRequired && r.hasAdmissionTest === false && (
                          <Link
                            to="/settings/tests"
                            className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-amber-600"
                            title="Aucun questionnaire actif : aucun candidat ne passera de test à ce niveau."
                          >
                            <AlertTriangle className="h-3 w-3" /> aucun questionnaire
                          </Link>
                        )}
                      </div>
                    </td>

                    <td className="px-2 py-2.5">
                      <div className="flex justify-center">
                        <Toggle checked={r.isActive} disabled={disabled}
                          onChange={(v) => setField(key, 'isActive', v)} />
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      {canWrite && (
                        <div className="flex items-center justify-center gap-0.5">
                          {/* Les flèches ne servent qu'aux lignes enregistrées :
                              une ligne sans identifiant ferait échouer la
                              requête d'ordre en entier. */}
                          <div className="flex flex-col">
                            <button
                              type="button"
                              title="Monter"
                              disabled={!r.id || rang <= 0 || reorder.isPending}
                              onClick={() => move(i, -1)}
                              className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-25"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Descendre"
                              disabled={!r.id || rang < 0 || rang >= savedCount - 1 || reorder.isPending}
                              onClick={() => move(i, 1)}
                              className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-25"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <Button
                            size="icon"
                            variant={dirty ? 'default' : 'outline'}
                            title={dirty ? 'Enregistrer' : 'Enregistré'}
                            disabled={savingKey === key}
                            onClick={() => saveRow(r, i)}
                          >
                            {dirty ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                          </Button>
                          {/* Visible, mais en retrait. Cachée jusqu'au survol,
                              elle n'existait pas au doigt : sur tablette rien ne
                              survole, et la suppression devenait introuvable. */}
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Supprimer"
                            className="text-muted-foreground opacity-50 transition-opacity hover:text-destructive group-hover:opacity-100"
                            onClick={() => deleteRow(r)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>Cycles :</span>
        {LEVEL_CYCLES.map((c) => (
          <span key={c} className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-full', cycleStyle(c).bar)} />
            {c}
          </span>
        ))}
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Les flèches réordonnent la liste et s'appliquent tout de suite — l'ordre n'appartient pas à
        une ligne mais à la suite. Le reste attend le bouton d'enregistrement de sa ligne.
      </p>
    </div>
  );
}

/**
 * Des puces que l'on retire d'une croix, et une liste pour en ajouter.
 *
 * Une liste déroulante native plutôt qu'un menu maison : elle se navigue au
 * clavier, s'ouvre correctement sur mobile, et ne se retrouve jamais coupée par
 * le bord d'une cellule de tableau — trois choses qu'un composant sur mesure
 * fait mal avant d'être fini.
 */
function ChipField({ chips, options, placeholder, disabled, onAdd, onRemove }) {
  return (
    <div className="space-y-1">
      {chips.map((c) => (
        <span
          key={c.code}
          className="mr-1 inline-flex max-w-full items-center gap-1 rounded bg-[#1e2a5a] px-2 py-1 text-xs font-medium text-white"
        >
          <span className="truncate">{c.label}</span>
          {!disabled && (
            <button
              type="button"
              title="Retirer"
              onClick={() => onRemove(c.code)}
              className="shrink-0 opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </span>
      ))}
      {!disabled && options.length > 0 && (
        <Select
          className="h-9 w-full min-w-0 text-xs"
          value=""
          onChange={(e) => e.target.value && onAdd(e.target.value)}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </Select>
      )}
    </div>
  );
}

/** L'interrupteur vert de l'écran de référence. */
function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
        checked ? 'bg-green-500' : 'bg-zinc-300 dark:bg-zinc-600',
        disabled && 'cursor-not-allowed opacity-50'
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform',
          checked ? 'translate-x-4' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}
