import { useEffect, useMemo, useState } from 'react';
import {
  Layers3, Trash2, X, Save, ImageIcon, Info, Plus, FileSpreadsheet, AlertTriangle,
} from 'lucide-react';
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
import { Toggle, SaveButton, COL, HEAD } from './referentiel.ui';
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
 *
 * ------------------------------------------------------------------------
 * L'AVERTISSEMENT MASSAR RESTE, ET IL SE VOIT DE LOIN.
 * ------------------------------------------------------------------------
 *
 * Tant qu'une unité active n'a pas son titre Massar, l'écran le dit en tête ET
 * sur la ligne fautive. C'est le choix de la plateforme de référence, et il est
 * bon : cette colonne bloquera l'export des notes en fin de trimestre, et on
 * préfère le dire des mois à l'avance plutôt que le jour où l'export échoue.
 * Le compte en tête sert à savoir combien il en reste ; le marqueur sur la
 * ligne sert à savoir lesquelles — les deux sont nécessaires.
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
  const actives = rows.filter((u) => u.isActive).length;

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
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <Layers3 className="h-4 w-4" /> Référentiel
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Unités d'enseignement
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {!rows.length
                  ? 'Aucune unité au référentiel'
                  : <>
                    <span className="tabular-nums">{rows.length}</span> unité
                    {rows.length > 1 ? 's' : ''}, dont{' '}
                    <span className="tabular-nums">{actives}</span> active
                    {actives > 1 ? 's' : ''}
                  </>}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-primary transition hover:bg-white/90"
                >
                  <Plus className="h-4 w-4" /> Nouvelle unité
                </button>
              )}
              <button
                type="button"
                onClick={exportCsv}
                disabled={!rows.length}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
            </div>
          </div>

          {/* L'avancement du référentiel, c'est le titre Massar : sans lui la
              ligne existe mais ne s'exportera pas. */}
          {actives > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.round(((actives - missing) / actives) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-bold tabular-nums">
                {actives - missing}/{actives}
              </span>
            </div>
          )}
        </div>
      </Card>

      {missing > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {missing} unité{missing > 1 ? 's' : ''} active{missing > 1 ? 's' : ''} sans titre
            Massar. Cette information est nécessaire pour l'export des notes — les lignes
            concernées sont marquées ci-dessous.
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <Layers3 className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucune unité d'enseignement</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Tout part d'ici : l'emploi du temps, la maquette horaire et les bulletins n'affichent
              que des unités. Commencez par les grandes matières — Arabe, Français,
              Mathématiques — puis détaillez-les depuis le menu Matières.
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
                  <TableHead className={cn(HEAD, 'w-72')}>Couleurs EDT</TableHead>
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
        grille illisible. L'aperçu à droite des pastilles montre exactement ce que la grille
        affichera. <strong>RTL</strong> marque une unité qui s'écrit de droite à gauche.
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
  const massarManquant = form.isActive && !form.labelMassar;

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
    <TableRow className={cn(
      'align-middle transition-colors',
      // Une ligne modifiée mais pas encore enregistrée se distingue d'une ligne
      // à jour : sur trente lignes éditables, c'est la seule façon de savoir où
      // l'on en est avant de quitter l'écran.
      dirty ? 'bg-amber-50' : 'hover:bg-muted/20',
      form.isActive ? '' : 'opacity-60'
    )}>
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
        {massarManquant && (
          <span className="mt-1 inline-block rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            Requis pour l'export
          </span>
        )}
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
          {/* L'aperçu vaut mieux qu'un code hexadécimal : c'est la case telle
              qu'elle apparaîtra dans l'emploi du temps, contraste compris. */}
          <span
            className="max-w-24 truncate rounded-md px-2 py-1 text-xs font-semibold"
            style={{ background: form.colorBg || 'var(--muted)', color: form.colorText || 'inherit' }}
            dir={form.isRtl ? 'rtl' : 'ltr'}
          >
            {form.labelFr || 'Aperçu'}
          </span>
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Intitulé</Label>
            <Input className="h-11" autoFocus value={form.labelFr} onChange={set('labelFr')} placeholder="Français" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Intitulé (Arabe)</Label>
            <Input className="h-11" dir="rtl" value={form.labelAr} onChange={set('labelAr')} placeholder="وحدة اللغة الفرنسية" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Intitulé (Massar)</Label>
            <Input className="h-11" value={form.labelMassar} onChange={set('labelMassar')} placeholder="Optionnel" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Discipline</Label>
            <Select className="h-11" value={form.disciplineId} onChange={set('disciplineId')}>
              <option value="">Discipline</option>
              {families.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-5">
          <div className="space-y-1">
            <Label className="text-xs">Couleurs EDT</Label>
            <div className="flex flex-wrap items-center gap-2">
              <ColorField value={form.colorBg} onChange={(v) => setForm((f) => ({ ...f, colorBg: v }))} title="Fond" />
              <ColorField value={form.colorText} onChange={(v) => setForm((f) => ({ ...f, colorText: v }))} title="Texte" />
              <span className="rounded-md px-2 py-1 text-xs font-semibold"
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
