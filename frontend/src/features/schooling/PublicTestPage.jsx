import { useState } from 'react';
import { useParams } from 'react-router';
import { useQuery, useMutation } from '@tanstack/react-query';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

/**
 * PUBLIC test-taking page (no auth). The applicant opens /test/:token, answers
 * the multiple-choice questions (one or more answers per question), and submits
 * once. They only see a thank-you afterwards — the score is staff-only.
 */
export default function PublicTestPage() {
  const { token } = useParams();
  const [selected, setSelected] = useState({}); // questionId -> Set(optionId)
  const [done, setDone] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-test', token],
    queryFn: async () => (await api.get(`/public/test/${token}`)).test,
    retry: false,
  });

  const submit = useMutation({
    mutationFn: (answers) => api.post(`/public/test/${token}/submit`, { answers }),
    onSuccess: () => setDone(true),
  });

  const toggle = (qid, oid) =>
    setSelected((s) => {
      const set = new Set(s[qid] ?? []);
      set.has(oid) ? set.delete(oid) : set.add(oid);
      return { ...s, [qid]: set };
    });

  const onSubmit = () => {
    const answers = (data.questions || []).map((q) => ({
      questionId: q.id,
      selectedOptionIds: [...(selected[q.id] ?? [])],
    }));
    submit.mutate(answers);
  };

  const Shell = ({ children }) => (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-10">{children}</div>
  );

  if (isLoading) return <Shell><p className="text-center text-muted-foreground">Chargement…</p></Shell>;

  if (error) {
    return (
      <Shell>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <AlertTriangle className="h-10 w-10 text-amber-500" />
            <p className="font-medium">Test introuvable ou lien expiré</p>
            <p className="text-sm text-muted-foreground">Vérifiez le lien fourni par l'école.</p>
          </CardContent>
        </Card>
      </Shell>
    );
  }

  if (done || data.status === 'submitted') {
    return (
      <Shell>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <p className="text-lg font-semibold">Merci !</p>
            <p className="text-sm text-muted-foreground">
              Votre test a bien été enregistré. L'école vous contactera pour la suite.
            </p>
          </CardContent>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-5">
        <div className="text-center">
          <h1 className="text-xl font-semibold">{data.title}</h1>
          {data.applicant && (
            <p className="text-sm text-muted-foreground">
              {data.applicant}{data.level ? ` · ${data.level}` : ''}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Cochez la ou les bonne(s) réponse(s) pour chaque question.
          </p>
        </div>

        {data.questions.map((q, qi) => (
          <Card key={q.id}>
            <CardContent className="space-y-3 pt-5">
              <p className="font-medium">{qi + 1}. {q.text}</p>
              {q.note && <p className="text-sm text-muted-foreground">{q.note}</p>}
              <div className="space-y-2">
                {q.options.map((o) => {
                  const checked = (selected[q.id] ?? new Set()).has(o.id);
                  return (
                    <label key={o.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${checked ? 'border-primary bg-primary/5' : 'hover:bg-muted/30'}`}>
                      <input type="checkbox" checked={checked} onChange={() => toggle(q.id, o.id)} />
                      {o.text}
                    </label>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}

        <Button className="w-full" size="lg" onClick={onSubmit} disabled={submit.isPending}>
          {submit.isPending ? 'Envoi…' : 'Terminer et envoyer'}
        </Button>
        {submit.error && (
          <p className="text-center text-sm text-destructive">
            {submit.error.message || 'Échec de l’envoi'}
          </p>
        )}
      </div>
    </Shell>
  );
}
