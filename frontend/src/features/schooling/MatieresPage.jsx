import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  BookOpen, Trash2, X, Save, Info, Plus, FileSpreadsheet, AlertTriangle, Layers3, ArrowRight,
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

/** Le texte lisible sur un fond donné — un violet sombre veut du blanc. */
const encre = (bg) => {
  const h = String(bg ?? '').replace('#', '');
  if (h.length !== 6) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#ffffff';
};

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
  const actives = rows.filter((s) => s.isActive).length;

  /**
   * Groupées par unité, et l'unité n'est écrite QU'UNE FOIS — non plus dans une
   * colonne, mais sur une BANDE qui porte sa couleur, comme la grille des
   * évaluations. Répéter « Français » sur huit lignes consécutives n'apprend
   * rien ; l'écrire dans une colonne étroite volait en plus la largeur des
   * intitulés, qui sont ce qu'on vient lire. La bande dit en prime combien de
   * matières l'unité compte, et combien il en manque à l'export.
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
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <BookOpen className="h-4 w-4" /> Référentiel
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Matières d'enseignement
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {!rows.length
                  ? 'Aucune matière au référentiel'
                  : <>
                    <span className="tabular-nums">{rows.length}</span> matière
                    {rows.length > 1 ? 's' : ''} réparties sur{' '}
                    <span className="tabular-nums">{groups.length}</span> unité
                    {groups.length > 1 ? 's' : ''}
                  </>}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canWrite && allUnites.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-primary transition hover:bg-white/90"
                >
                  <Plus className="h-4 w-4" /> Nouvelle matière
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

      {/* Permanent tant qu'il reste des colonnes Massar à renseigner : c'est
          l'export des notes de fin de trimestre qui bloquera, et il vaut mieux
          l'apprendre en octobre qu'en juin. */}
      {missing > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {missing} matière{missing > 1 ? 's' : ''} active{missing > 1 ? 's' : ''} sans colonne
            Massar. Cette information est nécessaire pour l'export des notes — les lignes
            concernées sont marquées ci-dessous.
          </span>
        </div>
      )}

      {!allUnites.length ? (
        <Card>
          {/* Les deux écrans sont séparés : on ne peut plus rejoindre les unités
              d'un clic sur un onglet, donc l'état vide porte le lien. */}
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <Layers3 className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucune unité d'enseignement</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Une matière appartient toujours à une unité — « Dictée » est du Français. Tant
              qu'aucune unité n'existe, aucune matière ne peut être créée.
            </p>
            <a
              href="/settings/unites"
              className="mt-1 inline-flex items-center gap-1.5 rounded-2xl border border-border bg-card px-4 py-2.5 text-sm font-semibold transition hover:bg-muted"
            >
              Ouvrir les unités d'enseignement <ArrowRight className="h-4 w-4" />
            </a>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <BookOpen className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucune matière définie</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Les unités existent, mais rien n'est encore noté à l'intérieur : c'est la matière qui
              reçoit une note, et le bulletin restera vide tant qu'il n'y en aura aucune.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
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
                {groups.map(({ unite, rows: groupRows }) => (
                  <Fragment key={unite?.id ?? '—'}>
                    <BandeUnite unite={unite} rows={groupRows} />
                    {groupRows.map((s) => (
                      <MatiereRow
                        key={s.id}
                        subject={s}
                        canWrite={canWrite}
                        save={update}
                        onDelete={() => del(s)}
                      />
                    ))}
                  </Fragment>
                ))}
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

/**
 * La bande d'une unité : sa couleur, son nom, son compte.
 *
 * Elle sépare les groupes sans ajouter de ligne vide entre eux, et la couleur
 * est la même que dans l'emploi du temps et l'appel — on reconnaît l'unité sans
 * lire son nom.
 */
function BandeUnite({ unite, rows }) {
  const bg = unite?.colorBg || '#64748b';
  const manquants = rows.filter((s) => s.isActive && !s.labelMassar).length;

  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={7} className="p-0">
        <div className="flex flex-wrap items-center gap-2.5 border-y bg-muted/25 px-4 py-2">
          <span className="h-6 w-1.5 shrink-0 rounded-full" style={{ background: bg }} />
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-bold"
            style={{ background: bg, color: unite?.colorText || encre(bg) }}
          >
            {unite?.labelFr ?? 'Sans unité'}
          </span>
          {unite?.labelAr && (
            <span className="text-xs text-muted-foreground" dir="rtl">{unite.labelAr}</span>
          )}
          <span className="ml-auto flex items-center gap-2">
            {manquants > 0 && (
              <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                {manquants} sans Massar
              </span>
            )}
            <span className="text-xs font-semibold tabular-nums text-muted-foreground">
              {rows.length} matière{rows.length > 1 ? 's' : ''}
            </span>
          </span>
        </div>
      </TableCell>
    </TableRow>
  );
}

function MatiereRow({ subject, canWrite, save, onDelete }) {
  const [form, setForm] = useState(subject);
  useEffect(() => setForm(subject), [subject]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = ['labelFr', 'labelAr', 'labelMassar', 'isPrincipale', 'isActive']
    .some((k) => (form[k] ?? '') !== (subject[k] ?? ''));
  const massarManquant = form.isActive && !form.labelMassar;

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
    <TableRow className={cn(
      'align-middle transition-colors',
      // Modifiée mais pas encore enregistrée : sur un référentiel qu'on saisit
      // d'un trait, c'est la seule façon de savoir où l'on en est.
      dirty ? 'bg-amber-50' : 'hover:bg-muted/20',
      form.isActive ? '' : 'opacity-60'
    )}>
      <TableCell className={cn(COL, 'text-center font-semibold tabular-nums')}>{subject.ref}</TableCell>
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
        {massarManquant && (
          <span className="mt-1 inline-block rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            Requis pour l'export
          </span>
        )}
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
          <Select className="h-11" value={form.uniteId} onChange={set('uniteId')}>
            {list.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
          </Select>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Intitulé</Label>
            <Input className="h-11" autoFocus value={form.labelFr} onChange={set('labelFr')} placeholder="Lecture" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Intitulé (Arabe)</Label>
            <Input className="h-11" dir="rtl" value={form.labelAr} onChange={set('labelAr')} />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Colonne Massar</Label>
          <Input className="h-11" value={form.labelMassar} onChange={set('labelMassar')} placeholder="Optionnel" />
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
