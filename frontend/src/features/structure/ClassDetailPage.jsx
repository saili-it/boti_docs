import { useParams, useNavigate } from 'react-router';
import { ArrowLeft, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { useClassDetail } from './classes.api';

const genderLabel = (g) => (g === 'M' ? 'Garçon' : g === 'F' ? 'Fille' : '—');

/** Class detail: identity, stats, and the list of enrolled students. */
export default function ClassDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: cls, isLoading, error } = useClassDetail(id);

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (error) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate('/classes')}>
          <ArrowLeft className="h-4 w-4" /> Retour
        </Button>
        <p className="text-sm text-destructive">{error.message || 'Classe introuvable.'}</p>
      </div>
    );
  }

  const s = cls.stats ?? { total: 0, male: 0, female: 0 };
  const pct = (n) => (s.total ? Math.round((n / s.total) * 100) : 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={() => navigate('/classes')} title="Retour">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{cls.displayName}</h1>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {cls.level?.labelFr && <Badge variant="secondary">{cls.level.labelFr}</Badge>}
            {cls.site?.name && <Badge variant="muted">{cls.site.name}</Badge>}
            {cls.academicYear?.label && <Badge variant="outline">{cls.academicYear.label}</Badge>}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Élèves" value={s.total} />
        <StatCard label="Filles" value={s.female} sub={`${pct(s.female)}%`} accent="text-rose-500" />
        <StatCard label="Garçons" value={s.male} sub={`${pct(s.male)}%`} accent="text-primary" />
      </div>

      {/* Students */}
      <Card>
        <CardContent className="pt-6">
          <div className="mb-3 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Users className="h-4 w-4" /> Élèves de la classe
          </div>
          {!cls.students?.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Aucun élève affecté à cette classe.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Prénom</TableHead>
                  <TableHead>Genre</TableHead>
                  <TableHead>Code Massar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cls.students.map((st) => (
                  <TableRow key={st.id}>
                    <TableCell className="font-medium">{st.lastName}</TableCell>
                    <TableCell>{st.firstName}</TableCell>
                    <TableCell>{genderLabel(st.gender)}</TableCell>
                    <TableCell>{st.masarCode || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, sub, accent }) {
  return (
    <Card>
      <CardContent className="py-6 text-center">
        <div className={`text-3xl font-bold ${accent ?? ''}`}>{value}</div>
        <div className="text-sm text-muted-foreground">
          {label}{sub && <span className="ml-1">({sub})</span>}
        </div>
      </CardContent>
    </Card>
  );
}
