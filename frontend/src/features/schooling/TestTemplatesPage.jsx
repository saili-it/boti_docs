import { useMemo, useState } from 'react';
import { Plus, Trash2, Pencil, FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogHeader } from '@/components/ui/dialog';
import { levelsResource, testTemplatesResource } from '@/lib/resources';
import { toast } from '@/stores/toast.store';
import { cn } from '@/lib/utils';

const emptyOption = () => ({ text: '', isCorrect: false });
const emptyQuestion = () => ({ text: '', note: '', points: 1, options: [emptyOption(), emptyOption()] });

/** The quiz builder dialog (create or edit a test for one niveau). */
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
    <Dialog open onClose={onClose} className="max-h-[90vh] max-w-3xl overflow-y-auto">
      <DialogHeader title={isEdit ? 'Modifier le test' : 'Nouveau test'} />
      <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <Label>Niveau *</Label>
              <Select value={levelId} onChange={(e) => setLevelId(e.target.value)} disabled={isEdit}>
                <option value="">— Choisir —</option>
                {availableLevels.map((l) => <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>)}
              </Select>
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label>Titre *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Test d'admission CP" />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Actif (assigné automatiquement aux nouvelles inscriptions de ce niveau)
          </label>

          {locked && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Ce test a déjà été passé — les questions ne sont plus modifiables. Vous pouvez changer le titre / l'état.
            </div>
          )}

          <div className="space-y-3">
            {questions.map((q, qi) => (
              <Card key={qi}>
                <CardContent className="space-y-3 pt-4">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 space-y-1">
                      <Label>Question {qi + 1} *</Label>
                      <Input value={q.text} onChange={(e) => setQ(qi, { text: e.target.value })} disabled={locked} />
                    </div>
                    <div className="w-20 space-y-1">
                      <Label>Points</Label>
                      <Input type="number" min="0.5" step="0.5" value={q.points}
                        onChange={(e) => setQ(qi, { points: e.target.value })} disabled={locked} />
                    </div>
                    {questions.length > 1 && !locked && (
                      <Button variant="ghost" size="icon" className="mt-6" onClick={() => removeQuestion(qi)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                  <Input value={q.note} onChange={(e) => setQ(qi, { note: e.target.value })}
                    placeholder="Note / consigne (optionnel)" disabled={locked} />

                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Cochez la ou les bonne(s) réponse(s). Le score est tout-ou-rien par question.
                    </p>
                    {q.options.map((o, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <input type="checkbox" checked={o.isCorrect}
                          onChange={(e) => setOpt(qi, oi, { isCorrect: e.target.checked })} disabled={locked}
                          title="Bonne réponse" />
                        <Input value={o.text} onChange={(e) => setOpt(qi, oi, { text: e.target.value })}
                          placeholder={`Réponse ${oi + 1}`} disabled={locked} />
                        {q.options.length > 2 && !locked && (
                          <Button variant="ghost" size="icon" onClick={() => removeOption(qi, oi)}>
                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {!locked && (
                      <Button variant="outline" size="sm" onClick={() => addOption(qi)}>
                        <Plus className="mr-1 h-3 w-3" /> Réponse
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {!locked && (
              <Button variant="outline" onClick={addQuestion}>
                <Plus className="mr-1 h-4 w-4" /> Ajouter une question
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

/** Gestion des tests — one admission quiz per niveau. */
export default function TestTemplatesPage() {
  const { data: levels } = levelsResource.useList();
  const { data: templates } = testTemplatesResource.useList();
  const remove = testTemplatesResource.useRemove();
  const [editing, setEditing] = useState(null); // template | 'new' | null

  const usedLevelIds = useMemo(
    () => new Set((templates || []).map((t) => t.level?.id ?? t.levelId)),
    [templates]
  );

  const del = (t) => {
    if (!confirm(`Supprimer le test « ${t.title} » ?`)) return;
    remove.mutate(t.id, {
      onSuccess: () => toast.success('Test supprimé'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Gestion des tests</h1>
          <p className="text-sm text-muted-foreground">
            Un test d'admission par niveau. Assigné automatiquement à chaque nouvelle inscription du niveau.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus className="mr-1 h-4 w-4" /> Nouveau test
        </Button>
      </div>

      {!templates?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <FileQuestion className="h-8 w-8" />
            <p>Aucun test défini. Créez-en un pour un niveau.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {templates.map((t) => (
            <Card key={t.id}>
              <CardContent className="flex items-start justify-between gap-3 pt-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{t.title}</span>
                    {t.isActive ? <Badge variant="secondary">Actif</Badge> : <Badge>Inactif</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t.level?.labelFr} · {t.questions?.length ?? 0} question(s) · {t._count?.attempts ?? 0} passage(s)
                  </p>
                </div>
                <div className="flex gap-1">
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
