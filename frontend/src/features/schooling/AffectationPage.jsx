import { useState } from 'react';
import { Users, X, LayoutGrid, ArrowRight, UserRoundX, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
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
 * Affectation — mettre des élèves dans une classe.
 *
 * ------------------------------------------------------------------------
 * CE QUE L'ÉCRAN DOIT FAIRE VOIR EN PREMIER : QUI N'A PAS DE CLASSE.
 * ------------------------------------------------------------------------
 *
 * C'est le seul chiffre qui décide du travail restant, et il était introuvable :
 * il fallait parcourir la colonne « Classe » à la recherche des « — non affecté — »
 * dispersés au milieu des lignes déjà faites. Il est maintenant dans l'en-tête,
 * avec une barre d'avancement, et chaque ligne sans classe porte un aplat ambre.
 *
 * DEUX GESTES, ET ILS NE SE GÊNENT PAS. Un seul élève : la liste de sa ligne.
 * Plusieurs : on coche, et la barre groupée n'apparaît QUE quand une case l'est —
 * une barre d'actions groupées affichée en permanence sur un écran où l'on
 * affecte le plus souvent un élève à la fois n'est qu'un bandeau mort.
 *
 * Le NIVEAU est obligatoire avant toute chose : une classe appartient à un
 * niveau, et proposer la liste complète des classes de l'école ferait de la
 * première erreur de frappe une affectation en CP d'un élève de 3e.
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

  const affectes = rows.filter((r) => r.classId).length;
  const sansClasse = rows.length - affectes;
  const pct = rows.length ? Math.round((affectes / rows.length) * 100) : 0;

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
    <div className={cn('space-y-5', canWrite && someChecked && 'pb-24')}>
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-2xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <LayoutGrid className="h-4 w-4" /> Affectation
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {!levelId
                  ? 'Élèves par classe'
                  : isLoading
                    ? '…'
                    : sansClasse === 0
                      ? `Les ${rows.length} élèves ont une classe`
                      : <><span className="tabular-nums">{sansClasse}</span> élève{sansClasse > 1 ? 's' : ''} sans classe</>}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {!levelId
                  ? 'Choisissez un niveau : une classe appartient à un niveau, la liste des classes en dépend.'
                  : `sur ${rows.length} inscrit${rows.length > 1 ? 's' : ''} à ce niveau`}
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <span className="block text-xs font-semibold uppercase tracking-wider opacity-80">
                  Année scolaire
                </span>
                <select
                  value={effectiveYear}
                  onChange={(e) => setYearId(e.target.value)}
                  className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
                >
                  {(years || []).map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.label}{y.isCurrent ? ' (actuelle)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <span className="block text-xs font-semibold uppercase tracking-wider opacity-80">
                  Niveau
                </span>
                <select
                  value={levelId}
                  onChange={(e) => {
                    setLevelId(e.target.value);
                    setSelected(new Set());
                    setBulkClassId('');
                  }}
                  className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
                >
                  <option value="">Sélectionner un niveau…</option>
                  {(levels || []).map((l) => (
                    <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* La barre d'avancement : le travail restant, lisible sans lire. */}
          {levelId && !isLoading && rows.length > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {affectes}/{rows.length}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* ============================================================ la liste */}
      {!levelId ? (
        <EtatVide
          icone={LayoutGrid}
          titre="Choisissez un niveau"
          texte="Une classe appartient à un seul niveau : sans ce choix, la liste des classes
                 proposées serait celle de toute l'école, et la première erreur de frappe
                 enverrait un élève de 3e en CP."
        />
      ) : isLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EtatVide
          icone={Users}
          titre="Aucun élève à ce niveau"
          texte="On n'affecte que des élèves déjà inscrits : un dossier d'admission ne crée
                 l'inscription qu'une fois validé et encaissé. Validez d'abord les inscriptions
                 de ce niveau, elles apparaîtront ici."
        />
      ) : (
        <>
          {/* Un rappel quand tout est fait : sinon on doute d'avoir bien filtré. */}
          {sansClasse === 0 && (
            <Card className="border-emerald-300 bg-emerald-50">
              <CardContent className="flex items-center gap-3 p-4 text-sm text-emerald-900">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <CheckCheck className="h-5 w-5" />
                </span>
                <span>
                  <strong>Ce niveau est entièrement affecté.</strong> Les {rows.length} élèves
                  apparaîtront à l'appel et sur les feuilles de notes de leur classe.
                </span>
              </CardContent>
            </Card>
          )}

          <Card className="overflow-hidden">
            <CardContent className="overflow-x-auto p-0">
              <Table className="min-w-[620px]">
                <TableHeader>
                  <TableRow>
                    {canWrite && (
                      <TableHead className="w-10">
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          title="Tout cocher"
                          checked={allChecked}
                          onChange={toggleAll}
                        />
                      </TableHead>
                    )}
                    <TableHead>Élève</TableHead>
                    <TableHead>Massar</TableHead>
                    <TableHead>Classe</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((e) => {
                    const coche = selected.has(e.id);
                    return (
                      <TableRow key={e.id} className={cn(coche && 'bg-primary/[0.06]')}>
                        {canWrite && (
                          <TableCell>
                            <input
                              type="checkbox"
                              className="h-4 w-4"
                              checked={coche}
                              onChange={() => toggle(e.id)}
                            />
                          </TableCell>
                        )}
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {/* Les initiales : reconnaître une ligne au balayage. */}
                            <span
                              className={cn(
                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                e.classId
                                  ? 'bg-muted text-muted-foreground'
                                  : 'bg-amber-500 text-white'
                              )}
                            >
                              {`${(e.student?.lastName ?? '?')[0] ?? ''}${(e.student?.firstName ?? '')[0] ?? ''}`.toUpperCase()}
                            </span>
                            <span className="truncate font-semibold">
                              {e.student?.lastName} {e.student?.firstName}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                          {e.student?.masarCode ?? '—'}
                        </TableCell>
                        <TableCell>
                          <RowAffect enrollment={e} classes={classes} canWrite={canWrite} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {/* ------------------------------------------ la barre d'action groupée
          Collée en bas : sur un niveau de deux cents élèves, on coche en
          descendant, et la barre serait autrement remontée hors de l'écran au
          moment précis où l'on vient de finir de cocher. */}
      {canWrite && someChecked && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm">
              <span className="rounded-full bg-primary px-3 py-1 text-sm font-bold tabular-nums text-primary-foreground">
                {selected.size}
              </span>
              <span className="text-muted-foreground">
                élève{selected.size > 1 ? 's' : ''} sélectionné{selected.size > 1 ? 's' : ''}
              </span>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline"
              >
                Tout décocher
              </button>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                className="h-11 w-56"
                value={bulkClassId}
                onChange={(e) => setBulkClassId(e.target.value)}
              >
                <option value="">Choisir une classe…</option>
                {(classes || []).map((c) => (
                  <option key={c.id} value={c.id}>{c.displayName}</option>
                ))}
              </Select>
              <Button className="h-11" disabled={affectMany.isPending} onClick={() => runBulk(false)}>
                <ArrowRight className="h-4 w-4" /> Affecter la sélection
              </Button>
              <Button
                variant="outline"
                className="h-11"
                disabled={affectMany.isPending}
                onClick={() => runBulk(true)}
              >
                <UserRoundX className="h-4 w-4" /> Retirer l'affectation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Un vide qui dit POURQUOI il est vide, et quel geste le remplit. */
function EtatVide({ icone: Icone, titre, texte }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
        <Icone className="h-10 w-10 opacity-40" />
        <p className="text-base font-semibold">{titre}</p>
        <p className="max-w-lg text-sm text-muted-foreground">{texte}</p>
      </CardContent>
    </Card>
  );
}

/** L'affectation d'une seule ligne : une liste de classes + un bouton pour retirer. */
function RowAffect({ enrollment, classes, canWrite }) {
  const affect = useAffectEnrollment();

  if (!canWrite) {
    return enrollment.class ? (
      <span className="inline-flex rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
        {enrollment.class.displayName}
      </span>
    ) : (
      <span className="inline-flex rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
        Sans classe
      </span>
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
      {/* Une liste sans classe choisie porte un contour ambre : c'est un trou à
          combler, et il doit se repérer en balayant la colonne. */}
      <Select
        className={cn(
          'h-10 w-48',
          !enrollment.classId && 'border-amber-400 bg-amber-50 font-semibold text-amber-800'
        )}
        value={enrollment.classId || ''}
        disabled={affect.isPending}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">— Sans classe —</option>
        {(classes || []).map((c) => (
          <option key={c.id} value={c.id}>{c.displayName}</option>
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
