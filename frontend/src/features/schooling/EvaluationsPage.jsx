import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList, Plus, AlertTriangle, CheckCircle2, XCircle, Clock, Info,
  CalendarDays, Trash2, Pencil, X, Save, Gavel, ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { libelleEtat, libelleKind } from '@boti/core/evaluation';
import PerimetreNote from '@/components/PerimetreNote';
import { useAffectationApercu, useAffectationClasse } from './affectation-prof.api';
import FileValidationEvaluations from './FileValidationEvaluations';
import GrilleEvaluations from './GrilleEvaluations';
import {
  useEvaluationVocabulaires, useEvaluations, useVerifierEvaluation,
  useCreerEvaluation, useMajEvaluation, useDeciderEvaluation,
  useSupprimerEvaluation, useRegleEvaluations, useSetRegleEvaluations,
} from './evaluation.api';

/**
 * Le planning des évaluations.
 *
 * ------------------------------------------------------------------------
 * UN CALENDRIER DE CLASSE, PAS UNE FILE D'ATTENTE.
 * ------------------------------------------------------------------------
 *
 * C'est le choix qui décide de l'utilité de l'écran. Le danger n'est pas qu'un
 * professeur invente un contrôle — c'est que la classe en subisse trois le même
 * mardi. Approuver des demandes une par une, dans une liste, produit exactement
 * ça : chacune est raisonnable, l'ensemble ne l'est pas.
 *
 * Le valideur voit donc la SEMAINE de la classe, avec ce qui est déjà posé, et
 * les épreuves en attente au milieu. Le conflit se voit avant qu'on décide.
 *
 * Le professeur, lui, est averti PENDANT la saisie : l'écran interroge le
 * serveur à chaque changement de date et affiche les mêmes signaux que le
 * valideur verra. Découvrir le conflit après l'envoi ferait déclarer d'abord et
 * réfléchir ensuite.
 */

const JOURS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');
const jourDe = (iso) => {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  return JOURS[d.getUTCDay() === 0 ? 7 : d.getUTCDay()] ?? '';
};
const dans = (iso, jours) =>
  new Date(new Date(`${iso}T00:00:00Z`).getTime() + jours * 86400000).toISOString().slice(0, 10);

const ETAT_STYLE = {
  proposed: { variant: 'warning', icone: Clock },
  validated: { variant: 'success', icone: CheckCircle2 },
  refused: { variant: 'muted', icone: XCircle },
};

const encre = (bg) => {
  const h = String(bg ?? '').replace('#', '');
  if (h.length !== 6) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#ffffff';
};

export default function EvaluationsPage() {
  const canWrite = useAuthStore((s) => s.can('evaluation:write'));
  const canValidate = useAuthStore((s) => s.can('evaluation:planValidate'));

  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  // Les classes visibles : l'aperçu d'affectation les rend déjà filtrées par
  // le périmètre, donc un enseignant n'y voit que les siennes.
  const { data: apercu } = useAffectationApercu(yearId ? { academicYearId: yearId } : undefined);
  const classes = apercu?.classes ?? [];
  const [classId, setClassId] = useState('');
  const active = classes.find((c) => c.id === classId) ?? classes[0];

  const [from, setFrom] = useState(dans(aujourdhui(), -7));
  const [to, setTo] = useState(dans(aujourdhui(), 60));
  const [edite, setEdite] = useState(null); // 'new' | l'évaluation
  // DEUX POINTS DE VUE sur la même donnée, et il faut les deux : le calendrier
  // d'une classe montre la journée qu'aucun enseignant ne voit depuis sa
  // matière ; la file montre tout ce qui attend, toutes classes confondues.
  // Le valideur travaille dans la seconde, le professeur dans le premier.
  const [onglet, setOnglet] = useState('grille');
  // Le créneau qu'on vient remplir depuis la grille : type et rang connus, il
  // ne reste que la date à choisir. Sans lui, planifier « CC 3 » obligerait à
  // se rappeler quel type on visait.
  const [creneau, setCreneau] = useState(null);

  const { data, isLoading } = useEvaluations(
    yearId && active ? { academicYearId: yearId, classId: active.id, from, to } : undefined
  );
  // Ce qui attend une décision, TOUTES classes confondues : le responsable veut
  // savoir ce qui l'attend en tout, pas seulement sur la classe affichée.
  const { data: attente } = useEvaluations(
    yearId ? { academicYearId: yearId, state: 'proposed' } : undefined
  );
  const enAttenteTotal = (attente?.evaluations ?? []).length;
  const evaluations = data?.evaluations ?? [];
  const enAttente = evaluations.filter((e) => e.state === 'proposed');

  return (
    <div className="space-y-4">
      {/* ---------------------------------------------------------- l'en-tête */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <ClipboardList className="h-5 w-5" /> Planning des évaluations
          </h1>
          <p className="text-sm text-muted-foreground">
            La programmation dit combien d'épreuves ; ici on dit quand.
            {enAttente.length > 0 && (
              <span className="ml-1 font-medium text-amber-700">
                {enAttente.length} en attente de validation.
              </span>
            )}
          </p>
        </div>

        <div className={cn(
          'flex flex-wrap items-end gap-2',
          onglet !== 'planning' && 'hidden'
        )}>
          <div className="space-y-1">
            <Label className="text-[11px]">Classe</Label>
            <Select
              className="h-9 w-auto min-w-40"
              value={active?.id ?? ''}
              onChange={(e) => setClassId(e.target.value)}
            >
              {classes.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Du</Label>
            <Input type="date" className="h-9 w-auto" value={from}
              onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Au</Label>
            <Input type="date" className="h-9 w-auto" value={to}
              onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Année</Label>
            <Select className="h-9 w-auto min-w-28" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          {canWrite && active && (
            <Button onClick={() => setEdite('new')}>
              <Plus className="h-4 w-4" /> Déclarer une évaluation
            </Button>
          )}
        </div>
      </div>

      <div className="flex w-fit flex-wrap gap-1 rounded-2xl bg-muted/60 p-1">
        {[
          { key: 'grille', label: 'Programmation' },
          ...(canValidate ? [{ key: 'file', label: 'À valider' }] : []),
          { key: 'planning', label: 'Calendrier' },
        ].map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => setOnglet(o.key)}
            className={cn(
              'rounded-xl px-3.5 py-2 text-sm font-medium transition',
              onglet === o.key
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      {onglet === 'grille' ? (
        <GrilleEvaluations
          academicYearId={yearId}
          classId={active?.id}
          classes={classes}
          canWrite={canWrite}
          years={years}
          yearId={yearId}
          onChoisirAnnee={setAcademicYearId}
          enAttente={enAttenteTotal}
          onVoirFile={() => setOnglet('file')}
          onChoisirClasse={setClassId}
          onPlanifier={({ uniteId, subjectId, creneaux }) => {
            setCreneau({
              uniteId, subjectId: subjectId ?? null,
              kind: creneaux[0]?.kind, rang: creneaux[0]?.rang,
            });
            setEdite('new');
          }}
          onOuvrir={(e) => setEdite(e)}
        />
      ) : onglet === 'file' && canValidate ? (
        <FileValidationEvaluations academicYearId={yearId} />
      ) : (
      <>
      <PerimetreNote quoi="les évaluations de vos classes" />

      {canValidate && <BarreRegle />}

      {/* -------------------------------------------- le calendrier de classe */}
      {!active ? (
        <Card>
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            Aucune classe à afficher.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted/60" />)}
        </div>
      ) : !evaluations.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-14 text-center text-sm text-muted-foreground">
            <CalendarDays className="h-8 w-8 opacity-40" />
            <p>Aucune évaluation sur cette période pour {active.displayName}.</p>
          </CardContent>
        </Card>
      ) : (
        <Calendrier
          evaluations={evaluations}
          canValidate={canValidate}
          canWrite={canWrite}
          onEditer={setEdite}
        />
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Une évaluation n'est <strong>annoncée qu'une fois validée</strong>. Déplacer une date
        déjà validée la renvoie en attente : ce qui avait été approuvé, c'était une date.
      </p>
      </>
      )}

      {edite && (
        <DialogEvaluation
          evaluation={edite === 'new' ? null : edite}
          creneau={edite === 'new' ? creneau : null}
          classe={active}
          academicYearId={yearId}
          onClose={() => { setEdite(null); setCreneau(null); }}
        />
      )}
    </div>
  );
}

/* ============================================== la règle de l'établissement */

function BarreRegle() {
  const { data } = useRegleEvaluations();
  const save = useSetRegleEvaluations();
  const [jour, setJour] = useState('');
  const [semaine, setSemaine] = useState('');

  useEffect(() => {
    setJour(data?.maxParJour == null ? '' : String(data.maxParJour));
    setSemaine(data?.maxParSemaine == null ? '' : String(data.maxParSemaine));
  }, [data]);

  // Enregistrée au FLOU, sans bouton : c'est un réglage, pas un formulaire.
  const enregistrer = () => {
    const j = jour === '' ? null : Number(jour);
    const s = semaine === '' ? null : Number(semaine);
    if (j === (data?.maxParJour ?? null) && s === (data?.maxParSemaine ?? null)) return;
    save.mutate({ maxParJour: j, maxParSemaine: s }, {
      onSuccess: () => toast.success('Charge maximale enregistrée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <Card className="bg-muted/30">
      <CardContent className="flex flex-wrap items-end gap-4 p-3.5">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4" /> Charge maximale d'une classe
        </span>
        <div className="space-y-1">
          <Label className="text-[11px]">Par jour</Label>
          <Input type="number" min="1" max="10" className="h-9 w-24" placeholder="—"
            value={jour} onChange={(e) => setJour(e.target.value)} onBlur={enregistrer} />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Par semaine</Label>
          <Input type="number" min="1" max="40" className="h-9 w-24" placeholder="—"
            value={semaine} onChange={(e) => setSemaine(e.target.value)} onBlur={enregistrer} />
        </div>
        <p className="min-w-56 flex-1 text-xs text-muted-foreground">
          Vide = aucune limite déclarée. Le dépassement est <strong>signalé</strong>, jamais
          refusé : un examen national tombe le jour qu'il tombe.
        </p>
      </CardContent>
    </Card>
  );
}

/* ================================================ le calendrier, par journée */

function Calendrier({ evaluations, canValidate, canWrite, onEditer }) {
  // Groupées par JOUR : c'est le seul regroupement depuis lequel « trois le
  // même mardi » se voit. Par matière, chacune paraîtrait raisonnable.
  const parJour = useMemo(() => {
    const m = new Map();
    for (const e of evaluations) {
      if (!m.has(e.date)) m.set(e.date, []);
      m.get(e.date).push(e);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [evaluations]);

  return (
    <div className="space-y-2.5">
      {parJour.map(([date, duJour]) => {
        const vivantes = duJour.filter((e) => e.state !== 'refused');
        const charge = vivantes.length;
        return (
          <div
            key={date}
            className={cn(
              'overflow-hidden rounded-2xl border bg-card shadow-sm',
              charge > 1 && 'border-amber-300'
            )}
          >
            <div className={cn(
              'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2',
              charge > 1 ? 'bg-amber-50' : 'bg-muted/30'
            )}>
              <span className="text-sm font-semibold">
                {jourDe(date)} {frDate(date)}
              </span>
              {charge > 1 && (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {charge} évaluations pour cette classe le même jour
                </span>
              )}
            </div>

            <div className="divide-y">
              {duJour.map((e) => (
                <LigneEvaluation
                  key={e.id}
                  evaluation={e}
                  canValidate={canValidate}
                  canWrite={canWrite}
                  onEditer={() => onEditer(e)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LigneEvaluation({ evaluation: e, canValidate, canWrite, onEditer }) {
  const decider = useDeciderEvaluation();
  const supprimer = useSupprimerEvaluation();
  const [refus, setRefus] = useState(false);
  const style = ETAT_STYLE[e.state] ?? ETAT_STYLE.proposed;
  const Icone = style.icone;
  const bg = e.uniteColorBg || '#64748b';

  const valider = () =>
    decider.mutate({ id: e.id, state: 'validated' }, {
      onSuccess: () => toast.success('Évaluation annoncée'),
      onError: (err) => toast.error(err.message || 'Échec'),
    });

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="w-1.5 shrink-0 self-stretch rounded-full" style={{ background: bg }} />

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ background: bg, color: encre(bg) }}
          >
            {e.uniteLabel}
          </span>
          <span className="truncate text-[15px] font-semibold">{e.title}</span>
          {e.rang && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {e.rang.rang}/{e.rang.total}
            </span>
          )}
        </span>
        <span className="mt-1 block truncate text-xs text-muted-foreground">
          {/* DEUX personnes, et elles ne se confondent pas : celle qui fait
              passer l'épreuve, et celle qui l'a saisie. Quand elles coïncident
              — le cas courant — on n'écrit le nom qu'une fois. */}
          {e.teacherLabel ?? 'Enseignant non précisé'}
          {e.createdByLabel && e.createdByLabel !== e.teacherLabel
            && ` · déclarée par ${e.createdByLabel}`}
          {e.startTime && ` · ${e.startTime}`}
          {e.description && ` · ${e.description}`}
          {e.state === 'refused' && e.decisionNote && (
            <span className="text-destructive"> · Refusée : {e.decisionNote}</span>
          )}
        </span>
      </span>

      <Badge variant={style.variant} className="shrink-0">
        <Icone className="h-3 w-3" /> {libelleEtat(e.state)}
      </Badge>

      <span className="flex shrink-0 gap-1.5">
        {canValidate && e.state === 'proposed' && (
          <>
            <Button size="sm" variant="outline" onClick={() => setRefus(true)}>
              <XCircle className="h-3.5 w-3.5" /> Refuser
            </Button>
            <Button size="sm" onClick={valider} disabled={decider.isPending}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Valider
            </Button>
          </>
        )}
        {canWrite && (
          <>
            <Button size="sm" variant="ghost" title="Modifier" onClick={onEditer}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              title="Supprimer"
              onClick={() => {
                if (!window.confirm(`Supprimer « ${e.title} » ?`)) return;
                supprimer.mutate(e.id, {
                  onSuccess: () => toast.success('Évaluation supprimée'),
                  onError: (err) => toast.error(err.message || 'Échec'),
                });
              }}
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </>
        )}
      </span>

      {refus && (
        <DialogRefus
          evaluation={e}
          onClose={() => setRefus(false)}
          onValider={(note) =>
            decider.mutate({ id: e.id, state: 'refused', note }, {
              onSuccess: () => { toast.success('Évaluation refusée'); setRefus(false); },
              onError: (err) => toast.error(err.message || 'Échec'),
            })}
        />
      )}
    </div>
  );
}

function DialogRefus({ evaluation, onClose, onValider }) {
  const [note, setNote] = useState('');
  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Refuser cette évaluation"
        description={`${evaluation.uniteLabel} · ${frDate(evaluation.date)}`}
      />
      <div className="space-y-1">
        <Label className="text-xs">Motif</Label>
        <Input value={note} onChange={(e) => setNote(e.target.value)}
          placeholder="Trop proche du contrôle de mathématiques" />
      </div>
      <p className="mt-3 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        Le refus n'efface rien : l'évaluation reste au planning, marquée refusée, avec son motif.
        « Pourquoi mon contrôle n'a-t-il pas été annoncé » se pose des semaines plus tard.
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Annuler</Button>
        <Button variant="destructive" onClick={() => onValider(note.trim() || null)}>
          Refuser
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/* ============================================ déclarer, avec l'avertissement */

function DialogEvaluation({ evaluation, creneau, classe, academicYearId, onClose }) {
  const voitTout = useAuthStore((s) => s.can('class:allClasses'));
  // `/auth/me` rend l'employé en OBJET, pas en identifiant nu.
  const monEmployeId = useAuthStore((s) => s.user?.employee?.id ?? null);
  const { data: vocab } = useEvaluationVocabulaires();
  const kinds = vocab?.kinds ?? [];
  // Les unités de la CLASSE viennent de sa maquette, servie par la vue
  // d'affectation — l'aperçu ne les porte pas, et le référentiel entier ferait
  // proposer un contrôle de physique en CP.
  const { data: vueClasse } = useAffectationClasse(
    classe?.id && academicYearId ? { classId: classe.id, academicYearId } : undefined
  );
  const creer = useCreerEvaluation();
  const maj = useMajEvaluation();
  const verifier = useVerifierEvaluation();

  const modification = Boolean(evaluation);
  const [form, setForm] = useState({
    // Le créneau vient de la grille : matière et type sont déjà choisis, il ne
    // reste que la date — ce qui est exactement la question qu'on se pose en
    // cliquant sur une case vide.
    uniteId: evaluation?.uniteId ?? creneau?.uniteId ?? '',
    subjectId: evaluation?.subjectId ?? creneau?.subjectId ?? null,
    kind: evaluation?.kind ?? creneau?.kind ?? 'controle_continu',
    date: evaluation?.date ?? aujourdhui(),
    startTime: evaluation?.startTime ?? '',
    duration: evaluation?.duration ?? '',
    title: evaluation?.title
      ?? (creneau?.kind ? `${libelleKind(creneau.kind)} ${creneau.rang}` : ''),
    description: evaluation?.description ?? '',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  /**
   * Les matières proposées.
   *
   * Celles de la maquette de la classe — et, pour un enseignant, SEULEMENT
   * celles qu'il y assure. Lui proposer l'arabe alors qu'il enseigne le
   * français le laisserait déclarer une épreuve que le serveur acceptera (la
   * classe est bien la sienne) mais qu'il ne pourra plus modifier ensuite,
   * puisqu'elle ne portera pas son nom.
   */
  const unites = useMemo(() => {
    const lignes = vueClasse?.lignes ?? [];
    const siennes = lignes.filter((l) => l.employee?.id && l.employee.id === monEmployeId);
    const source = !voitTout && siennes.length ? siennes : lignes;
    return source.map((l) => l.unite).filter(Boolean);
  }, [vueClasse, monEmployeId, voitTout]);

  /**
   * L'avertissement EN DIRECT.
   *
   * Le serveur est interrogé à chaque changement de date ou de type, et rend
   * exactement ce que le valideur verra. Découvrir le conflit après l'envoi
   * ferait déclarer d'abord et réfléchir ensuite.
   */
  const [jugement, setJugement] = useState(null);
  useEffect(() => {
    if (!form.uniteId || !form.date || !classe?.id || !academicYearId) return undefined;
    let vivant = true;
    const t = setTimeout(() => {
      verifier.mutate(
        {
          academicYearId,
          classId: classe.id,
          uniteId: form.uniteId,
          kind: form.kind,
          date: form.date,
          ...(evaluation?.id ? { id: evaluation.id } : {}),
        },
        { onSuccess: (r) => { if (vivant) setJugement(r); }, onError: () => { if (vivant) setJugement(null); } }
      );
    }, 250);
    return () => { vivant = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.uniteId, form.kind, form.date, classe?.id, academicYearId]);

  const refus = jugement?.refus ?? [];
  const signaux = jugement?.signaux ?? [];
  const valide = form.uniteId && form.date && form.title.trim().length >= 2 && !refus.length;

  const soumettre = () => {
    const corps = {
      date: form.date,
      startTime: form.startTime || null,
      duration: form.duration === '' ? null : Number(form.duration),
      title: form.title.trim(),
      description: form.description.trim() || null,
    };
    const options = {
      onSuccess: (r) => {
        toast.success(
          r?.renvoyeeEnAttente
            ? 'Date modifiée — l’évaluation repasse en attente de validation'
            : modification ? 'Évaluation modifiée' : 'Évaluation déclarée, en attente de validation'
        );
        onClose?.();
      },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (modification) maj.mutate({ id: evaluation.id, ...corps }, options);
    else creer.mutate({
      academicYearId,
      classId: classe.id,
      uniteId: form.uniteId,
      ...(form.subjectId ? { subjectId: form.subjectId } : {}),
      kind: form.kind,
      ...corps,
    }, options);
  };

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title={modification ? 'Modifier l’évaluation' : 'Déclarer une évaluation'}
        description={`${classe?.displayName ?? ''} — elle sera annoncée une fois validée.`}
      />

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Matière</Label>
            <Select value={form.uniteId} disabled={modification} onChange={set('uniteId')}>
              <option value="">— Choisir —</option>
              {unites.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select value={form.kind} disabled={modification} onChange={set('kind')}>
              {kinds.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Date</Label>
            <Input type="date" value={form.date} onChange={set('date')} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Heure</Label>
            <Input type="time" value={form.startTime} onChange={set('startTime')} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Durée (min)</Label>
            <Input type="number" min="5" max="480" value={form.duration}
              placeholder="Facultatif" onChange={set('duration')} />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Intitulé</Label>
          <Input value={form.title} onChange={set('title')}
            placeholder="Contrôle n°1 — chapitres 1 à 3" />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Description</Label>
          <Input value={form.description} onChange={set('description')}
            placeholder="Ce que l'élève doit réviser" />
        </div>

        {/* Ce qui REFUSE : la date ne veut rien dire. */}
        {refus.length > 0 && (
          <div className="space-y-1 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
            <span className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5" /> Cette date est impossible
            </span>
            {refus.map((r, i) => <p key={i}>{r.label}</p>)}
          </div>
        )}

        {/* Ce qui SIGNALE : le valideur en jugera. */}
        {signaux.length > 0 && (
          <div className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <span className="flex items-center gap-1.5 font-semibold">
              <Gavel className="h-3.5 w-3.5" /> À l'attention du valideur
            </span>
            {signaux.map((s, i) => (
              <p key={i}>
                {s.label}
                {s.autres?.length ? ` — ${s.autres.join(', ')}` : ''}
              </p>
            ))}
            <p className="opacity-80">
              Vous pouvez déclarer quand même : c'est le responsable pédagogique qui tranchera.
            </p>
          </div>
        )}

        {jugement?.periode && !refus.length && (
          <p className="flex items-center gap-1.5 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" />
            {jugement.periode.label}
            {jugement.quota != null && ` · ${jugement.deja + 1}ᵉ de ce type sur ${jugement.quota} prévus`}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={soumettre} disabled={!valide || creer.isPending || maj.isPending}>
          <Save className="h-4 w-4" />
          {modification ? 'Enregistrer' : 'Déclarer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
