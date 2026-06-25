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
      toast.error('Select a niveau and an année first');
      return;
    }
    preview.mutate(
      { levelId, academicYearId },
      { onError: (err) => toast.error(err.message || 'Preview failed') }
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
      toast.error('Add at least one section with a label');
      return;
    }
    const labels = clean.map((s) => s.section);
    if (new Set(labels).size !== labels.length) {
      toast.error('Section labels must be unique');
      return;
    }
    generate.mutate(
      { levelId, academicYearId, sections: clean, mode: 'balanced' },
      {
        onSuccess: (res) => {
          toast.success(`Generated ${res.classes.length} section(s), affected ${res.affected} students`);
          preview.mutate({ levelId, academicYearId }); // refresh counts
        },
        onError: (err) => toast.error(err.message || 'Generation failed'),
      }
    );
  };

  const unassigned = previewData?.unassignedCount ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Class generation</h1>
        <p className="text-sm text-muted-foreground">
          Form sections for a niveau and distribute enrolled students across them (balanced
          split). This sets each student's class — the affectation step.
        </p>
      </div>

      {/* Step 1 — pick niveau + année */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Choose niveau &amp; année</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <Label>Niveau</Label>
            <Select className="w-56" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              <option value="">Select a niveau…</option>
              {(levels || []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.labelFr} ({l.cycle})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Academic year</Label>
            <Select
              className="w-56"
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
            >
              <option value="">Select an année…</option>
              {(years || []).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                  {y.isCurrent ? ' (current)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="outline" onClick={runPreview} disabled={preview.isPending}>
            <Eye className="h-4 w-4" /> Preview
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
                <Users className="mr-1 h-3 w-3" /> {previewData.unassignedCount} unassigned
              </Badge>
              <Badge variant="muted">{previewData.assignedCount} already assigned</Badge>
              <Badge variant="muted">
                {previewData.existingClasses.length} existing section(s)
              </Badge>
            </div>
            {previewData.existingClasses.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Existing: {previewData.existingClasses.map((c) => c.displayName).join(', ')} — reused
                if you keep the same section label.
              </p>
            )}
            {unassigned === 0 && (
              <p className="text-sm text-amber-600">
                No unassigned students to distribute for this niveau / année.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3 — define sections + generate */}
      {previewData && canWrite && unassigned > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Define sections &amp; distribute</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              {unassigned} students will be split as evenly as possible across these sections.
            </p>
            <div className="space-y-2">
              {sections.map((s, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Section label</Label>
                    <Input
                      className="w-40"
                      placeholder="RED"
                      value={s.section}
                      onChange={(e) => updateSection(i, 'section', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Capacity (optional)</Label>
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
                    students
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
                <Plus className="h-4 w-4" /> Add section
              </Button>
              <Button onClick={runGenerate} disabled={generate.isPending}>
                <Wand2 className="h-4 w-4" />
                {generate.isPending ? 'Generating…' : 'Generate & distribute'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
