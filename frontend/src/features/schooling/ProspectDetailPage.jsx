import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, Check, X, Clock, CheckCircle2, FileText, Save, Users, Link2, ClipboardPlus,
  Archive, TriangleAlert, User,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatDate as fmt, copyText, cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import {
  useProspect,
  useSetProspectNote,
  useSetAdmission,
  useValidateProspect,
  useAssignProspectTest,
} from './prospects.api';

const SOURCE_LABEL = { fb: 'Facebook', ig: 'Instagram', google: 'Google', reco: 'Recommandation', preinscription: 'Préinscription', other: 'Autre' };

/**
 * La fiche d'un dossier famille.
 *
 * ------------------------------------------------------------------------
 * TOUT L'ÉCRAN MÈNE À UN SEUL GESTE : ENVOYER LA FAMILLE À LA FINANCE.
 * ------------------------------------------------------------------------
 *
 * Ce bouton porte donc un COMPTE — « Valider & envoyer (3) » — et il vit dans
 * une barre collée en bas : une famille de quatre enfants remplit l'écran, et le
 * bouton se retrouvait hors de vue au moment précis où l'on venait de statuer
 * sur le dernier.
 *
 * UNE FAMILLE N'EST PAS TOUT-OU-RIEN. Ajouter un élève à un dossier déjà converti
 * laisse cet enfant en attente pendant que sa fratrie est à la finance : d'où
 * trois états au lieu de deux, et une pastille PAR ENFANT plutôt qu'une seule
 * pour la famille.
 */
export default function ProspectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const { data: p, isLoading } = useProspect(id);

  const setNote = useSetProspectNote(id);
  const setAdmission = useSetAdmission(id);
  const validate = useValidateProspect(id);
  const assignTest = useAssignProspectTest(id);

  const [note, setNoteText] = useState('');
  useEffect(() => { if (p) setNoteText(p.note ?? ''); }, [p]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="h-36 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-28 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  if (!p) {
    return (
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <TriangleAlert className="h-10 w-10 text-amber-700 opacity-70" />
          <p className="text-base font-semibold text-amber-900">Prospect introuvable</p>
          <p className="max-w-lg text-sm text-amber-900/80">
            Le dossier a été supprimé, ou l'adresse pointe vers un identifiant qui n'a jamais existé.
          </p>
          <Button variant="outline" onClick={() => navigate('/prospects')}>
            <ArrowLeft className="h-4 w-4" /> Retour aux prospects
          </Button>
        </CardContent>
      </Card>
    );
  }

  const converted = p.status === 'converti';
  // Tout élève pas encore envoyé entre dans « Valider tous » (même non_admis).
  const pending = p.students.filter((s) => !s.inscription);
  const envoyes = p.students.length - pending.length;
  const peutValider = canWrite && !converted && !p.archivedAt;

  const decide = (student, result) =>
    setAdmission.mutate(
      { prospectStudentId: student.id, admissionResult: result },
      { onError: (e) => toast.error(e.message || 'Échec') }
    );

  const validateAll = () =>
    validate.mutate(undefined, {
      onSuccess: () => {
        toast.success('Famille envoyée à la finance (Encaissements)');
        navigate('/finance/encaissements');
      },
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div className={cn('mx-auto max-w-4xl space-y-5', peutValider && 'pb-24')}>
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/prospects')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour aux prospects
          </button>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold leading-tight tracking-tight">
                  {`${p.lastName} ${p.firstName}`.trim()}
                </h1>
                {/* Trois états, parce qu'une famille n'est pas tout-ou-rien. */}
                {converted ? (
                  <Etat ton="bg-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Converti
                  </Etat>
                ) : p.status === 'partiel' ? (
                  <Etat ton="bg-amber-500">Partiellement converti</Etat>
                ) : (
                  <Etat ton="bg-sky-600">Nouveau</Etat>
                )}
                {/* Un dossier archivé est hors pipeline : restaurer avant de convertir. */}
                {p.archivedAt && (
                  <Etat ton="bg-slate-600" title={p.archiveReason || undefined}>
                    <Archive className="h-3.5 w-3.5" /> Archivé
                  </Etat>
                )}
              </div>
              <p className="mt-1 text-sm opacity-90">
                Dossier famille · <span className="tabular-nums">{p._count?.students ?? p.students.length}</span>{' '}
                élève{(p._count?.students ?? p.students.length) > 1 ? 's' : ''} ·{' '}
                {SOURCE_LABEL[p.source] ?? p.source}
              </p>
            </div>

            {/* L'avancement de la famille : combien sont déjà partis à la finance. */}
            {p.students.length > 0 && (
              <div className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5">
                <Users className="h-5 w-5" />
                <span className="text-xl font-bold tabular-nums">
                  {envoyes}
                  <span className="text-sm font-medium opacity-80">/{p.students.length}</span>
                </span>
                <span className="text-xs opacity-85">envoyés</span>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* ==================================================== le parent */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <User className="h-4 w-4" /> Parent / Responsable
          </h2>
          <div className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2 md:grid-cols-3">
            <Field label="Nom complet" value={`${p.lastName} ${p.firstName}`.trim()} />
            <Field label="Téléphone" value={p.phone || '—'} tabular />
            <Field label="Email" value={p.email || '—'} />
            <Field label="Adresse" value={p.address || '—'} />
          </div>
        </CardContent>
      </Card>

      {/* ============================================ la note visible finance */}
      <Card>
        <CardContent className="space-y-2 p-5">
          <h2 className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <FileText className="h-4 w-4" /> Note du secrétaire
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold normal-case tracking-normal text-white">
              visible finance
            </span>
          </h2>
          <textarea
            className="min-h-[70px] w-full rounded-xl border border-input bg-muted/40 px-3.5 py-2 text-sm focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60"
            value={note} onChange={(e) => setNoteText(e.target.value)} disabled={!canWrite}
            placeholder="Ex. remise fratrie promise à confirmer…"
          />
          {canWrite && (
            <div className="flex justify-end">
              <Button size="sm" variant="outline" disabled={setNote.isPending || note === (p.note ?? '')}
                onClick={() => setNote.mutate(note, { onSuccess: () => toast.success('Note enregistrée') })}>
                <Save className="h-4 w-4" /> Enregistrer la note
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ==================================================== les élèves */}
      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Users className="h-4 w-4" /> Élèves
            <span className="tabular-nums">({p.students.length})</span>
          </h2>

          {!p.students.length ? (
            <div className="flex flex-col items-center gap-2.5 py-12 text-center">
              <Users className="h-10 w-10 opacity-40" />
              <p className="text-base font-semibold">Aucun élève dans ce dossier</p>
              <p className="max-w-md text-sm text-muted-foreground">
                Un dossier famille sans enfant ne peut pas partir à la finance : c'est l'élève qui
                porte le niveau, l'année et la facture. Les enfants s'ajoutent en modifiant le dossier.
              </p>
            </div>
          ) : (
            p.students.map((s) => (
              <StudentRow
                key={s.id}
                student={s}
                canWrite={canWrite && !converted}
                onDecide={decide}
                deciding={setAdmission.isPending}
                onAssignTest={assignTest}
                assigning={assignTest.isPending}
              />
            ))
          )}
        </CardContent>
      </Card>

      {/* ---------------------------------------------- la barre de validation
          Collée en bas : sur une fratrie de quatre, le bouton serait autrement
          hors de l'écran au moment précis où l'on finit de statuer. */}
      {peutValider && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">
              {pending.length ? (
                <>
                  <strong className="text-foreground tabular-nums">{pending.length}</strong> élève
                  {pending.length > 1 ? 's' : ''} pas encore envoyé{pending.length > 1 ? 's' : ''} à
                  la finance
                </>
              ) : (
                // Le bouton reste VISIBLE mais inerte : le faire disparaître
                // laisserait croire qu'on a perdu le droit de valider.
                'Tous les élèves de ce dossier sont déjà partis à la finance'
              )}
            </span>
            <Button
              size="lg"
              className="min-w-64"
              onClick={validateAll}
              disabled={validate.isPending || !pending.length}
            >
              <Check className="h-4 w-4" />
              {validate.isPending
                ? 'Envoi…'
                : `Valider & envoyer à la finance (${pending.length})`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Un état de dossier, en aplat plein — décision explicite du client. */
function Etat({ ton, children, ...props }) {
  return (
    <span
      {...props}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold text-white',
        ton
      )}
    >
      {children}
    </span>
  );
}

function StudentRow({ student: s, canWrite, onDecide, deciding, onAssignTest, assigning }) {
  const test = s.testAttempts?.[0];
  const envoye = Boolean(s.inscription);

  const assign = () =>
    onAssignTest.mutate(s.id, {
      onSuccess: () => toast.success("Test d'admission assigné"),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div
      className={cn(
        'rounded-2xl border p-4 shadow-sm transition',
        envoye ? 'border-emerald-300 bg-emerald-50/50' : 'bg-card'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground">
            {`${(s.lastName ?? '?')[0] ?? ''}${(s.firstName ?? '')[0] ?? ''}`.toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold leading-tight">
              {`${s.lastName} ${s.firstName}`.trim()}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-2 py-0.5 font-semibold">
                {s.level?.labelFr ?? 'Sans niveau'}
              </span>
              {s.academicYear?.label && <span className="tabular-nums">{s.academicYear.label}</span>}
              {s.gender && <span>· {s.gender === 'M' ? 'Garçon' : 'Fille'}</span>}
              {s.dateOfBirth && <span>· né(e) {fmt(s.dateOfBirth)}</span>}
            </div>
          </div>
        </div>
        <AdmissionBadge result={s.admissionResult} converted={envoye} />
      </div>

      {/* ------------------------------------------------- le test d'admission */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {test ? (
            test.status === 'submitted' ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                Test passé
                {test.scorePercent != null && (
                  <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
                    {Math.round(test.scorePercent)}%
                  </span>
                )}
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="h-4 w-4" /> Test en attente
                </span>
                <Button size="sm" variant="outline" onClick={() => copyTestLink(test.token)}>
                  <Link2 className="h-3.5 w-3.5" /> Lien test
                </Button>
              </>
            )
          ) : s.testAvailable ? (
            // Un modèle existe pour ce niveau mais cet élève n'a aucune tentative —
            // le test a été créé après le prospect. Un clic répare.
            <>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Clock className="h-4 w-4" /> Test disponible, non assigné
              </span>
              {canWrite && (
                <Button size="sm" variant="outline" disabled={assigning} onClick={assign}>
                  <ClipboardPlus className="h-3.5 w-3.5" />
                  {assigning ? 'Assignation…' : 'Assigner le test'}
                </Button>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">Aucun test d'admission pour ce niveau</span>
          )}
        </div>

        {canWrite && (
          <div className="flex gap-1.5">
            <Button size="sm" variant={s.admissionResult === 'admis' ? 'default' : 'outline'} disabled={deciding}
              onClick={() => onDecide(s, 'admis')}>
              <Check className="h-4 w-4" /> Admis
            </Button>
            <Button size="sm" variant={s.admissionResult === 'non_admis' ? 'destructive' : 'outline'} disabled={deciding}
              onClick={() => onDecide(s, 'non_admis')}>
              <X className="h-4 w-4" /> Non admis
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Copie le lien public du test d'admission.
 *
 * `copyText` gère le déploiement en http:// où l'API Presse-papiers est absente ;
 * si même la voie historique échoue, le lien s'affiche dans une invite pour
 * pouvoir être copié à la main plutôt que de disparaître avec un toast.
 */
async function copyTestLink(token) {
  const link = `${window.location.origin}/test/${token}`;
  if (await copyText(link)) return toast.success('Lien du test copié');
  toast.error('Copie automatique impossible — copiez le lien affiché');
  window.prompt('Lien du test (Ctrl+C pour copier) :', link);
}

function AdmissionBadge({ result, converted }) {
  if (converted) {
    return (
      <Etat ton="bg-emerald-600">
        <CheckCircle2 className="h-3.5 w-3.5" /> Envoyé finance
      </Etat>
    );
  }
  if (result === 'admis') return <Etat ton="bg-emerald-600">Admis</Etat>;
  if (result === 'non_admis') return <Etat ton="bg-red-600">Non admis</Etat>;
  return <Etat ton="bg-slate-500">En attente</Etat>;
}

function Field({ label, value, tabular }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className={cn('mt-0.5 truncate', tabular && 'tabular-nums')}>{value}</div>
    </div>
  );
}
