import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Plus, Search, Users, Contact, Eye, GraduationCap, UserRound } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate as fmt } from '@/lib/utils';
import { prospectsResource, academicYearsResource, levelsResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';

const SOURCE_LABEL = { fb: 'Facebook', ig: 'Instagram', google: 'Google', reco: 'Recommandation', preinscription: 'Préinscription', other: 'Autre' };

const STATUS_META = {
  nouveau: { label: 'Nouveau', variant: 'info' },
  // Some children are with finance, at least one is still waiting — the state a
  // family lands in when an élève is added to an already-converted file.
  partiel: { label: 'Partiellement converti', variant: 'warning' },
  converti: { label: 'Converti', variant: 'success' },
};

/** Initials avatar for a parent. */
function Avatar({ name }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('');
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {initials || <UserRound className="h-4 w-4" />}
    </span>
  );
}

/** One KPI card (parents + élèves counts). */
function StatCard({ title, parents, students }) {
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <div className="flex items-center gap-2 text-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><UserRound className="h-4 w-4" /></span>
          <span className="text-lg font-semibold">{parents}</span>
          <span className="text-muted-foreground">parents</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-100 text-green-600"><GraduationCap className="h-4 w-4" /></span>
          <span className="text-lg font-semibold">{students}</span>
          <span className="text-muted-foreground">élèves</span>
        </div>
      </CardContent>
    </Card>
  );
}

/** Prospects = family admission files (parent + students) — CRM base. */
export default function ProspectsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const { data: prospects, isLoading } = prospectsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const { data: levels } = levelsResource.useList();

  const [q, setQ] = useState('');
  const [yearId, setYearId] = useState('');
  const [status, setStatus] = useState('');
  const [levelId, setLevelId] = useState('');
  const [noStudents, setNoStudents] = useState(false);

  const filtered = useMemo(() => {
    let list = prospects || [];
    const s = q.trim().toLowerCase();
    if (s) list = list.filter((p) => `${p.lastName} ${p.firstName} ${p.phone ?? ''}`.toLowerCase().includes(s));
    if (status) list = list.filter((p) => p.status === status);
    if (levelId) list = list.filter((p) => (p.students || []).some((st) => st.level?.id === levelId));
    if (noStudents) list = list.filter((p) => (p._count?.students ?? 0) === 0);
    // (year filter left as a UI control; students carry academicYear per fiche —
    // list rows don't, so this narrows by level/status/search for now.)
    return list;
  }, [prospects, q, status, levelId, noStudents]);

  /**
   * KPI totals (over ALL prospects, not the filtered view).
   *
   * Counted per ÉLÈVE rather than per family, because a family is not all-or-
   * nothing: adding a child to an already-converted file leaves that child
   * waiting while its siblings are with finance. Counting whole families made
   * such a child vanish from "en cours" — the file read "converti", so its four
   * students were all counted as validated.
   */
  const stats = useMemo(() => {
    const all = prospects || [];
    const students = all.flatMap((p) => p.students ?? []);
    const converted = students.filter((s) => s.inscriptionId);
    const waiting = students.filter((s) => !s.inscriptionId);
    // A family counts as "en cours" while ANY of its children is still waiting.
    const familiesWaiting = all.filter((p) => (p.students ?? []).some((s) => !s.inscriptionId));
    const familiesDone = all.filter(
      (p) => (p.students ?? []).length > 0 && (p.students ?? []).every((s) => s.inscriptionId)
    );
    return {
      total: { parents: all.length, students: students.length },
      valides: { parents: familiesDone.length, students: converted.length },
      encours: { parents: familiesWaiting.length, students: waiting.length },
    };
  }, [prospects]);

  const count = prospects?.length ?? 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight">CRM — Base de prospects</h1>
        {canWrite && (
          <div className="flex gap-2">
            <Button onClick={() => navigate('/prospects/new')}>
              <Plus className="h-4 w-4" /> Nouveau prospect
            </Button>
            <Button variant="outline" onClick={() => navigate('/prospects/new?existing=1')}>
              Compte existant
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder={`Chercher parmi les ${count} prospects`} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select className="w-40" value={yearId} onChange={(e) => setYearId(e.target.value)}>
            <option value="">Année</option>
            {(years || []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </Select>
          <Select className="w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Statut</option>
            <option value="nouveau">Nouveau</option>
            <option value="partiel">Partiellement converti</option>
            <option value="converti">Converti</option>
          </Select>
          <Select className="w-40" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
            <option value="">Niveaux</option>
            {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
          </Select>
          <label className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={noStudents} onChange={(e) => setNoStudents(e.target.checked)} />
            Parents sans élève
          </label>
        </CardContent>
      </Card>

      {/* KPI cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Total des prospects" parents={stats.total.parents} students={stats.total.students} />
        <StatCard title="Prospects validés" parents={stats.valides.parents} students={stats.valides.students} />
        <StatCard title="Prospects en cours" parents={stats.encours.parents} students={stats.encours.students} />
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Prospect</TableHead>
                <TableHead>Enfants</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Date d'ajout</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>{Array.from({ length: 6 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 max-w-[120px]" /></TableCell>
                  ))}</TableRow>
                ))}

              {!isLoading && !filtered.length && (
                <TableRow>
                  <TableCell colSpan={6} className="py-14">
                    <div className="flex flex-col items-center text-center text-muted-foreground">
                      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <Contact className="h-7 w-7" />
                      </span>
                      <p className="text-sm font-medium text-foreground">
                        {count === 0 ? 'Aucun prospect pour le moment.' : 'Aucun prospect pour ces critères.'}
                      </p>
                      {canWrite && count === 0 && (
                        <Button variant="outline" size="sm" className="mt-4" onClick={() => navigate('/prospects/new')}>
                          <Plus className="h-4 w-4" /> Créer le premier
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!isLoading && filtered.map((p) => {
                const name = `${p.lastName} ${p.firstName}`.trim();
                const meta = STATUS_META[p.status] ?? { label: p.status, variant: 'info' };
                return (
                  <TableRow key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => navigate(`/prospects/${p.id}`)}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={name} />
                        <div>
                          <div className="font-medium">{name}</div>
                          {p.phone && <div className="text-xs text-muted-foreground">{p.phone}</div>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {p.students?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {p.students.map((st) => (
                            <span key={st.id} className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-0.5 text-xs">
                              <Users className="h-3 w-3 text-muted-foreground" />
                              {`${st.lastName} ${st.firstName}`.trim()}
                              {st.level?.labelFr && <Badge variant="secondary" className="ml-0.5">{st.level.labelFr}</Badge>}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{SOURCE_LABEL[p.source] ?? p.source}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmt(p.createdAt)}</TableCell>
                    <TableCell><Badge variant={meta.variant}>{meta.label}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" title="Ouvrir la fiche"
                        onClick={(e) => { e.stopPropagation(); navigate(`/prospects/${p.id}`); }}>
                        <Eye className="h-4 w-4 text-primary" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
