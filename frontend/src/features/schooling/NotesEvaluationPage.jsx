import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, Save, Search, Info, AlertTriangle, Users, Clock, Check, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { libelleEtat, libelleKind, moyenneEpreuve } from '@boti/core/evaluation';
import { useFeuilleNotes, useEnregistrerNotes } from './evaluation.api';

/**
 * La saisie des notes d'une épreuve.
 *
 * ------------------------------------------------------------------------
 * TROIS ÉTATS PAR ÉLÈVE, ET ILS NE SE CONFONDENT JAMAIS.
 * ------------------------------------------------------------------------
 *
 *   champ vide        → pas encore corrigé
 *   « Absent » coché  → il n'était pas là ; aucune note n'est attendue
 *   une note          → sa note
 *
 * Le compteur en tête dit donc « 12 corrigées sur 22 », et la moyenne ne porte
 * que sur les copies corrigées. Afficher une moyenne calculée sur trois copies
 * comme si c'était celle de la classe est l'erreur que ce compteur existe pour
 * empêcher.
 *
 * LA MOYENNE SE RECALCULE PENDANT LA SAISIE, avec la MÊME fonction que le
 * serveur : on voit la classe se dessiner en corrigeant, et le chiffre affiché
 * est exactement celui qui sera enregistré.
 */

const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

const initiales = (e) =>
  `${(e?.lastName ?? '?')[0] ?? ''}${(e?.firstName ?? '')[0] ?? ''}`.toUpperCase();

const ETAT = {
  proposed: { variant: 'warning', icone: Clock },
  validated: { variant: 'success', icone: Check },
  refused: { variant: 'muted', icone: XCircle },
};

/** La couleur d'une note sur son barème — verte au-dessus de la moyenne. */
const tonNote = (v, base) => {
  if (v == null || v === '') return 'bg-muted text-muted-foreground';
  const r = Number(v) / Number(base || 20);
  if (r >= 0.75) return 'bg-emerald-600 text-white';
  if (r >= 0.5) return 'bg-sky-600 text-white';
  if (r >= 0.25) return 'bg-amber-500 text-white';
  return 'bg-red-600 text-white';
};

export default function NotesEvaluationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('evaluation:write'));

  const { data, isLoading } = useFeuilleNotes(id);
  const enregistrer = useEnregistrerNotes();

  const [lignes, setLignes] = useState({});
  const [recherche, setRecherche] = useState('');

  const eleves = useMemo(() => data?.eleves ?? [], [data]);
  const base = data?.base ?? 20;
  const e = data?.evaluation;

  useEffect(() => {
    const depuis = {};
    for (const el of data?.eleves ?? []) {
      depuis[el.id] = {
        value: el.note?.value ?? '',
        absent: Boolean(el.note?.absent),
        appreciation: el.note?.appreciation ?? '',
      };
    }
    setLignes(depuis);
  }, [data]);

  // Recalculée pendant la saisie, avec la MÊME fonction que le serveur : le
  // chiffre affiché est exactement celui qui sera enregistré.
  const resume = useMemo(
    () => moyenneEpreuve(Object.values(lignes), { base }),
    [lignes, base]
  );

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return eleves;
    return eleves.filter((el) => `${el.lastName} ${el.firstName}`.toLowerCase().includes(q));
  }, [eleves, recherche]);

  const patch = (studentId, champ, valeur) =>
    setLignes((l) => ({ ...l, [studentId]: { ...l[studentId], [champ]: valeur } }));

  const basculerAbsent = (studentId) =>
    setLignes((l) => {
      const actuel = l[studentId] ?? {};
      const absent = !actuel.absent;
      // Cocher « absent » efface la note : la garder la ferait réapparaître au
      // moment où l'on décoche, et personne ne saurait d'où elle vient.
      return { ...l, [studentId]: { ...actuel, absent, value: absent ? '' : actuel.value } };
    });

  const soumettre = () =>
    enregistrer.mutate(
      {
        id,
        notes: Object.entries(lignes).map(([studentId, l]) => ({
          studentId,
          value: l.value === '' ? null : Number(l.value),
          absent: Boolean(l.absent),
          appreciation: l.appreciation?.trim() || null,
        })),
      },
      {
        onSuccess: (r) => toast.success(
          r?.resume?.notees
            ? `Notes enregistrées — ${r.resume.notees} corrigée${r.resume.notees > 1 ? 's' : ''}`
            : 'Notes enregistrées'
        ),
        onError: (err) => toast.error(err.message || 'Échec'),
      }
    );

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="h-32 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-96 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }
  if (!e) {
    return (
      <Card>
        <CardContent className="py-14 text-center text-sm text-muted-foreground">
          Évaluation introuvable.
        </CardContent>
      </Card>
    );
  }

  const style = ETAT[e.state] ?? ETAT.proposed;
  const Icone = style.icone;
  const bg = e.uniteColorBg || '#64748b';
  const restantes = (data?.attendus ?? 0) - resume.notees - resume.absents;

  return (
    <div className="space-y-4 pb-24">
      {/* ============================================ détails de l'évaluation */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="grid gap-0 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="p-5" style={{ background: bg, color: '#fff' }}>
            <button
              type="button"
              onClick={() => navigate('/evaluations')}
              className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-black/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Retour au planning
            </button>

            <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
              {libelleKind(e.kind)}{e.rang ? ` ${e.rang.rang}` : ''}
            </span>

            <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight">
              {e.classLabel}
            </h1>
            <div className="mt-2 space-y-0.5 text-sm opacity-95">
              <p><span className="opacity-80">Matière :</span> <strong>{e.subjectLabel ?? e.uniteLabel}</strong></p>
              <p><span className="opacity-80">Enseignant :</span> <strong>{e.teacherLabel ?? 'Non précisé'}</strong></p>
              <p><span className="opacity-80">Date :</span> <strong>{frDate(e.date)}</strong></p>
              {e.description && <p className="opacity-90">{e.description}</p>}
            </div>
          </div>

          {/* La moyenne, et surtout ce qu'elle vaut : sur combien de copies. */}
          <div className="flex min-w-[15rem] flex-col items-center justify-center gap-1 bg-card p-6 text-center">
            <Badge variant={style.variant}>
              <Icone className="h-3 w-3" /> {libelleEtat(e.state)}
            </Badge>
            <span className="text-5xl font-extrabold tabular-nums text-primary">
              {resume.moyenne == null ? '—' : resume.moyenne.toFixed(2)}
            </span>
            <span className="text-sm font-medium text-muted-foreground">
              Moyenne sur {base}
            </span>
            <span className="mt-1 text-xs text-muted-foreground tabular-nums">
              {resume.notees} corrigée{resume.notees > 1 ? 's' : ''} sur {data?.attendus ?? 0}
              {resume.absents > 0 && ` · ${resume.absents} absent${resume.absents > 1 ? 's' : ''}`}
            </span>
            {resume.notees > 0 && resume.min != null && (
              <span className="text-xs text-muted-foreground tabular-nums">
                de {resume.min} à {resume.max}
              </span>
            )}
          </div>
        </div>
      </Card>

      {e.state === 'refused' && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-start gap-2 p-4 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Cette évaluation a été refusée</strong> — elle n'a pas eu lieu, et ne peut
              pas être notée.{e.decisionNote && ` Motif : ${e.decisionNote}`}
            </span>
          </CardContent>
        </Card>
      )}

      {/* ==================================================== la feuille de notes */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Users className="h-4 w-4" /> Notes
        </h2>
        {eleves.length > 10 && (
          <div className="relative min-w-56 flex-1 md:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-10 pl-9" placeholder="Chercher un élève…" value={recherche}
              onChange={(ev) => setRecherche(ev.target.value)} />
          </div>
        )}
      </div>

      {!eleves.length ? (
        <Card>
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            Aucun élève affecté à cette classe — il n'y a personne à noter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtres.map((el, i) => {
            const l = lignes[el.id] ?? {};
            return (
              <div
                key={el.id}
                className={cn(
                  'flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 shadow-sm transition',
                  l.absent && 'border-amber-300 bg-amber-50/60'
                )}
              >
                <span className="w-6 shrink-0 text-center text-xs tabular-nums text-muted-foreground">
                  {i + 1}
                </span>
                <span className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  l.absent ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground'
                )}>
                  {initiales(el)}
                </span>

                <span className="min-w-[10rem] flex-1 truncate text-[15px] font-semibold">
                  {el.lastName} {el.firstName}
                </span>

                {/* LA NOTE, teintée par sa valeur : la classe se lit en
                    parcourant la colonne, sans lire un seul chiffre. */}
                <span className="flex shrink-0 items-center gap-1.5">
                  <Input
                    type="number"
                    step="0.25"
                    min="0"
                    max={base}
                    inputMode="decimal"
                    disabled={!canWrite || l.absent || e.state === 'refused'}
                    value={l.value ?? ''}
                    onChange={(ev) => patch(el.id, 'value', ev.target.value)}
                    className={cn(
                      'h-11 w-24 text-center text-base font-bold tabular-nums',
                      tonNote(l.value, base)
                    )}
                    placeholder="—"
                  />
                  <span className="text-xs text-muted-foreground">/ {base}</span>
                </span>

                {/* ABSENT : un interrupteur, pas une note à zéro. */}
                <button
                  type="button"
                  disabled={!canWrite || e.state === 'refused'}
                  onClick={() => basculerAbsent(el.id)}
                  className={cn(
                    'shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold transition',
                    l.absent
                      ? 'bg-amber-500 text-white'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70',
                    (!canWrite || e.state === 'refused') && 'cursor-not-allowed opacity-60'
                  )}
                >
                  Absent
                </button>

                <Input
                  className="min-w-[12rem] flex-1"
                  placeholder="Appréciation"
                  disabled={!canWrite || e.state === 'refused'}
                  value={l.appreciation ?? ''}
                  onChange={(ev) => patch(el.id, 'appreciation', ev.target.value)}
                />
              </div>
            );
          })}
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Un champ vide veut dire <strong>pas encore corrigé</strong> — ce n'est ni un zéro ni une
        absence. La moyenne ne porte que sur les copies corrigées, et le compteur dit combien
        manquent.
      </p>

      {/* La barre d'enregistrement, collée en bas : sur une classe de trente,
          le bouton serait hors de l'écran au moment où l'on finit de saisir. */}
      {canWrite && !!eleves.length && e.state !== 'refused' && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="secondary" className="px-3 py-1 text-sm">
                Moyenne {resume.moyenne == null ? '—' : resume.moyenne.toFixed(2)} / {base}
              </Badge>
              <span className="text-muted-foreground tabular-nums">
                {resume.notees} corrigée{resume.notees > 1 ? 's' : ''}
                {resume.absents > 0 && ` · ${resume.absents} absent${resume.absents > 1 ? 's' : ''}`}
                {restantes > 0 && (
                  <span className="font-medium text-amber-700"> · {restantes} restante
                    {restantes > 1 ? 's' : ''}</span>
                )}
              </span>
            </span>
            <Button size="lg" className="min-w-48" onClick={soumettre}
              disabled={enregistrer.isPending}>
              <Save className="h-4 w-4" />
              {enregistrer.isPending ? 'Enregistrement…' : 'Enregistrer les notes'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
