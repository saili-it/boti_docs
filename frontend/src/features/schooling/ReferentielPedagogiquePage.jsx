import { useEffect, useMemo, useState } from 'react';
import {
  Layers3, BookOpen, UserCheck, Plus, Trash2, X, Save, FileSpreadsheet, ImageIcon, Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource, classesResource, employeesResource } from '@/lib/resources';
import { disciplines, unites, subjects, assignments } from './teaching.api';

/**
 * Référentiel pédagogique — trois niveaux, comme l'école les distingue.
 *
 *   Unité    « Français »            — ce que l'emploi du temps affiche et colore
 *   Matière  « Dictée/orthographe »  — ce qui reçoit une note
 *   Service  qui enseigne quoi, où
 *
 * L'édition se fait EN LIGNE, pas dans un dialogue : on saisit un référentiel
 * d'une centaine de lignes d'un coup, et ouvrir une fenêtre par ligne rendrait
 * ce travail-là insupportable. Chaque ligne garde son propre bouton
 * d'enregistrement, et ne s'allume que si elle a changé.
 */
const TABS = [
  { key: 'unites', label: "Unités d'enseignement", icon: Layers3 },
  { key: 'matieres', label: 'Matières', icon: BookOpen },
  { key: 'service', label: 'Service des enseignants', icon: UserCheck },
];

export default function ReferentielPedagogiquePage() {
  const [active, setActive] = useState('unites');

  return (
    <div className="space-y-5">
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActive(key)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
              active === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {active === 'unites' && <UnitesTab />}
      {active === 'matieres' && <MatieresTab />}
      {active === 'service' && <ServiceTab />}
    </div>
  );
}

/* ------------------------------------------------------- pièces communes -- */

/** L'interrupteur vert de l'écran de référence. */
function Toggle({ checked, onChange, disabled, title }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
        checked ? 'bg-emerald-400' : 'bg-gray-300',
        disabled && 'cursor-not-allowed opacity-60'
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[1.4rem]' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

/** Le bouton d'enregistrement d'une ligne — rond, sombre, une disquette. */
function SaveButton({ disabled, onClick }) {
  return (
    <button
      type="button"
      title="Enregistrer"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f1b3d] text-white transition-opacity',
        disabled ? 'cursor-not-allowed opacity-30' : 'hover:opacity-90'
      )}
    >
      <Save className="h-4 w-4" />
    </button>
  );
}

/**
 * L'en-tête : le titre, l'avertissement Massar, et les deux boutons.
 *
 * L'avertissement est en ROUGE et permanent tant qu'il reste des titres Massar
 * à renseigner. C'est le choix de la plateforme de référence, et il est bon :
 * cette colonne bloquera l'export des notes en fin de trimestre, et on préfère
 * le dire des mois à l'avance plutôt que le jour où l'export échoue.
 */
function GestionHeader({ title, missing, total, what, onAdd, onExport, canWrite, addLabel }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {missing > 0 && (
          <p className="mt-1 text-sm text-red-600">
            {missing} {what}{missing > 1 ? 's' : ''} active{missing > 1 ? 's' : ''} sans la colonne
            Massar. Cette information est nécessaire pour l'export des notes.
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {canWrite && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0f1b3d] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> {addLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onExport}
          disabled={!total}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted/60 disabled:opacity-50"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
        </button>
      </div>
    </div>
  );
}

/** Les colonnes sont séparées par un filet, comme sur les captures. */
const COL = 'border-l border-border/60 first:border-l-0';
const HEAD = cn(COL, 'text-center font-semibold text-foreground');

/* --------------------------------------------------------------- unités -- */

function UnitesTab() {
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
              puis détaillez-les dans l'onglet Matières.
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

/* ------------------------------------------------------------- matières -- */

function MatieresTab() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: uniteData } = unites.useList();
  const [adding, setAdding] = useState(false);

  const { data, isLoading } = subjects.useList();
  const update = subjects.useUpdate();
  const remove = subjects.useRemove();

  // Mémoïsé : `?? []` fabrique un tableau neuf à chaque rendu tant que la
  // requête n'a rien retourné, ce qui relancerait le regroupement en boucle.
  const rows = useMemo(() => data?.subjects ?? [], [data]);
  const allUnites = uniteData?.unites ?? [];
  const missing = rows.filter((s) => s.isActive && !s.labelMassar).length;

  /**
   * Groupées par unité, et l'unité n'est écrite QU'UNE FOIS, sur la première
   * ligne de son groupe — c'est la mise en page de la référence, et elle a
   * raison : répéter « Français » sur huit lignes consécutives n'apprend rien
   * et fait perdre la structure de l'œil.
   */
  const groups = useMemo(() => {
    const by = new Map();
    for (const s of rows) {
      const k = s.unite?.id ?? '—';
      if (!by.has(k)) by.set(k, { unite: s.unite, rows: [] });
      by.get(k).rows.push(s);
    }
    return [...by.values()];
  }, [rows]);

  const del = (s) =>
    remove.mutate(s.id, {
      onSuccess: () => toast.success(`« ${s.labelFr} » supprimée`),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  const exportCsv = () =>
    downloadCsv(
      'matieres-enseignement',
      ['Unité', 'ID Matière', 'Intitulé', 'Intitulé (Arabe)', 'Colonne Massar', 'Principale', 'Actif'],
      rows.map((s) => [
        s.unite?.labelFr, s.ref, s.labelFr, s.labelAr, s.labelMassar,
        s.isPrincipale ? 'oui' : 'non', s.isActive ? 'oui' : 'non',
      ])
    );

  return (
    <div className="space-y-4">
      <GestionHeader
        title="Gestion des matières d'enseignement :"
        missing={missing}
        total={rows.length}
        what="matière"
        canWrite={canWrite && allUnites.length > 0}
        addLabel="Nouvelle matière"
        onAdd={() => setAdding(true)}
        onExport={exportCsv}
      />

      {!allUnites.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Créez d'abord une unité — une matière appartient toujours à l'une d'elles.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <BookOpen className="h-8 w-8" />
            <p>Aucune matière définie.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className={cn(HEAD, 'w-40')}>Unité</TableHead>
                  <TableHead className={cn(HEAD, 'w-24')}>ID Matière</TableHead>
                  <TableHead className={HEAD}>Intitulé</TableHead>
                  <TableHead className={HEAD}>Intitulé (Arabe)</TableHead>
                  <TableHead className={HEAD}>Colonne Massar</TableHead>
                  <TableHead className={cn(HEAD, 'w-24')}>Principale</TableHead>
                  <TableHead className={cn(HEAD, 'w-16')}>Actif</TableHead>
                  <TableHead className={cn(HEAD, 'w-28')}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.flatMap(({ unite, rows: groupRows }) =>
                  groupRows.map((s, i) => (
                    <MatiereRow
                      key={s.id}
                      subject={s}
                      // L'unité n'apparaît que sur la première ligne du groupe.
                      unite={i === 0 ? unite : null}
                      canWrite={canWrite}
                      save={update}
                      onDelete={() => del(s)}
                    />
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        L'<strong>ID Matière</strong> est attribué par le produit et ne se réutilise pas : c'est
        celui que les enseignants recopient sur leurs documents. <strong>Principale</strong> marque
        la matière qui porte le nom de son unité — « Français » parmi lecture, dictée et
        vocabulaire.
      </p>

      {adding && <MatiereDialog unites={allUnites} onClose={() => setAdding(false)} />}
    </div>
  );
}

function MatiereRow({ subject, unite, canWrite, save, onDelete }) {
  const [form, setForm] = useState(subject);
  useEffect(() => setForm(subject), [subject]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = ['labelFr', 'labelAr', 'labelMassar', 'isPrincipale', 'isActive']
    .some((k) => (form[k] ?? '') !== (subject[k] ?? ''));

  const submit = () =>
    save.mutate(
      {
        id: subject.id,
        labelFr: form.labelFr,
        labelAr: form.labelAr || null,
        labelMassar: form.labelMassar || null,
        isPrincipale: !!form.isPrincipale,
        isActive: !!form.isActive,
      },
      {
        onSuccess: () => toast.success(`« ${form.labelFr} » enregistrée`),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <TableRow className={cn('align-middle', form.isActive ? '' : 'opacity-60')}>
      <TableCell className={cn(COL, 'text-center font-semibold')}>
        {unite ? (
          <span
            className="inline-block rounded px-2 py-0.5"
            style={{ background: unite.colorBg || 'transparent', color: unite.colorText || 'inherit' }}
          >
            {unite.labelFr}
          </span>
        ) : null}
      </TableCell>
      <TableCell className={cn(COL, 'text-center font-medium tabular-nums')}>{subject.ref}</TableCell>
      <TableCell className={COL}>
        <Input className="min-w-36" value={form.labelFr ?? ''} disabled={!canWrite}
          onChange={(e) => set('labelFr')(e.target.value)} />
      </TableCell>
      <TableCell className={COL}>
        <Input dir="rtl" className="min-w-36" value={form.labelAr ?? ''} disabled={!canWrite}
          onChange={(e) => set('labelAr')(e.target.value)} />
      </TableCell>
      <TableCell className={COL}>
        <Input className="min-w-32" placeholder="Colonne Massar" value={form.labelMassar ?? ''}
          disabled={!canWrite} onChange={(e) => set('labelMassar')(e.target.value)} />
      </TableCell>
      <TableCell className={cn(COL, 'text-center')}>
        <Toggle checked={form.isPrincipale} disabled={!canWrite} onChange={set('isPrincipale')}
          title="Matière principale de l'unité" />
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

function MatiereDialog({ unites: list, onClose }) {
  const create = subjects.useCreate();
  const [form, setForm] = useState({
    uniteId: list[0]?.id || '', labelFr: '', labelAr: '', labelMassar: '', isPrincipale: false,
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = () =>
    create.mutate(
      {
        uniteId: form.uniteId,
        labelFr: form.labelFr.trim(),
        labelAr: form.labelAr.trim() || null,
        labelMassar: form.labelMassar.trim() || null,
        isPrincipale: form.isPrincipale,
      },
      {
        onSuccess: (res) => {
          toast.success(`Matière créée sous l'ID ${res?.subject?.ref ?? ''}`);
          onClose?.();
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader title="Nouvelle matière" description="L'ID est attribué automatiquement." />
      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Unité</Label>
          <Select value={form.uniteId} onChange={set('uniteId')}>
            {list.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Intitulé</Label>
            <Input autoFocus value={form.labelFr} onChange={set('labelFr')} placeholder="Lecture" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Intitulé (Arabe)</Label>
            <Input dir="rtl" value={form.labelAr} onChange={set('labelAr')} />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Colonne Massar</Label>
          <Input value={form.labelMassar} onChange={set('labelMassar')} placeholder="Optionnel" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Toggle checked={form.isPrincipale} onChange={(v) => setForm((f) => ({ ...f, isPrincipale: v }))} />
          Matière principale de l'unité
        </label>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!form.uniteId || !form.labelFr.trim() || create.isPending}>
          <Save className="h-4 w-4" /> {create.isPending ? 'Création…' : 'Créer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/* ---------------------------------------------------- service enseignants -- */

function ServiceTab() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: years } = academicYearsResource.useList();
  const { data: classes } = classesResource.useList();
  const { data: employees } = employeesResource.useList();

  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [adding, setAdding] = useState(false);

  const yearId = academicYearId || currentYear?.id || '';
  const { data, isLoading } = assignments.useList({ academicYearId: yearId, employeeId });
  const remove = assignments.useRemove();
  const rows = useMemo(() => data?.assignments ?? [], [data]);

  const yearClasses = useMemo(
    () => (classes ?? []).filter((c) => !yearId || c.academicYearId === yearId),
    [classes, yearId]
  );

  const del = (a) =>
    remove.mutate(a.id, {
      onSuccess: () => toast.success('Affectation retirée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  const exportCsv = () =>
    downloadCsv(
      'service-enseignants',
      ['Enseignant', 'Classe', 'Niveau', 'Enseigne', 'Heures/semaine'],
      rows.map((a) => [
        `${a.employee?.lastName ?? ''} ${a.employee?.firstName ?? ''}`.trim(),
        a.class?.displayName, a.class?.level?.labelFr, a.what, a.weeklyHours,
      ])
    );

  return (
    <div className="space-y-4">
      <GestionHeader
        title="Service des enseignants :"
        missing={0}
        total={rows.length}
        what="affectation"
        canWrite={canWrite && yearClasses.length > 0}
        addLabel="Affecter un enseignant"
        onAdd={() => setAdding(true)}
        onExport={exportCsv}
      />

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-auto min-w-36" value={yearId} onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Enseignant</Label>
            <Select className="w-auto min-w-48" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">Tous</option>
              {(employees ?? []).map((e) => (
                <option key={e.id} value={e.id}>{e.lastName} {e.firstName}</option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {!yearClasses.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Aucune classe pour cette année scolaire. Créez-en une, ou générez-les depuis
            Planification, avant d'affecter des enseignants.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <UserCheck className="h-8 w-8" />
            <p>Aucune affectation. Personne n'enseigne encore officiellement.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className={HEAD}>Enseignant</TableHead>
                  <TableHead className={HEAD}>Classe</TableHead>
                  <TableHead className={HEAD}>Enseigne</TableHead>
                  <TableHead className={cn(HEAD, 'w-32')}>Heures / semaine</TableHead>
                  <TableHead className={cn(HEAD, 'w-20')}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className={cn(COL, 'font-medium')}>
                      {a.employee?.lastName} {a.employee?.firstName}
                      {a.employee?.jobTitle && (
                        <div className="text-xs font-normal text-muted-foreground">{a.employee.jobTitle}</div>
                      )}
                    </TableCell>
                    <TableCell className={COL}>
                      {a.class?.displayName ?? '—'}
                      <div className="text-xs text-muted-foreground">{a.class?.level?.labelFr}</div>
                    </TableCell>
                    <TableCell className={COL}>
                      {a.subject ? (
                        <span
                          className="rounded px-2 py-0.5 text-xs font-medium"
                          style={{
                            background: a.subject.unite?.colorBg || '#e5e7eb',
                            color: a.subject.unite?.colorText || '#111827',
                          }}
                        >
                          {a.subject.labelFr}
                        </span>
                      ) : (
                        <Badge variant="secondary">Titulaire — toutes les matières</Badge>
                      )}
                    </TableCell>
                    <TableCell className={cn(COL, 'text-center tabular-nums')}>
                      {a.weeklyHours != null ? `${a.weeklyHours} h` : '—'}
                    </TableCell>
                    <TableCell className={cn(COL, 'text-center')}>
                      {canWrite && (
                        <Button variant="ghost" size="icon" title="Retirer" onClick={() => del(a)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Ce tableau ne sert pas qu'à s'y retrouver : c'est lui qui décidera quelles classes chaque
        enseignant pourra ouvrir pour faire l'appel. Un enseignant sans affectation n'en ouvrira
        aucune.
      </p>

      {adding && (
        <AssignmentDialog classes={yearClasses} employees={employees ?? []} onClose={() => setAdding(false)} />
      )}
    </div>
  );
}

function AssignmentDialog({ classes, employees, onClose }) {
  const create = assignments.useCreate();
  const { data: subjectData } = subjects.useList();
  const [employeeId, setEmployeeId] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [weeklyHours, setWeeklyHours] = useState('');

  const list = subjectData?.subjects ?? [];

  const submit = () =>
    create.mutate(
      {
        employeeId,
        classId,
        subjectId: subjectId || null,
        weeklyHours: weeklyHours ? Number(weeklyHours) : null,
      },
      {
        onSuccess: () => { toast.success('Affectation enregistrée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader title="Affecter un enseignant" description="Qui enseigne quoi, à quelle classe." />
      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Enseignant</Label>
          <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Choisir…</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.lastName} {e.firstName}</option>)}
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Classe</Label>
          <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">Choisir…</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Matière</Label>
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">Titulaire — enseigne toutes les matières</option>
            {list.map((s) => (
              <option key={s.id} value={s.id}>{s.unite?.labelFr} — {s.labelFr}</option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">
            Laissez vide pour un titulaire de primaire, qui enseigne tout.
          </p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Heures par semaine</Label>
          <Input type="number" min={0} max={60} step="0.5" className="w-32"
            value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} placeholder="Optionnel" />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!employeeId || !classId || create.isPending}>
          <Save className="h-4 w-4" /> {create.isPending ? 'Enregistrement…' : 'Affecter'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
