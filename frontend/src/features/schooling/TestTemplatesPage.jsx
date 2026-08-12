import { useMemo, useState } from 'react';
import {
  Plus, Trash2, Pencil, FileQuestion, AlertTriangle, Lock, ListChecks,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogHeader } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { levelsResource, testTemplatesResource } from '@/lib/resources';
import { toast } from '@/stores/toast.store';

const emptyOption = () => ({ text: '', isCorrect: false });
const emptyQuestion = () => ({ text: '', note: '', points: 1, options: [emptyOption(), emptyOption()] });

/**
 * Le constructeur de test — un questionnaire pour UN niveau.
 *
 * Les bonnes réponses sont marquées en vert plein sur la ligne elle-même : une
 * simple case cochée se perd dans une liste de six réponses, et un test dont on
 * a oublié de cocher la bonne réponse n'échoue qu'au moment où un candidat le
 * passe. La validation le refuse aussi, mais l'œil doit le voir avant.
 */
function TestBuilder({ template, levels, usedLevelIds, onClose }) {
  const isEdit = Boolean(template);
  const create = testTemplatesResource.useCreate();
  const update = testTemplatesResource.useUpdate();
  const locked = isEdit && (template._count?.attempts ?? 0) > 0;

  const [levelId, setLevelId] = useState(template?.level?.id ?? template?.levelId ?? '');
  const [title, setTitle] = useState(template?.title ?? '');
  const [isActive, setIsActive] = useState(template?.isActive ?? true);
  const [questions, setQuestions] = useState(() =>
    isEdit
      ? template.questions.map((q) => ({
          text: q.text, note: q.note ?? '', points: q.points,
          options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
        }))
      : [emptyQuestion()]
  );

  const availableLevels = useMemo(
    () => (levels || []).filter((l) => isEdit || !usedLevelIds.has(l.id)),
    [levels, usedLevelIds, isEdit]
  );

  const setQ = (qi, patch) =>
    setQuestions((qs) => qs.map((q, i) => (i === qi ? { ...q, ...patch } : q)));
  const setOpt = (qi, oi, patch) =>
    setQuestions((qs) =>
      qs.map((q, i) =>
        i === qi ? { ...q, options: q.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) } : q
      )
    );
  const addQuestion = () => setQuestions((qs) => [...qs, emptyQuestion()]);
  const removeQuestion = (qi) => setQuestions((qs) => qs.filter((_, i) => i !== qi));
  const addOption = (qi) =>
    setQuestions((qs) => qs.map((q, i) => (i === qi ? { ...q, options: [...q.options, emptyOption()] } : q)));
  const removeOption = (qi, oi) =>
    setQuestions((qs) =>
      qs.map((q, i) => (i === qi ? { ...q, options: q.options.filter((_, j) => j !== oi) } : q))
    );

  const validate = () => {
    if (!levelId) return 'Choisissez un niveau';
    if (!title.trim()) return 'Titre requis';
    if (!questions.length) return 'Au moins une question';
    for (const [qi, q] of questions.entries()) {
      if (!q.text.trim()) return `Question ${qi + 1} : énoncé requis`;
      if (q.options.length < 2) return `Question ${qi + 1} : au moins 2 réponses`;
      if (q.options.some((o) => !o.text.trim())) return `Question ${qi + 1} : réponses non vides`;
      if (!q.options.some((o) => o.isCorrect)) return `Question ${qi + 1} : au moins une bonne réponse`;
    }
    return null;
  };

  const submit = () => {
    const err = validate();
    if (err) return toast.error(err);
    const payload = {
      title: title.trim(),
      isActive,
      questions: questions.map((q) => ({
        text: q.text.trim(),
        note: q.note?.trim() || null,
        points: Number(q.points) || 1,
        options: q.options.map((o) => ({ text: o.text.trim(), isCorrect: Boolean(o.isCorrect) })),
      })),
    };
    const opts = {
      onSuccess: () => { toast.success(isEdit ? 'Test mis à jour' : 'Test créé'); onClose(); },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isEdit) update.mutate({ id: template.id, ...payload }, opts);
    else create.mutate({ levelId, ...payload }, opts);
  };

  const busy = create.isPending || update.isPending;

  return (
    <Dialog open onClose={onClose} className="max-w-3xl">
      <DialogHeader title={isEdit ? 'Modifier le test' : 'Nouveau test'} />
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label>Niveau *</Label>
            <Select className="h-11" value={levelId} onChange={(e) => setLevelId(e.target.value)} disabled={isEdit}>
              <option value="">— Choisir —</option>
              {availableLevels.map((l) => <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>)}
            </Select>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Titre *</Label>
            <Input className="h-11" value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Test d'admission CP" />
          </div>
        </div>

        {/* Un seul test par niveau : sans niveau libre, il n'y a rien à créer. */}
        {!isEdit && !availableLevels.length && (
          <p className="rounded-xl bg-amber-500 px-3.5 py-2.5 text-sm font-semibold text-white">
            Tous les niveaux ont déjà un test. Modifiez celui du niveau visé plutôt que d'en créer
            un second — un niveau n'en porte qu'un.
          </p>
        )}

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Actif (assigné automatiquement aux nouvelles inscriptions de ce niveau)
        </label>

        {locked && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Ce test a déjà été passé — les questions ne sont plus modifiables, sinon les copies
              déjà corrigées ne voudraient plus rien dire. Le titre et l'état restent modifiables.
            </span>
          </div>
        )}

        <div className="space-y-3">
          {questions.map((q, qi) => {
            const sansBonneReponse = !q.options.some((o) => o.isCorrect);
            return (
              <Card key={qi} className="border shadow-sm">
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start gap-2">
                    <span className="mt-6 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold tabular-nums text-primary-foreground">
                      {qi + 1}
                    </span>
                    <div className="min-w-48 flex-1 space-y-1">
                      <Label>Énoncé *</Label>
                      <Input className="h-11" value={q.text}
                        onChange={(e) => setQ(qi, { text: e.target.value })} disabled={locked} />
                    </div>
                    <div className="w-24 space-y-1">
                      <Label>Points</Label>
                      <Input className="h-11 text-center tabular-nums" type="number" min="0.5" step="0.5"
                        value={q.points}
                        onChange={(e) => setQ(qi, { points: e.target.value })} disabled={locked} />
                    </div>
                    {questions.length > 1 && !locked && (
                      <Button variant="ghost" size="icon" className="mt-6" title="Retirer la question"
                        onClick={() => removeQuestion(qi)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>

                  <Input value={q.note} onChange={(e) => setQ(qi, { note: e.target.value })}
                    placeholder="Note / consigne (optionnel)" disabled={locked} />

                  <div className="space-y-2">
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      Cochez la ou les bonne(s) réponse(s). Le score est tout-ou-rien par question.
                      {sansBonneReponse && (
                        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          Aucune bonne réponse
                        </span>
                      )}
                    </p>
                    {/* La case reste une vraie case à cocher — la ligne entière
                        ne l'est pas : cliquer dans le champ de texte pour
                        corriger une faute ne doit pas changer la correction. */}
                    {q.options.map((o, oi) => (
                      <div
                        key={oi}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors',
                          o.isCorrect ? 'border-green-600 bg-green-50' : 'border-border'
                        )}
                      >
                        <input type="checkbox"
                          className="h-5 w-5 shrink-0 cursor-pointer accent-green-600"
                          checked={o.isCorrect}
                          onChange={(e) => setOpt(qi, oi, { isCorrect: e.target.checked })}
                          disabled={locked} title="Bonne réponse" />
                        <Input value={o.text} onChange={(e) => setOpt(qi, oi, { text: e.target.value })}
                          placeholder={`Réponse ${oi + 1}`} disabled={locked} />
                        {q.options.length > 2 && !locked && (
                          <Button variant="ghost" size="icon" title="Retirer la réponse"
                            onClick={() => removeOption(qi, oi)}>
                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {!locked && (
                      <Button variant="outline" size="sm" onClick={() => addOption(qi)}>
                        <Plus className="h-3 w-3" /> Réponse
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {!locked && (
            <Button variant="outline" onClick={addQuestion}>
              <Plus className="h-4 w-4" /> Ajouter une question
            </Button>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Annuler</Button>
          <Button onClick={submit} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Gestion des tests — un questionnaire d'admission par niveau.
 *
 * Ce que l'écran doit faire voir : LE NIVEAU QUI N'EN A PAS. Un test est
 * assigné automatiquement aux nouvelles inscriptions de son niveau ; un niveau
 * sans test laisse donc passer les candidats sans rien leur demander, et c'est
 * un silence, pas une erreur. On le compte en tête et on le nomme en bas.
 */
export default function TestTemplatesPage() {
  const { data: levels } = levelsResource.useList();
  const { data: templates } = testTemplatesResource.useList();
  const remove = testTemplatesResource.useRemove();
  const [editing, setEditing] = useState(null); // template | 'new' | null

  const usedLevelIds = useMemo(
    () => new Set((templates || []).map((t) => t.level?.id ?? t.levelId)),
    [templates]
  );

  const sansTest = useMemo(
    () => (levels || []).filter((l) => !usedLevelIds.has(l.id)),
    [levels, usedLevelIds]
  );
  const nbNiveaux = (levels || []).length;

  const del = (t) => {
    if (!confirm(`Supprimer le test « ${t.title} » ?`)) return;
    remove.mutate(t.id, {
      onSuccess: () => toast.success('Test supprimé'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <FileQuestion className="h-4 w-4" /> Admission
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Tests d'admission
              </h1>
              <p className="mt-1.5 max-w-3xl text-sm opacity-90">
                {sansTest.length > 0 ? (
                  <>
                    <strong className="text-base tabular-nums">{sansTest.length}</strong> niveau
                    {sansTest.length > 1 ? 'x' : ''} sans test sur {nbNiveaux} — leurs candidats
                    s'inscrivent sans rien passer
                  </>
                ) : (
                  <>
                    Un test par niveau, assigné automatiquement à chaque nouvelle inscription du
                    niveau.
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setEditing('new')}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-primary transition hover:bg-white/90"
            >
              <Plus className="h-4 w-4" /> Nouveau test
            </button>
          </div>

          {nbNiveaux > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.round(((nbNiveaux - sansTest.length) / nbNiveaux) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {nbNiveaux - sansTest.length}/{nbNiveaux}
              </span>
            </div>
          )}
        </div>
      </Card>

      {!templates?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <FileQuestion className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucun test défini</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Sans test, une préinscription se termine sur le dossier : rien n'est demandé au
              candidat, et rien n'est à corriger. Créez-en un pour le niveau qui en a besoin.
            </p>
            <Button variant="outline" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> Nouveau test
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {templates.map((t) => (
            <Card
              key={t.id}
              className={cn(
                'border shadow-sm transition hover:-translate-y-0.5 hover:shadow-md',
                !t.isActive && 'opacity-70'
              )}
            >
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-bold">{t.title}</span>
                    {t.isActive ? (
                      <span className="rounded-full bg-green-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        Actif
                      </span>
                    ) : (
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                        Inactif
                      </span>
                    )}
                  </div>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{t.level?.labelFr}</span>
                    <span className="flex items-center gap-1">
                      <ListChecks className="h-3.5 w-3.5" />
                      <span className="tabular-nums">{t.questions?.length ?? 0}</span> question
                      {(t.questions?.length ?? 0) > 1 ? 's' : ''}
                    </span>
                    <span className="tabular-nums">
                      · {t._count?.attempts ?? 0} passage{(t._count?.attempts ?? 0) > 1 ? 's' : ''}
                    </span>
                  </p>
                  {!t.isActive && (
                    <p className="text-xs text-muted-foreground">
                      N'est plus assigné aux nouvelles inscriptions de ce niveau.
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon" onClick={() => setEditing(t)} title="Modifier">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => del(t)} title="Supprimer">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Nommer les niveaux découverts : « 3 niveaux sans test » fait chercher
          lesquels, et la liste est courte. */}
      {!!templates?.length && sansTest.length > 0 && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
            <span className="flex min-w-0 items-start gap-2">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>
                <strong>Sans test : {sansTest.map((l) => l.labelFr).join(', ')}.</strong> Les
                candidats de ces niveaux s'inscrivent sans rien passer.
              </span>
            </span>
          </CardContent>
        </Card>
      )}

      {editing && (
        <TestBuilder
          template={editing === 'new' ? null : editing}
          levels={levels}
          usedLevelIds={usedLevelIds}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
