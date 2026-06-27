import { useState } from 'react';
import { Wand2, Plus, Trash2, Eye, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { levelsResource, academicYearsResource } from '@/lib/resources';
import { useGenerationPreview, useGenerateClasses } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Class generation = bulk affectation (module_01 §5.2).
 * Pick niveau + année → preview unassigned → define sections → distribute.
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Génération des classes</h1>
        <p className="text-sm text-muted-foreground">
          Formez des sections pour un niveau et répartissez les élèves inscrits entre elles
          (répartition équilibrée). Cela définit la classe de chaque élève — l'étape d'affectation.
        </p>
      </div>

      {/* Step 1 — pick niveau + année */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Choisir le niveau &amp; l'année</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <Label>Niveau</Label>
            <Select className="w-56" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              <option value="">Sélectionner un niveau…</option>
              {(levels || []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.labelFr} ({l.cycle})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Année scolaire</Label>
            <Select
              className="w-56"
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
            >
              <option value="">Sélectionner une année…</option>
              {(years || []).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                  {y.isCurrent ? ' (actuelle)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="outline" onClick={runPreview} disabled={preview.isPending}>
            <Eye className="h-4 w-4" /> Aperçu
          </Button>
        </CardContent>
      </Card>

      {/* Step 2 — preview result */}
      {previewData && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              2. {previewData.level.labelFr} — {previewData.academicYear.label}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge variant="secondary">
                <Users className="mr-1 h-3 w-3" /> {previewData.unassignedCount} non affecté(s)
              </Badge>
              <Badge variant="muted">{previewData.assignedCount} déjà affecté(s)</Badge>
              <Badge variant="muted">
                {previewData.existingClasses.length} section(s) existante(s)
              </Badge>
            </div>
            {previewData.existingClasses.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Existantes : {previewData.existingClasses.map((c) => c.displayName).join(', ')} — réutilisées
                si vous gardez le même libellé de section.
              </p>
            )}
            {unassigned === 0 && (
              <p className="text-sm text-amber-600">
                Aucun élève non affecté à répartir pour ce niveau / cette année.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3 — define sections + generate */}
      {previewData && canWrite && unassigned > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Définir les sections &amp; répartir</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              {unassigned} élèves seront répartis le plus équitablement possible entre ces sections.
            </p>
            <div className="space-y-2">
              {sections.map((s, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Libellé de section</Label>
                    <Input
                      className="w-40"
                      placeholder="RED"
                      value={s.section}
                      onChange={(e) => updateSection(i, 'section', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Capacité (optionnel)</Label>
                    <Input
                      type="number"
                      className="w-32"
                      placeholder="30"
                      value={s.capacity}
                      onChange={(e) => updateSection(i, 'capacity', e.target.value)}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground pb-2">
                    ≈ {Math.floor(unassigned / sections.length) + (i < unassigned % sections.length ? 1 : 0)}{' '}
                    élèves
                  </div>
                  {sections.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="mb-0.5"
                      onClick={() => removeSection(i)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={addSection}>
                <Plus className="h-4 w-4" /> Ajouter une section
              </Button>
              <Button onClick={runGenerate} disabled={generate.isPending}>
                <Wand2 className="h-4 w-4" />
                {generate.isPending ? 'Génération…' : 'Générer & répartir'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
