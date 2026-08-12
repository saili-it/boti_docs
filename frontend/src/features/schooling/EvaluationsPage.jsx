import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ClipboardList, AlertTriangle, CalendarDays, X, Save, Gavel, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { libelleKind } from '@boti/core/evaluation';
import { useAffectationApercu, useAffectationClasse } from './affectation-prof.api';
import FileValidationEvaluations from './FileValidationEvaluations';
import GrilleEvaluations from './GrilleEvaluations';
import {
  useEvaluationVocabulaires, useEvaluations, useVerifierEvaluation,
  useCreerEvaluation, useMajEvaluation, useRegleEvaluations, useSetRegleEvaluations,
} from './evaluation.api';

const aujourdhui = () => new Date().toISOString().slice(0, 10);

/**
 * La date que le formulaire propose.
 *
 * Aujourd'hui SI la période le contient — c'est le cas neuf mois sur douze, et
 * c'est la date qu'on veut. Sinon le premier jour de la période : proposer
 * « aujourd'hui » un 12 août ferait s'ouvrir chaque création sur un refus
 * « hors période », et il faudrait deviner quelles dates sont acceptables.
 */
const dateProposee = (periode) => {
  const today = aujourdhui();
  if (!periode?.startDate) return today;
  const debut = String(periode.startDate).slice(0, 10);
  const fin = String(periode.endDate ?? '').slice(0, 10);
  if (today >= debut && (!fin || today <= fin)) return today;
  return debut;
};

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


export default function EvaluationsPage() {
  const navigate = useNavigate();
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

  // Ce qui attend une décision, TOUTES classes confondues : le responsable veut
  // savoir ce qui l'attend en tout, pas seulement sur la classe affichée.
  const { data: attente } = useEvaluations(
    yearId ? { academicYearId: yearId, state: 'proposed' } : undefined
  );
  const enAttenteTotal = (attente?.evaluations ?? []).length;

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
          </p>
        </div>

      </div>

      <div className="flex w-fit flex-wrap gap-1 rounded-2xl bg-muted/60 p-1">
        {[
          { key: 'grille', label: 'Programmation' },
          ...(canValidate ? [{ key: 'file', label: 'À valider' }] : []),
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

      {canValidate && <BarreRegle />}

      {onglet === 'grille' ? (
        <GrilleEvaluations
          academicYearId={yearId}
          classId={active?.id}
          classes={classes}
          canWrite={canWrite}
          years={years}
          yearId={yearId}
          onChoisirAnnee={setAcademicYearId}
          enAttente={canValidate ? enAttenteTotal : 0}
          onVoirFile={() => setOnglet('file')}
          onChoisirClasse={setClassId}
          onPlanifier={({ uniteId, subjectId, creneaux, periode }) => {
            setCreneau({
              uniteId, subjectId: subjectId ?? null,
              kind: creneaux[0]?.kind, rang: creneaux[0]?.rang,
              periode,
            });
            setEdite('new');
          }}
          // Cliquer une épreuve posée ouvre SA FEUILLE DE NOTES : c'est ce
          // qu'on vient y chercher une fois la date fixée. La modifier reste
          // possible depuis là.
          onOuvrir={(e) => navigate(`/evaluations/${e.id}`)}
        />
      ) : (
        <FileValidationEvaluations academicYearId={yearId} />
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
    date: evaluation?.date ?? dateProposee(creneau?.periode),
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
