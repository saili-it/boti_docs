import { useEffect, useMemo, useState } from 'react';
import {
  Layers3, BookOpen, UserCheck, Plus, Trash2, X, Search, Save, Info, Star,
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
  { key: 'unites', label: "Unités d'enseignement", icon: Layers3, hint: "Ce que l'emploi du temps affiche et colore." },
  { key: 'matieres', label: 'Matières', icon: BookOpen, hint: 'Le détail de chaque unité — ce qui reçoit une note.' },
  { key: 'service', label: 'Service des enseignants', icon: UserCheck, hint: 'Qui enseigne quoi, à quelle classe.' },
];

export default function ReferentielPedagogiquePage() {
  const [active, setActive] = useState('unites');
  const current = TABS.find((t) => t.key === active) ?? TABS[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Référentiel pédagogique</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{current.hint}</p>
      </div>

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

/** Un interrupteur, comme sur l'écran de référence. */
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
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
        checked ? 'bg-green-500' : 'bg-muted-foreground/30',
        disabled && 'cursor-not-allowed opacity-60'
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[1.15rem]' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

/**
 * Le nombre de titres Massar manquants.
 *
 * Affiché en tête des deux onglets, comme sur la plateforme de référence : cette
 * colonne est ce qui bloquera l'export des notes, et on préfère le dire des mois
 * à l'avance plutôt qu'au moment de l'export.
 */
function MassarWarning({ missing, total, what }) {
  if (!missing) return null;
  return (
    <p className="text-sm text-amber-600">
      {missing} {what}{missing > 1 ? 's' : ''} sur {total} sans titre Massar. Cette information est
      nécessaire à l'export des notes.
    </p>
  );
}

/* --------------------------------------------------------------- unités -- */

function UnitesTab() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: famData } = disciplines.useList();
  const [q, setQ] = useState('');
  const [disciplineId, setDisciplineId] = useState('');
  const [adding, setAdding] = useState(false);

  const { data, isLoading } = unites.useList({ q, disciplineId });
  const update = unites.useUpdate();
  const remove = unites.useRemove();

  const rows = data?.unites ?? [];
  const families = famData?.disciplines ?? [];
  const missing = rows.filter((u) => !u.labelMassar).length;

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

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-52 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Arabe, Français…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Famille</Label>
            <Select className="w-auto min-w-48" value={disciplineId} onChange={(e) => setDisciplineId(e.target.value)}>
              <option value="">Toutes les familles</option>
              {families.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </Select>
          </div>
          {canWrite && (
            <Button onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" /> Nouvelle unité
            </Button>
          )}
        </CardContent>
      </Card>

      <MassarWarning missing={missing} total={rows.length} what="unité" />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <Layers3 className="h-8 w-8" />
            <p>
              {q || disciplineId
                ? 'Aucune unité ne correspond.'
                : "Aucune unité. Commencez par les grandes matières — Arabe, Français, Mathématiques — puis détaillez-les dans l'onglet Matières."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Intitulé</TableHead>
                  <TableHead>Intitulé (arabe)</TableHead>
                  <TableHead>Titre Massar</TableHead>
                  <TableHead>Famille</TableHead>
                  <TableHead className="text-center">RTL</TableHead>
                  <TableHead className="text-center">Couleurs EDT</TableHead>
                  <TableHead className="text-center">Actif</TableHead>
                  <TableHead />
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
        grille illisible. <strong>RTL</strong> indique une unité qui s'écrit de droite à gauche.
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
    <TableRow className={form.isActive ? '' : 'opacity-60'}>
      <TableCell>
        <Input
          className="min-w-36"
          value={form.labelFr ?? ''}
          disabled={!canWrite}
          onChange={(e) => set('labelFr')(e.target.value)}
        />
      </TableCell>
      <TableCell>
        <Input
          dir="rtl"
          className="min-w-36"
          value={form.labelAr ?? ''}
          disabled={!canWrite}
          onChange={(e) => set('labelAr')(e.target.value)}
        />
      </TableCell>
      <TableCell>
        <Input
          className="min-w-32"
          placeholder="Titre Massar"
          value={form.labelMassar ?? ''}
          disabled={!canWrite}
          onChange={(e) => set('labelMassar')(e.target.value)}
        />
      </TableCell>
      <TableCell>
        <Select
          className="min-w-40"
          value={form.disciplineId ?? ''}
          disabled={!canWrite}
          onChange={(e) => set('disciplineId')(e.target.value)}
        >
          <option value="">—</option>
          {families.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </Select>
      </TableCell>
      <TableCell className="text-center">
        <Toggle
          checked={form.isRtl}
          disabled={!canWrite}
          onChange={set('isRtl')}
          title="Écriture de droite à gauche"
        />
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-center gap-1.5">
          <ColorField
            value={form.colorBg}
            disabled={!canWrite}
            onChange={set('colorBg')}
            title="Couleur de fond"
          />
          <ColorField
            value={form.colorText}
            disabled={!canWrite}
            onChange={set('colorText')}
            title="Couleur du texte"
          />
          {/* L'aperçu vaut mieux que deux codes hexadécimaux : c'est ainsi que
              le bloc apparaîtra dans l'emploi du temps. */}
          <span
            className="ml-1 rounded px-2 py-0.5 text-xs font-medium"
            style={{ background: form.colorBg || '#e5e7eb', color: form.colorText || '#111827' }}
          >
            {form.labelFr || 'Aperçu'}
          </span>
        </div>
      </TableCell>
      <TableCell className="text-center">
        <Toggle checked={form.isActive} disabled={!canWrite} onChange={set('isActive')} />
      </TableCell>
      <TableCell className="text-right">
        {canWrite && (
          <div className="flex justify-end gap-1">
            <Button size="sm" disabled={!dirty || save.isPending} onClick={submit} title="Enregistrer">
              <Save className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" title="Supprimer" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}

/** Un sélecteur de couleur doublé de son code — l'un pour choisir, l'autre pour coller. */
function ColorField({ value, onChange, disabled, title }) {
  return (
    <label className="inline-flex items-center gap-1" title={title}>
      <input
        type="color"
        value={value || '#ffffff'}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-6 w-6 cursor-pointer rounded border border-border bg-transparent p-0"
      />
    </label>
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
            <Label className="text-xs">Intitulé (arabe)</Label>
            <Input dir="rtl" value={form.labelAr} onChange={set('labelAr')} placeholder="وحدة اللغة الفرنسية" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Titre Massar</Label>
            <Input value={form.labelMassar} onChange={set('labelMassar')} placeholder="Optionnel" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Famille</Label>
            <Select value={form.disciplineId} onChange={set('disciplineId')}>
              <option value="">—</option>
              {families.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="space-y-1">
            <Label className="text-xs">Couleurs dans l'emploi du temps</Label>
            <div className="flex items-center gap-2">
              <ColorField value={form.colorBg} onChange={(v) => setForm((f) => ({ ...f, colorBg: v }))} title="Fond" />
              <ColorField value={form.colorText} onChange={(v) => setForm((f) => ({ ...f, colorText: v }))} title="Texte" />
              <span className="rounded px-2 py-0.5 text-xs font-medium" style={{ background: form.colorBg, color: form.colorText }}>
                {form.labelFr || 'Aperçu'}
              </span>
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Toggle checked={form.isRtl} onChange={(v) => setForm((f) => ({ ...f, isRtl: v }))} />
            Écriture de droite à gauche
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
  const [uniteId, setUniteId] = useState('');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);

  const { data, isLoading } = subjects.useList({ uniteId, q });
  const update = subjects.useUpdate();
  const remove = subjects.useRemove();

  // Mémoïsé : `?? []` fabrique un tableau neuf à chaque rendu tant que la
  // requête n'a rien retourné, ce qui relancerait le regroupement en boucle.
  const rows = useMemo(() => data?.subjects ?? [], [data]);
  const allUnites = uniteData?.unites ?? [];
  const missing = rows.filter((s) => !s.labelMassar).length;

  // Groupées par unité, comme sur l'écran de référence : c'est ainsi qu'un
  // référentiel de 185 lignes se lit.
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

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <Label className="text-xs">Unité</Label>
            <Select className="w-auto min-w-44" value={uniteId} onChange={(e) => setUniteId(e.target.value)}>
              <option value="">Toutes les unités</option>
              {allUnites.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
            </Select>
          </div>
          <div className="min-w-52 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Lecture, dictée…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          {canWrite && (
            <Button onClick={() => setAdding(true)} disabled={!allUnites.length}>
              <Plus className="h-4 w-4" /> Nouvelle matière
            </Button>
          )}
        </CardContent>
      </Card>

      <MassarWarning missing={missing} total={rows.length} what="matière" />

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
            <p>{q || uniteId ? 'Aucune matière ne correspond.' : 'Aucune matière définie.'}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.map(({ unite, rows: groupRows }) => (
            <Card key={unite?.id ?? '—'} className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex items-center gap-2 border-b border-border/60 px-5 py-3">
                  <span
                    className="rounded px-2 py-0.5 text-xs font-semibold"
                    style={{ background: unite?.colorBg || '#e5e7eb', color: unite?.colorText || '#111827' }}
                  >
                    {unite?.labelFr ?? 'Sans unité'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {unite?.discipline?.label ?? '—'} · {groupRows.length} matière{groupRows.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-20">N°</TableHead>
                        <TableHead>Intitulé</TableHead>
                        <TableHead>Intitulé (arabe)</TableHead>
                        <TableHead>Titre Massar</TableHead>
                        <TableHead className="text-center">Principale</TableHead>
                        <TableHead className="text-center">Actif</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {groupRows.map((s) => (
                        <MatiereRow
                          key={s.id}
                          subject={s}
                          canWrite={canWrite}
                          save={update}
                          onDelete={() => del(s)}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Le <strong>numéro</strong> est attribué par le produit et ne se réutilise pas : c'est celui
        que les enseignants recopient sur leurs documents. <strong>Principale</strong> marque la
        matière qui porte le nom de son unité — « Français » parmi lecture, dictée et vocabulaire.
      </p>

      {adding && <MatiereDialog unites={allUnites} defaultUniteId={uniteId} onClose={() => setAdding(false)} />}
    </div>
  );
}

function MatiereRow({ subject, canWrite, save, onDelete }) {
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
    <TableRow className={form.isActive ? '' : 'opacity-60'}>
      <TableCell className="font-mono text-sm text-muted-foreground">{subject.ref}</TableCell>
      <TableCell>
        <Input className="min-w-36" value={form.labelFr ?? ''} disabled={!canWrite} onChange={(e) => set('labelFr')(e.target.value)} />
      </TableCell>
      <TableCell>
        <Input dir="rtl" className="min-w-36" value={form.labelAr ?? ''} disabled={!canWrite} onChange={(e) => set('labelAr')(e.target.value)} />
      </TableCell>
      <TableCell>
        <Input className="min-w-32" placeholder="Titre Massar" value={form.labelMassar ?? ''} disabled={!canWrite} onChange={(e) => set('labelMassar')(e.target.value)} />
      </TableCell>
      <TableCell className="text-center">
        <Toggle checked={form.isPrincipale} disabled={!canWrite} onChange={set('isPrincipale')} title="Matière principale de l'unité" />
      </TableCell>
      <TableCell className="text-center">
        <Toggle checked={form.isActive} disabled={!canWrite} onChange={set('isActive')} />
      </TableCell>
      <TableCell className="text-right">
        {canWrite && (
          <div className="flex justify-end gap-1">
            <Button size="sm" disabled={!dirty || save.isPending} onClick={submit} title="Enregistrer">
              <Save className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" title="Supprimer" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}

function MatiereDialog({ unites: list, defaultUniteId, onClose }) {
  const create = subjects.useCreate();
  const [form, setForm] = useState({
    uniteId: defaultUniteId || list[0]?.id || '',
    labelFr: '', labelAr: '', labelMassar: '', isPrincipale: false,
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
          toast.success(`Matière créée sous le n° ${res?.subject?.ref ?? ''}`);
          onClose?.();
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader title="Nouvelle matière" description="Le numéro est attribué automatiquement." />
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
            <Label className="text-xs">Intitulé (arabe)</Label>
            <Input dir="rtl" value={form.labelAr} onChange={set('labelAr')} />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Titre Massar</Label>
          <Input value={form.labelMassar} onChange={set('labelMassar')} placeholder="Optionnel" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Toggle checked={form.isPrincipale} onChange={(v) => setForm((f) => ({ ...f, isPrincipale: v }))} />
          <span className="flex items-center gap-1">
            <Star className="h-3.5 w-3.5" /> Matière principale de l'unité
          </span>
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
  const rows = data?.assignments ?? [];

  const yearClasses = useMemo(
    () => (classes ?? []).filter((c) => !yearId || c.academicYearId === yearId),
    [classes, yearId]
  );

  const del = (a) =>
    remove.mutate(a.id, {
      onSuccess: () => toast.success('Affectation retirée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div className="space-y-4">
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
          {canWrite && (
            <Button onClick={() => setAdding(true)} disabled={!yearClasses.length}>
              <Plus className="h-4 w-4" /> Affecter un enseignant
            </Button>
          )}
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
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Enseignant</TableHead>
                  <TableHead>Classe</TableHead>
                  <TableHead>Enseigne</TableHead>
                  <TableHead className="text-right">Heures / semaine</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">
                      {a.employee?.lastName} {a.employee?.firstName}
                      {a.employee?.jobTitle && (
                        <div className="text-xs font-normal text-muted-foreground">{a.employee.jobTitle}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {a.class?.displayName ?? '—'}
                      <div className="text-xs text-muted-foreground">{a.class?.level?.labelFr}</div>
                    </TableCell>
                    <TableCell>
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
                    <TableCell className="text-right tabular-nums">
                      {a.weeklyHours != null ? `${a.weeklyHours} h` : '—'}
                    </TableCell>
                    <TableCell className="text-right">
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
              <option key={s.id} value={s.id}>
                {s.unite?.labelFr} — {s.labelFr}
              </option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">
            Laissez vide pour un titulaire de primaire, qui enseigne tout.
          </p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Heures par semaine</Label>
          <Input
            type="number" min={0} max={60} step="0.5" className="w-32"
            value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} placeholder="Optionnel"
          />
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
