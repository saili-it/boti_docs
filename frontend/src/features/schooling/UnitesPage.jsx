import { useEffect, useMemo, useState } from 'react';
import { Layers3, Trash2, X, Save, ImageIcon, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { Toggle, SaveButton, GestionHeader, COL, HEAD } from './referentiel.ui';
import { disciplines, unites } from './teaching.api';

/**
 * Les unités d'enseignement — « Français », « Arabe », « Mathématiques ».
 *
 * C'est le niveau que l'emploi du temps affiche et colore, et celui auquel un
 * poste de professeur se rattache. La MATIÈRE, en dessous, est ce qui reçoit
 * une note (« Dictée/orthographe ») ; elle a son propre écran.
 *
 * L'édition se fait EN LIGNE, pas dans un dialogue : on saisit un référentiel
 * d'une trentaine de lignes d'un coup, et ouvrir une fenêtre par ligne rendrait
 * ce travail-là insupportable. Chaque ligne garde son propre bouton
 * d'enregistrement, et ne s'allume que si elle a changé.
 */

export default function UnitesPage() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: famData } = disciplines.useList();
  const [adding, setAdding] = useState(false);

  const { data, isLoading } = unites.useList();
  const update = unites.useUpdate();
  const remove = unites.useRemove();

  const rows = useMemo(() => data?.unites ?? [], [data]);
  const families = famData?.disciplines ?? [];
  const missing = rows.filter((u) => u.isActive && !u.labelMassar).length;

  const del = (u) => {
    const n = u._count?.subjects ?? 0;
    const warn = n
      ? `Supprimer « ${u.labelFr} » supprimera aussi ses ${n} matière(s). Continuer ?`
      : `Supprimer « ${u.labelFr} » ?`;
    if (!window.confirm(warn)) return;
    remove.mutate(u.id, {
      onSuccess: () => toast.success('Unité supprimée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  const exportCsv = () =>
    downloadCsv(
      'unites-enseignement',
      ['Intitulé', 'Intitulé (Arabe)', 'Intitulé (Massar)', 'Discipline', 'RTL', 'Couleur fond', 'Couleur texte', 'Actif'],
      rows.map((u) => [
        u.labelFr, u.labelAr, u.labelMassar, u.discipline?.label,
        u.isRtl ? 'oui' : 'non', u.colorBg, u.colorText, u.isActive ? 'oui' : 'non',
      ])
    );

  return (
    <div className="space-y-4">
      <GestionHeader
        title="Gestion des unités d'enseignement"
        missing={missing}
        total={rows.length}
        what="matière"
        canWrite={canWrite}
        addLabel="Nouvelle unité"
        onAdd={() => setAdding(true)}
        onExport={exportCsv}
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <Layers3 className="h-8 w-8" />
            <p>
              Aucune unité. Commencez par les grandes matières — Arabe, Français, Mathématiques —
              puis détaillez-les depuis le menu Matières.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className={cn(HEAD, 'w-14')} />
                  <TableHead className={HEAD}>Intitulé</TableHead>
                  <TableHead className={HEAD}>Intitulé(Arabe)</TableHead>
                  <TableHead className={HEAD}>Intitulé(Massar)</TableHead>
                  <TableHead className={HEAD}>Discipline</TableHead>
                  <TableHead className={cn(HEAD, 'w-16')}>RTL</TableHead>
                  <TableHead className={cn(HEAD, 'w-56')}>Couleurs EDT</TableHead>
                  <TableHead className={cn(HEAD, 'w-16')}>Actif</TableHead>
                  <TableHead className={cn(HEAD, 'w-28')}>Sauvegarder</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <UniteRow
                    key={u.id}
                    unite={u}
                    families={families}
                    canWrite={canWrite}
                    save={update}
                    onDelete={() => del(u)}
                  />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Une unité est ce que l'emploi du temps affichera — d'où ses deux couleurs, le fond et le
        texte : un fond sombre demande un texte clair, et un contraste choisi au hasard rend la
        grille illisible. <strong>RTL</strong> marque une unité qui s'écrit de droite à gauche.
      </p>

      {adding && <UniteDialog families={families} onClose={() => setAdding(false)} />}
    </div>
  );
}

function UniteRow({ unite, families, canWrite, save, onDelete }) {
  const [form, setForm] = useState(unite);
  // Si la liste se recharge (une autre ligne enregistrée, un filtre changé), la
  // ligne repart de la vérité serveur — sinon elle garderait un brouillon dont
  // plus personne ne sait s'il a été enregistré.
  useEffect(() => setForm(unite), [unite]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = ['labelFr', 'labelAr', 'labelMassar', 'disciplineId', 'isRtl', 'colorBg', 'colorText', 'isActive']
    .some((k) => (form[k] ?? '') !== (unite[k] ?? ''));

  const submit = () =>
    save.mutate(
      {
        id: unite.id,
        labelFr: form.labelFr,
        labelAr: form.labelAr || null,
        labelMassar: form.labelMassar || null,
        disciplineId: form.disciplineId || null,
        isRtl: !!form.isRtl,
        colorBg: form.colorBg || null,
        colorText: form.colorText || null,
        isActive: !!form.isActive,
      },
      {
        onSuccess: () => toast.success(`« ${form.labelFr} » enregistrée`),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <TableRow className={cn('align-middle', form.isActive ? '' : 'opacity-60')}>
      <TableCell className={cn(COL, 'text-center')}>
        {/* La vignette de l'unité. Le téléversement viendra avec le module
            Documents ; l'emplacement est là pour que la colonne existe déjà. */}
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground">
          <ImageIcon className="h-4 w-4" />
        </span>
      </TableCell>
      <TableCell className={COL}>
        <Input className="min-w-36" value={form.labelFr ?? ''} disabled={!canWrite}
          onChange={(e) => set('labelFr')(e.target.value)} />
      </TableCell>
      <TableCell className={COL}>
        <Input dir="rtl" className="min-w-36" value={form.labelAr ?? ''} disabled={!canWrite}
          onChange={(e) => set('labelAr')(e.target.value)} />
      </TableCell>
      <TableCell className={COL}>
        <Input className="min-w-32" placeholder="Titre Massar" value={form.labelMassar ?? ''}
          disabled={!canWrite} onChange={(e) => set('labelMassar')(e.target.value)} />
      </TableCell>
      <TableCell className={COL}>
        <Select className="min-w-40" value={form.disciplineId ?? ''} disabled={!canWrite}
          onChange={(e) => set('disciplineId')(e.target.value)}>
          <option value="">Discipline</option>
          {families.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </Select>
      </TableCell>
      <TableCell className={cn(COL, 'text-center')}>
        <Toggle checked={form.isRtl} disabled={!canWrite} onChange={set('isRtl')}
          title="Écriture de droite à gauche" />
      </TableCell>
      <TableCell className={COL}>
        <div className="flex items-center justify-center gap-2">
          <ColorField value={form.colorBg} disabled={!canWrite} onChange={set('colorBg')} title="Couleur de fond" />
          <ColorField value={form.colorText} disabled={!canWrite} onChange={set('colorText')} title="Couleur du texte" />
        </div>
      </TableCell>
      <TableCell className={cn(COL, 'text-center')}>
        <Toggle checked={form.isActive} disabled={!canWrite} onChange={set('isActive')} />
      </TableCell>
      <TableCell className={cn(COL, 'text-center')}>
        {canWrite && (
          <div className="flex items-center justify-center gap-1">
            <SaveButton disabled={!dirty || save.isPending} onClick={submit} />
            <Button variant="ghost" size="icon" title="Supprimer" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}

/**
 * Une pastille de couleur suivie de son code.
 *
 * Les deux, parce qu'ils servent à deux gestes différents : la pastille pour
 * choisir à l'œil, le code pour coller celui de la charte de l'école.
 */
function ColorField({ value, onChange, disabled, title }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-1.5 py-1"
      title={title}
    >
      <input
        type="color"
        value={value || '#ffffff'}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
      />
      <input
        value={value || ''}
        disabled={disabled}
        placeholder="#______"
        onChange={(e) => onChange(e.target.value)}
        className="w-[4.75rem] border-0 bg-transparent p-0 font-mono text-xs outline-none"
      />
    </span>
  );
}

function UniteDialog({ families, onClose }) {
  const create = unites.useCreate();
  const [form, setForm] = useState({
    labelFr: '', labelAr: '', labelMassar: '', disciplineId: '',
    isRtl: false, colorBg: '#0051f1', colorText: '#ffffff',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = () =>
    create.mutate(
      {
        labelFr: form.labelFr.trim(),
        labelAr: form.labelAr.trim() || null,
        labelMassar: form.labelMassar.trim() || null,
        disciplineId: form.disciplineId || null,
        isRtl: form.isRtl,
        colorBg: form.colorBg,
        colorText: form.colorText,
      },
      {
        onSuccess: () => { toast.success('Unité créée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader title="Nouvelle unité" description="Ce que l'emploi du temps affichera." />
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Intitulé</Label>
            <Input autoFocus value={form.labelFr} onChange={set('labelFr')} placeholder="Français" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Intitulé (Arabe)</Label>
            <Input dir="rtl" value={form.labelAr} onChange={set('labelAr')} placeholder="وحدة اللغة الفرنسية" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Intitulé (Massar)</Label>
            <Input value={form.labelMassar} onChange={set('labelMassar')} placeholder="Optionnel" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Discipline</Label>
            <Select value={form.disciplineId} onChange={set('disciplineId')}>
              <option value="">Discipline</option>
              {families.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-5">
          <div className="space-y-1">
            <Label className="text-xs">Couleurs EDT</Label>
            <div className="flex items-center gap-2">
              <ColorField value={form.colorBg} onChange={(v) => setForm((f) => ({ ...f, colorBg: v }))} title="Fond" />
              <ColorField value={form.colorText} onChange={(v) => setForm((f) => ({ ...f, colorText: v }))} title="Texte" />
              <span className="rounded px-2 py-1 text-xs font-medium"
                style={{ background: form.colorBg, color: form.colorText }}>
                {form.labelFr || 'Aperçu'}
              </span>
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 pb-1 text-sm">
            <Toggle checked={form.isRtl} onChange={(v) => setForm((f) => ({ ...f, isRtl: v }))} />
            RTL
          </label>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!form.labelFr.trim() || create.isPending}>
          <Save className="h-4 w-4" /> {create.isPending ? 'Création…' : 'Créer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
