import { useState } from 'react';
import { Wand2, Plus, Trash2, Eye, Users, Check, SplitSquareHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn, selectableYears } from '@/lib/utils';
import { levelsResource, academicYearsResource } from '@/lib/resources';
import { useGenerationPreview, useGenerateClasses } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * La génération des classes — l'affectation en masse (module_01 §5.2).
 *
 * ------------------------------------------------------------------------
 * TROIS ÉTAPES, ET ON NE SAUTE PAS L'APERÇU.
 * ------------------------------------------------------------------------
 *
 * Répartir déplace des dizaines d'élèves d'un clic : l'écran montre donc
 * d'abord COMBIEN sont concernés, et ne propose les sections qu'ensuite. Les
 * étapes restent numérotées et visibles à vide — voir qu'il en reste deux
 * rassure plus qu'un écran qui grandit sans prévenir.
 *
 * Le nombre d'élèves attendu par section est calculé à côté de chaque libellé :
 * c'est la seule façon de voir qu'on a créé une section de trop avant de
 * l'avoir créée.
 */
export default function ClassGenerationPage() {
  const canWrite = useAuthStore((s) => s.can('class:write'));
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();

  const [levelId, setLevelId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [sections, setSections] = useState([{ section: 'RED', capacity: '' }]);

  const preview = useGenerationPreview();
  const generate = useGenerateClasses();
  const previewData = preview.data;

  const runPreview = () => {
    if (!levelId || !academicYearId) {
      toast.error("Sélectionnez d'abord un niveau et une année");
      return;
    }
    preview.mutate(
      { levelId, academicYearId },
      { onError: (err) => toast.error(err.message || "Échec de l'aperçu") }
    );
  };

  const addSection = () =>
    setSections((s) => [...s, { section: '', capacity: '' }]);
  const removeSection = (i) =>
    setSections((s) => s.filter((_, idx) => idx !== i));
  const updateSection = (i, key, value) =>
    setSections((s) => s.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)));

  const runGenerate = () => {
    const clean = sections
      .map((s) => ({
        section: s.section.trim(),
        ...(s.capacity ? { capacity: Number(s.capacity) } : {}),
      }))
      .filter((s) => s.section);
    if (!clean.length) {
      toast.error('Ajoutez au moins une section avec un libellé');
      return;
    }
    const labels = clean.map((s) => s.section);
    if (new Set(labels).size !== labels.length) {
      toast.error('Les libellés de section doivent être uniques');
      return;
    }
    generate.mutate(
      { levelId, academicYearId, sections: clean, mode: 'balanced' },
      {
        onSuccess: (res) => {
          toast.success(`${res.classes.length} section(s) générée(s), ${res.affected} élève(s) affecté(s)`);
          preview.mutate({ levelId, academicYearId }); // refresh counts
        },
        onError: (err) => toast.error(err.message || 'Échec de la génération'),
      }
    );
  };

  const unassigned = previewData?.unassignedCount ?? 0;
  const assigned = previewData?.assignedCount ?? 0;
  const inscrits = unassigned + assigned;

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <SplitSquareHorizontal className="h-4 w-4" /> Génération des classes
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
            {previewData
              ? `${previewData.level.labelFr} — ${previewData.academicYear.label}`
              : 'Répartir les élèves en sections'}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm opacity-90">
            {!previewData ? (
              <>
                Formez des sections pour un niveau et répartissez les élèves inscrits entre elles.
                C'est ce qui donne sa classe à chaque élève — l'étape d'affectation.
              </>
            ) : unassigned > 0 ? (
              <>
                <strong className="text-base tabular-nums">{unassigned}</strong> élève
                {unassigned > 1 ? 's' : ''} inscrit{unassigned > 1 ? 's' : ''} sans classe sur{' '}
                {inscrits}
              </>
            ) : (
              <>Tous les élèves inscrits de ce niveau ont déjà une classe.</>
            )}
          </p>

          {previewData && inscrits > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.round((assigned / inscrits) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {assigned}/{inscrits}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* ============================================ 1 — le niveau et l'année */}
      <Etape n={1} titre="Choisir le niveau & l'année">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-64">
            <Label className="text-xs">Niveau</Label>
            <Select className="h-11" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              <option value="">Sélectionner un niveau…</option>
              {(levels || []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.labelFr} ({l.cycle})
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-64">
            <Label className="text-xs">Année scolaire</Label>
            <Select
              className="h-11"
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
            >
              <option value="">Sélectionner une année…</option>
              {selectableYears(years, academicYearId).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                  {y.isCurrent ? ' (actuelle)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="outline" className="h-11" onClick={runPreview} disabled={preview.isPending}>
            <Eye className="h-4 w-4" /> {preview.isPending ? 'Aperçu…' : 'Aperçu'}
          </Button>
        </div>

        {!previewData && (
          <p className="mt-3.5 text-sm text-muted-foreground">
            L'aperçu ne crée rien : il compte les élèves inscrits à ce niveau qui n'ont pas encore
            de classe. Rien n'est écrit tant que vous n'avez pas lancé la répartition.
          </p>
        )}
      </Etape>

      {/* ============================================ 2 — ce que dit l'aperçu */}
      {previewData && (
        <Etape n={2} titre={`${previewData.level.labelFr} — ${previewData.academicYear.label}`}>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {/* Le chiffre qui décide de la suite est le seul en aplat plein. */}
            <div className={cn(
              'flex items-center gap-3 rounded-xl px-4 py-3 text-white',
              unassigned > 0 ? 'bg-amber-500' : 'bg-green-600'
            )}>
              {unassigned > 0
                ? <Users className="h-6 w-6 shrink-0" />
                : <Check className="h-6 w-6 shrink-0" strokeWidth={3} />}
              <span className="min-w-0">
                <span className="block text-2xl font-bold leading-none tabular-nums">
                  {previewData.unassignedCount}
                </span>
                <span className="text-xs font-semibold opacity-90">à répartir</span>
              </span>
            </div>
            <Tuile valeur={previewData.assignedCount} libelle="déjà affectés" />
            <Tuile valeur={previewData.existingClasses.length} libelle="sections existantes" />
          </div>

          {previewData.existingClasses.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Existantes : {previewData.existingClasses.map((c) => c.displayName).join(', ')} —
              réutilisées si vous gardez le même libellé de section.
            </p>
          )}
          {unassigned === 0 && (
            <p className="mt-3 text-sm text-muted-foreground">
              Il n'y a donc rien à répartir. Les élèves arrivés depuis peuvent l'être en rouvrant
              cet aperçu.
            </p>
          )}
        </Etape>
      )}

      {/* ============================================ 3 — les sections */}
      {previewData && canWrite && unassigned > 0 && (
        <Etape n={3} titre="Définir les sections & répartir">
          <p className="text-sm text-muted-foreground">
            {unassigned} élève{unassigned > 1 ? 's' : ''} ser{unassigned > 1 ? 'ont' : 'a'}{' '}
            réparti{unassigned > 1 ? 's' : ''} le plus équitablement possible entre ces sections.
          </p>

          <div className="mt-3.5 space-y-2">
            {sections.map((s, i) => {
              const part =
                Math.floor(unassigned / sections.length) + (i < unassigned % sections.length ? 1 : 0);
              return (
                <div
                  key={i}
                  className="flex flex-wrap items-end gap-3 rounded-2xl border bg-card px-3.5 py-3 shadow-sm"
                >
                  <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-44">
                    <Label className="text-xs">Libellé de section</Label>
                    <Input
                      className="h-11"
                      placeholder="RED"
                      value={s.section}
                      onChange={(e) => updateSection(i, 'section', e.target.value)}
                    />
                  </div>
                  <div className="w-32 space-y-1.5">
                    <Label className="text-xs">Capacité</Label>
                    <Input
                      type="number"
                      className="h-11 tabular-nums"
                      placeholder="30"
                      value={s.capacity}
                      onChange={(e) => updateSection(i, 'capacity', e.target.value)}
                    />
                  </div>
                  {/* Le nombre attendu, à côté du libellé : c'est là qu'on voit
                      qu'une section de plus donnerait des classes de douze. */}
                  <span className="mb-1.5 flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">
                    <Users className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="tabular-nums">≈ {part}</span> élèves
                  </span>
                  {sections.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="mb-1 ml-auto"
                      title="Retirer cette section"
                      onClick={() => removeSection(i)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={addSection}>
              <Plus className="h-4 w-4" /> Ajouter une section
            </Button>
            <Button className="ml-auto min-w-56" size="lg" onClick={runGenerate} disabled={generate.isPending}>
              <Wand2 className="h-4 w-4" />
              {generate.isPending ? 'Génération…' : 'Générer & répartir'}
            </Button>
          </div>
        </Etape>
      )}
    </div>
  );
}

/** Une étape, son numéro en pastille — la suite se lit sans être annoncée. */
function Etape({ n, titre, children }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground tabular-nums">
            {n}
          </span>
          <h2 className="text-base font-bold leading-tight">{titre}</h2>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function Tuile({ valeur, libelle }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-muted/60 px-4 py-3">
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-none tabular-nums">{valeur}</span>
        <span className="text-xs font-medium text-muted-foreground">{libelle}</span>
      </span>
    </div>
  );
}
