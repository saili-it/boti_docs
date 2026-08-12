import { useState } from 'react';
import { useParams } from 'react-router';
import { useQuery, useMutation } from '@tanstack/react-query';
import { CheckCircle2, AlertTriangle, Check, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Le test passé par le CANDIDAT (page publique, sans compte).
 *
 * ------------------------------------------------------------------------
 * UN ENFANT, UN TÉLÉPHONE, ET UNE SEULE CHANCE D'ENVOYER.
 * ------------------------------------------------------------------------
 *
 * Chaque réponse est une cible de la largeur de l'écran, pas une case à cocher
 * de douze pixels : c'est souvent un parent qui tient le téléphone à côté de
 * l'enfant, et une case ratée fait cocher la ligne d'à côté.
 *
 * Le compteur « répondu / total » est COLLÉ EN BAS avec le bouton d'envoi. Une
 * question sautée en descendant ne se voit plus une fois dépassée ; savoir
 * qu'il en reste une avant d'appuyer sur « Terminer » est la seule protection
 * possible — l'envoi est définitif, et le score ne lui sera jamais montré.
 */

/** Le cadre commun aux quatre états de la page. */
function Shell({ children, avecBarre }) {
  return (
    <div className={cn(
      'mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-10',
      avecBarre && 'pb-28'
    )}>
      {children}
    </div>
  );
}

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
      if (set.has(oid)) set.delete(oid);
      else set.add(oid);
      return { ...s, [qid]: set };
    });

  const onSubmit = () => {
    const answers = (data.questions || []).map((q) => ({
      questionId: q.id,
      selectedOptionIds: [...(selected[q.id] ?? [])],
    }));
    submit.mutate(answers);
  };

  if (isLoading) {
    return (
      <Shell>
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-2xl bg-muted/60" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      </Shell>
    );
  }

  if (error) {
    return (
      <Shell>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500 text-white">
              <AlertTriangle className="h-7 w-7" />
            </span>
            <p className="text-lg font-bold">Test introuvable ou lien expiré</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Ce lien est personnel et à usage unique : il ne s'ouvre plus une fois le test envoyé.
              Vérifiez le lien fourni par l'école, ou demandez-lui de vous en renvoyer un.
            </p>
          </CardContent>
        </Card>
      </Shell>
    );
  }

  if (done || data.status === 'submitted') {
    return (
      <Shell>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-600 text-white">
              <CheckCircle2 className="h-9 w-9" />
            </span>
            <p className="text-xl font-bold">Merci !</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Votre test a bien été enregistré. L'école vous contactera pour la suite — il n'y a
              rien d'autre à faire, et le lien ne se rouvrira pas.
            </p>
          </CardContent>
        </Card>
      </Shell>
    );
  }

  const questions = data.questions ?? [];
  const repondues = questions.filter((q) => (selected[q.id]?.size ?? 0) > 0).length;
  const restantes = questions.length - repondues;

  return (
    <Shell avecBarre>
      <div className="space-y-4">
        {/* ==================================================== l'en-tête */}
        <Card className="overflow-hidden border-0 shadow-md">
          <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-center text-primary-foreground">
            <h1 className="text-2xl font-bold leading-tight tracking-tight">{data.title}</h1>
            {data.applicant && (
              <p className="mt-1.5 text-sm opacity-90">
                {data.applicant}{data.level ? ` · ${data.level}` : ''}
              </p>
            )}
            <p className="mt-2 text-xs opacity-80">
              Cochez la ou les bonne(s) réponse(s) pour chaque question. Une seule remise.
            </p>

            {questions.length > 0 && (
              <div className="mt-4 flex items-center gap-3">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${Math.round((repondues / questions.length) * 100)}%` }}
                  />
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums">
                  {repondues}/{questions.length}
                </span>
              </div>
            )}
          </div>
        </Card>

        {/* ==================================================== les questions */}
        {questions.map((q, qi) => {
          const choisies = selected[q.id] ?? new Set();
          return (
            <Card key={q.id} className={cn('border shadow-sm', !choisies.size && 'border-dashed')}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start gap-2.5">
                  <span className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums',
                    choisies.size ? 'bg-green-600 text-white' : 'bg-muted text-muted-foreground'
                  )}>
                    {choisies.size ? <Check className="h-4 w-4" strokeWidth={3} /> : qi + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">{q.text}</span>
                    {q.note && (
                      <span className="mt-1 block text-sm text-muted-foreground">{q.note}</span>
                    )}
                  </span>
                </div>

                <div className="space-y-2">
                  {/* La ligne entière est la cible, mais la commande reste une
                      vraie case à cocher : un lecteur d'écran doit entendre
                      « case à cocher », pas « bouton ». */}
                  {q.options.map((o) => {
                    const checked = choisies.has(o.id);
                    return (
                      <label
                        key={o.id}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[15px] transition',
                          checked
                            ? 'border-primary bg-primary font-semibold text-primary-foreground'
                            : 'border-border hover:bg-muted/40'
                        )}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={checked}
                          onChange={() => toggle(q.id, o.id)}
                        />
                        <span className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2',
                          checked ? 'border-white bg-white text-primary' : 'border-border text-transparent'
                        )}>
                          <Check className="h-4 w-4" strokeWidth={3} />
                        </span>
                        <span className="min-w-0">{o.text}</span>
                      </label>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* ------------------------------------------------- la barre d'envoi
          Collée en bas : sur dix questions, le bouton serait autrement hors de
          l'écran au moment où l'on finit de répondre, et le nombre de questions
          sautées ne se verrait nulle part. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3">
          <span className="text-sm">
            {restantes > 0 ? (
              <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
                {restantes} question{restantes > 1 ? 's' : ''} sans réponse
              </span>
            ) : (
              <span className="rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white">
                Toutes les questions sont répondues
              </span>
            )}
          </span>
          <Button className="min-w-52" size="lg" onClick={onSubmit} disabled={submit.isPending}>
            <Send className="h-4 w-4" />
            {submit.isPending ? 'Envoi…' : 'Terminer et envoyer'}
          </Button>
        </div>
        {submit.error && (
          <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-destructive">
            {submit.error.message || 'Échec de l’envoi'}
          </p>
        )}
      </div>
    </Shell>
  );
}
