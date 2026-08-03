import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, Check, X, Clock, CheckCircle2, FileText, Save, Users, Link2, ClipboardPlus, Archive,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate as fmt, copyText } from '@/lib/utils';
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

  if (isLoading || !p) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  const converted = p.status === 'converti';
  // Every not-yet-sent student is eligible for "Valider tous" (even non_admis).
  const pending = p.students.filter((s) => !s.inscription);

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
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/prospects')}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <h1 className="text-xl font-bold">{`${p.lastName} ${p.firstName}`.trim()}</h1>
            <p className="text-sm text-muted-foreground">
              Prospect (famille) · {p._count?.students ?? p.students.length} élève(s) ·{' '}
              {SOURCE_LABEL[p.source] ?? p.source}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Three states, because a family is not all-or-nothing: adding an
              élève to a converted file leaves that child waiting. */}
          {converted ? (
            <Badge variant="success"><CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Converti</Badge>
          ) : p.status === 'partiel' ? (
            <Badge variant="warning">Partiellement converti</Badge>
          ) : (
            <Badge variant="info">Nouveau</Badge>
          )}
          {/* Archived files are out of the pipeline: restore before converting. */}
          {p.archivedAt && (
            <Badge variant="muted" title={p.archiveReason || undefined}>
              <Archive className="mr-1 h-3.5 w-3.5" /> Archivé
            </Badge>
          )}
          {canWrite && !converted && !p.archivedAt && (
            <Button onClick={validateAll} disabled={validate.isPending || !pending.length}>
              <Check className="h-4 w-4" /> Valider &amp; envoyer à la finance ({pending.length})
            </Button>
          )}
        </div>
      </div>

      {/* Parent */}
      <Card>
        <CardHeader><CardTitle className="text-base">Parent / Responsable</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm md:grid-cols-3">
          <Field label="Nom complet" value={`${p.lastName} ${p.firstName}`.trim()} />
          <Field label="Téléphone" value={p.phone || '—'} />
          <Field label="Email" value={p.email || '—'} />
          <Field label="Adresse" value={p.address || '—'} />
        </CardContent>
      </Card>

      {/* Finance-visible note */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4" /> Note du secrétaire
            <Badge variant="warning" className="ml-1">visible finance</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <textarea
            className="min-h-[70px] w-full rounded-lg border border-input bg-muted/40 px-3.5 py-2 text-sm focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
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

      {/* Students */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" /> Élèves</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {p.students.map((s) => (
            <StudentRow
              key={s.id}
              student={s}
              canWrite={canWrite && !converted}
              onDecide={decide}
              deciding={setAdmission.isPending}
              onAssignTest={assignTest}
              assigning={assignTest.isPending}
            />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function StudentRow({ student: s, canWrite, onDecide, deciding, onAssignTest, assigning }) {
  const test = s.testAttempts?.[0];

  const assign = () =>
    onAssignTest.mutate(s.id, {
      onSuccess: () => toast.success("Test d'admission assigné"),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div className="rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-medium">{`${s.lastName} ${s.firstName}`.trim()}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge variant="secondary">{s.level?.labelFr ?? '—'}</Badge>
            <span>{s.academicYear?.label}</span>
            {s.gender && <span>· {s.gender === 'M' ? 'Garçon' : 'Fille'}</span>}
            {s.dateOfBirth && <span>· né(e) {fmt(s.dateOfBirth)}</span>}
          </div>
        </div>
        <AdmissionBadge result={s.admissionResult} converted={Boolean(s.inscription)} />
      </div>

      {/* Admission test */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {test ? (
            test.status === 'submitted' ? (
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-green-600" /> Test passé
                {test.scorePercent != null && <Badge variant="info">{Math.round(test.scorePercent)}%</Badge>}
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="h-4 w-4" /> Test en attente
                </span>
                <Button size="sm" variant="outline" onClick={() => copyTestLink(test.token)}>
                  <Link2 className="mr-1 h-3.5 w-3.5" /> Lien test
                </Button>
              </>
            )
          ) : s.testAvailable ? (
            // A template exists for this niveau but this student has no attempt —
            // the test was created after the prospect. One click fixes it.
            <>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Clock className="h-4 w-4" /> Test disponible, non assigné
              </span>
              {canWrite && (
                <Button size="sm" variant="outline" disabled={assigning} onClick={assign}>
                  <ClipboardPlus className="mr-1 h-3.5 w-3.5" />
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
 * Copy the public test link for an applicant to take the admission test.
 *
 * `copyText` handles the http:// deployment case where the Clipboard API is
 * absent; if even the legacy path fails, the link is shown in a prompt so it
 * can still be copied by hand rather than vanishing with a toast.
 */
async function copyTestLink(token) {
  const link = `${window.location.origin}/test/${token}`;
  if (await copyText(link)) return toast.success('Lien du test copié');
  toast.error('Copie automatique impossible — copiez le lien affiché');
  window.prompt('Lien du test (Ctrl+C pour copier) :', link);
}

function AdmissionBadge({ result, converted }) {
  if (converted) return <Badge variant="success"><CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Envoyé finance</Badge>;
  if (result === 'admis') return <Badge variant="success">Admis</Badge>;
  if (result === 'non_admis') return <Badge variant="muted">Non admis</Badge>;
  return <Badge variant="info">En attente</Badge>;
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5">{value}</div>
    </div>
  );
}
