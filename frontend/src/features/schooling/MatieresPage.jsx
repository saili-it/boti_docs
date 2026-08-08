import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Trash2, X, Save, Info } from 'lucide-react';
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
import { unites, subjects } from './teaching.api';

/**
 * Les matières — « Dictée/orthographe », « Grammaire ».
 *
 * C'est le niveau qui reçoit une note. Chacune appartient à une UNITÉ
 * (« Français »), qui a son propre écran : sans unité, aucune matière ne peut
 * exister, et c'est ce que dit l'état vide.
 *
 * Le numéro de la matière vient d'un compteur atomique, jamais d'un MAX(+1) :
 * supprimer la dernière ne doit pas faire réutiliser son numéro.
 */

export default function MatieresPage() {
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
          {/* Les deux écrans sont séparés : on ne peut plus rejoindre les unités
              d'un clic sur un onglet, donc l'état vide porte le lien. */}
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground">
            <p>Créez d'abord une unité — une matière appartient toujours à l'une d'elles.</p>
            <a
              href="/settings/unites"
              className="rounded-full border border-border bg-card px-4 py-2 text-xs font-medium"
            >
              Ouvrir les unités d'enseignement
            </a>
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
