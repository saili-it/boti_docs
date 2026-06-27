import { useMemo, useState } from 'react';
import { Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  enrollmentsResource,
  classesResource,
  levelsResource,
  academicYearsResource,
} from '@/lib/resources';
import { useAffectEnrollment, useAffectMany } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Affectation — assign students to a class (section).
 *  - Single: the per-row class dropdown.
 *  - Multiple: tick rows, pick a class in the toolbar, "Affect selected".
 * Acts on enrollments (a validated student has an enrollment with classId nullable).
 */
export default function AffectationPage() {
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));

  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();

  const [levelId, setLevelId] = useState('');
  const [yearId, setYearId] = useState('');
  const effectiveYear = yearId || years?.find((y) => y.isCurrent)?.id || years?.[0]?.id || '';

  // Need a niveau to make affectation meaningful (a class belongs to one niveau).
  const { data: enrollments, isLoading } = enrollmentsResource.useList(
    levelId
      ? { levelId, academicYearId: effectiveYear || undefined }
      : { academicYearId: effectiveYear || undefined }
  );

  // Candidate classes = same niveau + année (only when a niveau is chosen).
  const { data: classes } = classesResource.useList(
    levelId ? { levelId, academicYearId: effectiveYear || undefined } : undefined
  );

  const [selected, setSelected] = useState(() => new Set());
  const [bulkClassId, setBulkClassId] = useState('');
  const affectMany = useAffectMany();

  const rows = enrollments || [];
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someChecked = selected.size > 0;

  const toggle = (id) =>
    setSelected((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)));

  const runBulk = (clear = false) => {
    const ids = [...selected];
    if (!ids.length) return;
    if (!clear && !bulkClassId) {
      toast.error('Choisissez une classe pour les élèves sélectionnés');
      return;
    }
    affectMany.mutate(
      { enrollmentIds: ids, classId: clear ? null : bulkClassId },
      {
        onSuccess: (res) => {
          toast.success(
            clear
              ? `${res.affected} affectation(s) retirée(s)`
              : `${res.affected} élève(s) affecté(s)`
          );
          setSelected(new Set());
          setBulkClassId('');
        },
        onError: (e) => toast.error(e.message || "Échec de l'affectation groupée"),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Affectation</h1>
        <p className="text-sm text-muted-foreground">
          Affectez les élèves à une classe. Affectez-en un avec le menu de sa ligne, ou cochez-en
          plusieurs et affectez-les ensemble. Pour former des sections entières d'un coup, utilisez
          la Génération des classes.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <div className="space-y-1">
            <Label>Année scolaire</Label>
            <Select className="w-52" value={effectiveYear} onChange={(e) => setYearId(e.target.value)}>
              {(years || []).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                  {y.isCurrent ? ' (actuelle)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Niveau</Label>
            <Select
              className="w-52"
              value={levelId}
              onChange={(e) => {
                setLevelId(e.target.value);
                setSelected(new Set());
                setBulkClassId('');
              }}
            >
              <option value="">Sélectionner un niveau…</option>
              {(levels || []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.labelFr} ({l.cycle})
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {!levelId ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Choisissez un niveau pour voir ses élèves et les classes disponibles.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Aucun élève inscrit dans ce niveau / cette année pour l'instant. Validez d'abord les inscriptions.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Bulk toolbar — shown when rows are selected. */}
          {canWrite && someChecked && (
            <Card>
              <CardContent className="flex flex-wrap items-center gap-3 py-4">
                <Badge variant="secondary">{selected.size} sélectionné(s)</Badge>
                <Select
                  className="w-56"
                  value={bulkClassId}
                  onChange={(e) => setBulkClassId(e.target.value)}
                >
                  <option value="">Choisir une classe…</option>
                  {(classes || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName}
                    </option>
                  ))}
                </Select>
                <Button disabled={affectMany.isPending} onClick={() => runBulk(false)}>
                  <Users className="h-4 w-4" /> Affecter la sélection
                </Button>
                <Button
                  variant="outline"
                  disabled={affectMany.isPending}
                  onClick={() => runBulk(true)}
                >
                  Retirer l'affectation
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    {canWrite && (
                      <TableHead className="w-8">
                        <input type="checkbox" checked={allChecked} onChange={toggleAll} />
                      </TableHead>
                    )}
                    <TableHead>Élève</TableHead>
                    <TableHead>Massar</TableHead>
                    <TableHead>Classe</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((e) => (
                    <TableRow key={e.id}>
                      {canWrite && (
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={selected.has(e.id)}
                            onChange={() => toggle(e.id)}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-medium">
                        {e.student?.lastName} {e.student?.firstName}
                      </TableCell>
                      <TableCell>{e.student?.masarCode ?? '—'}</TableCell>
                      <TableCell>
                        <RowAffect enrollment={e} classes={classes} canWrite={canWrite} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

/** Per-row single affectation: a class dropdown + clear button. */
function RowAffect({ enrollment, classes, canWrite }) {
  const affect = useAffectEnrollment();

  if (!canWrite) {
    return enrollment.class ? (
      <Badge variant="success">{enrollment.class.displayName}</Badge>
    ) : (
      <span className="text-muted-foreground">— non affecté —</span>
    );
  }

  const onChange = (classId) =>
    affect.mutate(
      { id: enrollment.id, classId },
      {
        onSuccess: () => toast.success(classId ? 'Élève affecté' : 'Affectation retirée'),
        onError: (err) => toast.error(err.message || "Échec de l'affectation"),
      }
    );

  return (
    <div className="flex items-center gap-1">
      <Select
        className="h-8 w-44"
        value={enrollment.classId || ''}
        disabled={affect.isPending}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">— non affecté —</option>
        {(classes || []).map((c) => (
          <option key={c.id} value={c.id}>
            {c.displayName}
          </option>
        ))}
      </Select>
      {enrollment.classId && (
        <Button
          variant="ghost"
          size="icon"
          title="Retirer l'affectation"
          disabled={affect.isPending}
          onClick={() => onChange('')}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
