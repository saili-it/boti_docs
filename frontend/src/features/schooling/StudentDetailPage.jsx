import { useParams, useNavigate } from 'react-router';
import { ArrowLeft, GraduationCap, FileText, Wallet, User, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt } from '@/lib/utils';
import StudentPhoto from './StudentPhoto';
import DocumentsSection from './DocumentsSection';
import GuardiansSection from './GuardiansSection';
import SiblingsSection from './SiblingsSection';
import { useStudentDetail } from './students.api';
import { useAuthStore } from '@/stores/auth.store';

const genderLabel = (g) => (g === 'M' ? 'Garçon' : g === 'F' ? 'Fille' : '—');
const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
const enrollStatus = (s) =>
  s === 'active' ? <Badge variant="success">actif</Badge> : <Badge variant="muted">{s}</Badge>;

/** Student profile: identity, scolarité (enrollment history), documents, dossier. */
export default function StudentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('student:write'));
  const { data: student, isLoading, error } = useStudentDetail(id);

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (error || !student) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate('/students')}>
          <ArrowLeft className="h-4 w-4" /> Retour
        </Button>
        <p className="text-sm text-destructive">{error?.message || 'Élève introuvable.'}</p>
      </div>
    );
  }

  const current = student.enrollments?.find((e) => e.status === 'active') ?? student.enrollments?.[0];
  const facture = student.inscription?.facture;

  return (
    <div className="space-y-6">
      <Button variant="outline" size="sm" onClick={() => navigate('/students')}>
        <ArrowLeft className="h-4 w-4" /> Retour aux élèves
      </Button>

      {/* Profile header */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-5 p-6">
          <StudentPhoto student={student} canWrite={canWrite} size={96} />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">{student.lastName} {student.firstName}</h1>
            <div className="flex flex-wrap gap-1.5">
              {current?.class?.displayName && <Badge variant="secondary">{current.class.displayName}</Badge>}
              {current?.level?.labelFr && <Badge variant="muted">{current.level.labelFr}</Badge>}
              {current?.academicYear?.label && <Badge variant="outline">{current.academicYear.label}</Badge>}
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:grid-cols-3">
              <Field label="Genre" value={genderLabel(student.gender)} />
              <Field label="Naissance" value={fmt(student.dateOfBirth) || '—'} />
              <Field label="Massar" value={student.masarCode || '—'} />
            </dl>
          </div>
        </CardContent>
      </Card>

      {/* Parents / Tuteurs + Fratrie — shown near the top, right after the profile. */}
      <Section icon={User} title="Parents / Tuteurs">
        <GuardiansSection studentId={student.id} canWrite={canWrite} />
      </Section>

      <Section icon={Users} title="Fratrie">
        <SiblingsSection studentId={student.id} />
      </Section>

      {/* Scolarité */}
      <Section icon={GraduationCap} title="Scolarité">
        {!student.enrollments?.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Aucune inscription en niveau.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Année</TableHead>
                <TableHead>Niveau</TableHead>
                <TableHead>Classe</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {student.enrollments.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{e.academicYear?.label ?? '—'}</TableCell>
                  <TableCell>{e.level?.labelFr ?? '—'}</TableCell>
                  <TableCell>
                    {e.class?.displayName
                      ? e.class.displayName
                      : <span className="text-muted-foreground">non affecté</span>}
                  </TableCell>
                  <TableCell>{enrollStatus(e.status)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      {/* Documents */}
      {student.inscription ? (
        <Section icon={FileText} title="Documents">
          <DocumentsSection studentId={student.id} canWrite={canWrite} />
        </Section>
      ) : null}

      {/* Dossier / facture link */}
      {facture && (
        <Section icon={Wallet} title="Dossier financier">
          <div className="flex items-center justify-between rounded-md border p-3 text-sm">
            <div>
              <span className="font-medium">{facture.number}</span>
              <span className="ml-2"><Badge variant={facture.status === 'signed' ? 'success' : 'warning'}>{facture.status}</Badge></span>
            </div>
            <div className="text-right">
              <div>Payé : {money(facture.paidAmount)} / {money(facture.totalAmount)}</div>
            </div>
          </div>
        </Section>
      )}

    </div>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="mb-3 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <Icon className="h-4 w-4" /> {title}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
