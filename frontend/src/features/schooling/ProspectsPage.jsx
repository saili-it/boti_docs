import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Plus, Search, Users, Contact } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { prospectsResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';

const SOURCE_LABEL = { fb: 'Facebook', ig: 'Instagram', google: 'Google', reco: 'Recommandation', preinscription: 'Préinscription', other: 'Autre' };

function StatusBadge({ status }) {
  return status === 'converti'
    ? <Badge variant="success">Converti</Badge>
    : <Badge variant="info">Nouveau</Badge>;
}

/** Prospects = family admission files (parent + students). */
export default function ProspectsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const { data: prospects, isLoading } = prospectsResource.useList();
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    if (!q.trim()) return prospects;
    const s = q.toLowerCase();
    return (prospects || []).filter((p) =>
      `${p.lastName} ${p.firstName} ${p.phone ?? ''}`.toLowerCase().includes(s)
    );
  }, [prospects, q]);

  const count = prospects?.length ?? 0;

  return (
    <div>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight">{isLoading ? '' : count}</span>
            <span className="text-sm font-medium text-muted-foreground">prospects (familles)</span>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Un prospect = une famille : le parent + ses élèves, avec leurs tests d'admission.
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => navigate('/prospects/new')}>
            <Plus className="h-4 w-4" /> Nouveau prospect
          </Button>
        )}
      </div>

      <div className="relative mb-3 max-w-xs">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-8" placeholder="Rechercher une famille…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Parent</TableHead>
                <TableHead>Téléphone</TableHead>
                <TableHead>Élèves</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>{Array.from({ length: 5 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 max-w-[120px]" /></TableCell>
                  ))}</TableRow>
                ))}

              {!isLoading && count === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-14">
                    <div className="flex flex-col items-center text-center text-muted-foreground">
                      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <Contact className="h-7 w-7" />
                      </span>
                      <p className="text-sm font-medium text-foreground">Aucun prospect pour le moment.</p>
                      {canWrite && (
                        <Button variant="outline" size="sm" className="mt-4" onClick={() => navigate('/prospects/new')}>
                          <Plus className="h-4 w-4" /> Créer le premier
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!isLoading && filtered?.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate(`/prospects/${p.id}`)}>
                  <TableCell className="font-medium">{`${p.lastName} ${p.firstName}`.trim()}</TableCell>
                  <TableCell>{p.phone || '—'}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      {p._count?.students ?? 0}
                    </span>
                  </TableCell>
                  <TableCell>{SOURCE_LABEL[p.source] ?? p.source}</TableCell>
                  <TableCell><StatusBadge status={p.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
