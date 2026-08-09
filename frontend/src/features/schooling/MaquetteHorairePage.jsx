import { useEffect, useMemo, useState } from 'react';
import {
  Clock, Save, Copy, FileSpreadsheet, Info, AlertTriangle, X, Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource, levelsResource } from '@/lib/resources';
import {
  useMaquette, useMaquetteApercu, useSaveMaquette, useCopyMaquette,
} from './maquette.api';

/**
 * La maquette horaire — combien d'heures chaque niveau doit à chaque unité,
 * par semaine.
 *
 * On REMPLIT une grille, on ne l'assemble pas : toutes les unités sont
 * affichées, y compris à zéro, et le responsable pédagogique recopie une
 * colonne de chiffres depuis son document officiel. Obliger à « ajouter une
 * unité » avant d'en saisir le volume aurait ajouté un geste par ligne pour
 * rien.
 *
 * UN SEUL bouton d'enregistrement, contrairement aux autres écrans du
 * référentiel : une maquette est UNE décision — « voilà la répartition de
 * l'année » — et une grille à moitié enregistrée se lit comme une grille
 * voulue.
 *
 * L'aperçu de droite est ce qu'on vient vraiment chercher en septembre : le
 * niveau dont la grille est restée vide. Consulté niveau par niveau, ce trou
 * resterait invisible.
 */

export default function MaquetteHorairePage() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: years } = academicYearsResource.useList();
  const { data: levels } = levelsResource.useList();

  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const [levelId, setLevelId] = useState('');

  const yearId = academicYearId || currentYear?.id || '';
  const niveaux = useMemo(() => (levels ?? []).filter((l) => l.isActive !== false), [levels]);
  const level = niveaux.find((l) => l.id === levelId) ?? niveaux[0];

  const { data, isLoading } = useMaquette(
    level && yearId ? { levelId: level.id, academicYearId: yearId } : undefined
  );
  const { data: apercu } = useMaquetteApercu(yearId ? { academicYearId: yearId } : undefined);
  const save = useSaveMaquette();
  const [copying, setCopying] = useState(false);

  // Le brouillon : on modifie toute la grille puis on enregistre d'un geste.
  const [draft, setDraft] = useState({});
  useEffect(() => {
    setDraft(Object.fromEntries((data?.lignes ?? []).map((l) => [l.unite.id, String(l.heures)])));
  }, [data]);

  const lignes = data?.lignes ?? [];
  const total = useMemo(
    () => Math.round(Object.values(draft).reduce((s, v) => s + (Number(v) || 0), 0) * 100) / 100,
    [draft]
  );
  const enseignees = Object.values(draft).filter((v) => Number(v) > 0).length;

  const dirty = lignes.some((l) => (Number(draft[l.unite.id]) || 0) !== l.heures);

  const submit = () =>
    save.mutate(
      {
        academicYearId: yearId,
        levelId: level.id,
        lignes: lignes.map((l) => ({
          uniteId: l.unite.id,
          heures: Number(draft[l.unite.id]) || 0,
          note: l.note ?? null,
        })),
      },
      {
        onSuccess: () => toast.success('Maquette enregistrée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  const exporter = () =>
    downloadCsv(
      `maquette-${level?.labelFr ?? ''}.csv`,
      ['Unité', 'Heures / semaine'],
      lignes.map((l) => [l.unite.labelFr, draft[l.unite.id] ?? 0])
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Maquette horaire</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Les heures dues chaque semaine par un niveau, unité par unité.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-auto min-w-32" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Niveau</Label>
            <Select className="w-auto min-w-32" value={level?.id ?? ''}
              onChange={(e) => setLevelId(e.target.value)}>
              {niveaux.map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* ---------------------------------------------------- la grille */}
        <div className="space-y-3">
          {canWrite && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="outline" onClick={() => setCopying(true)} disabled={niveaux.length < 2}>
                <Copy className="h-4 w-4" /> Copier un niveau
              </Button>
              <Button variant="outline" onClick={exporter} disabled={!lignes.length}>
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
              </Button>
              <Button onClick={submit} disabled={!dirty || save.isPending}>
                <Save className="h-4 w-4" />
                {save.isPending ? 'Enregistrement…' : 'Enregistrer la maquette'}
              </Button>
            </div>
          )}

          <Card className="overflow-hidden">
            <CardContent className="p-0">
              {isLoading ? (
                <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
              ) : !lignes.length ? (
                <div className="space-y-2 p-10 text-center text-sm text-muted-foreground">
                  <p>Aucune unité d'enseignement au référentiel.</p>
                  <a href="/settings/unites" className="inline-block text-primary underline">
                    Créer les unités
                  </a>
                </div>
              ) : (
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="[&>th]:border-b [&>th]:bg-muted/50 [&>th]:px-3 [&>th]:py-3 [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                      <th className="text-left">Unité d'enseignement</th>
                      <th className="w-[180px] text-center">Heures / semaine</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lignes.map((l) => {
                      const v = draft[l.unite.id] ?? '0';
                      const actif = Number(v) > 0;
                      return (
                        <tr key={l.unite.id} className="border-b last:border-0 hover:bg-muted/20">
                          <td className="px-3 py-2">
                            <span className="flex items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-sm"
                                style={{ background: l.unite.colorBg || 'var(--muted)' }}
                              />
                              <span className={cn('font-medium', !actif && 'text-muted-foreground')}>
                                {l.unite.labelFr}
                              </span>
                              {l.unite.labelAr && (
                                <span className="text-xs text-muted-foreground" dir="rtl">
                                  {l.unite.labelAr}
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            {/* Le pas de 0,5 : une heure et demie de sport est
                                banale, et c'est pour ça que les heures ne sont
                                pas un entier. */}
                            <Input
                              type="number"
                              step="0.5"
                              min="0"
                              max="40"
                              className={cn(
                                'h-9 text-center tabular-nums',
                                !actif && 'bg-muted/40 text-muted-foreground'
                              )}
                              value={v}
                              disabled={!canWrite}
                              onChange={(e) =>
                                setDraft((d) => ({ ...d, [l.unite.id]: e.target.value }))}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="[&>td]:border-t-2 [&>td]:bg-muted/40 [&>td]:px-3 [&>td]:py-3 [&>td]:font-semibold">
                      <td>
                        Total hebdomadaire
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {enseignees} unité{enseignees > 1 ? 's' : ''} enseignée
                          {enseignees > 1 ? 's' : ''}
                        </span>
                      </td>
                      <td className="text-center tabular-nums">{total} h</td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </CardContent>
          </Card>

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Une unité à <strong>0 h</strong> n'est pas enseignée à ce niveau — elle reste affichée
            pour qu'on puisse la remplir, mais rien n'est conservé en base. Le total se recalcule,
            il ne se saisit pas.
          </p>
        </div>

        {/* --------------------------------------------------- l'aperçu */}
        <Card className="h-fit">
          <CardContent className="space-y-3 p-4">
            <div>
              <p className="text-sm font-semibold">Toute l'école</p>
              <p className="text-xs text-muted-foreground">
                Le total hebdomadaire de chaque niveau. C'est ici qu'on repère la grille oubliée.
              </p>
            </div>

            <div className="space-y-1">
              {(apercu?.levels ?? []).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLevelId(l.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors',
                    l.id === level?.id ? 'bg-muted' : 'hover:bg-muted/50'
                  )}
                >
                  <span className="flex items-center gap-2 truncate">
                    {l.vide
                      ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      : <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                    <span className="truncate">{l.labelFr}</span>
                  </span>
                  <span className={cn(
                    'shrink-0 tabular-nums',
                    l.vide ? 'text-amber-700' : 'text-muted-foreground'
                  )}>
                    {l.vide ? '—' : `${l.total} h`}
                  </span>
                </button>
              ))}
              {!(apercu?.levels ?? []).length && (
                <p className="py-4 text-center text-xs text-muted-foreground">Aucun niveau actif.</p>
              )}
            </div>

            {(apercu?.levels ?? []).some((l) => l.vide) && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {(apercu.levels).filter((l) => l.vide).length} niveau(x) sans maquette. L'emploi du
                temps ne saura pas quoi y placer, ni quand il est complet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {copying && (
        <CopieDialog
          niveaux={niveaux.filter((l) => l.id !== level?.id)}
          academicYearId={yearId}
          toLevelId={level?.id}
          toLabel={level?.labelFr}
          onClose={() => setCopying(false)}
        />
      )}
    </div>
  );
}

function CopieDialog({ niveaux, academicYearId, toLevelId, toLabel, onClose }) {
  const copy = useCopyMaquette();
  const [fromLevelId, setFrom] = useState(niveaux[0]?.id ?? '');

  const submit = () =>
    copy.mutate(
      { academicYearId, fromLevelId, toLevelId },
      {
        onSuccess: () => { toast.success('Maquette recopiée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Copier un niveau"
        description={`Reprendre la maquette d'un autre niveau sur ${toLabel ?? '—'}.`}
      />
      <div className="space-y-1">
        <Label className="text-xs">Copier depuis</Label>
        <Select value={fromLevelId} onChange={(e) => setFrom(e.target.value)}>
          {niveaux.map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
        </Select>
        <p className="pt-2 text-xs text-muted-foreground">
          Le niveau affiché doit être vide : recopier par-dessus écraserait un travail déjà fait,
          et c'est un refus plutôt qu'une surprise.
        </p>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={copy.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!fromLevelId || copy.isPending}>
          <Copy className="h-4 w-4" /> {copy.isPending ? 'Copie…' : 'Copier'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
