import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Wallet, Plus, Pencil, Trash2, TrendingDown, Paperclip, Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt } from '@/lib/utils';
import { academicYearsResource } from '@/lib/resources';
import { downloadCsv, csvMontant } from '@/lib/csv';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import {
  expensesResource,
  rubriquesResource,
  useExpenseSummary,
  EXPENSE_CATEGORIES,
  CATEGORY_LABEL,
  EXPENSE_METHOD_LABEL,
  EXPENSE_METHODS,
} from './expenses.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;
const todayISO = () => new Date().toISOString().slice(0, 10);

// Each catégorie gets one of the Jean Cocteau logo accent colours.
const CATEGORY_ACCENT = {
  PERSONNEL: '--brand-cyan',
  FONCTIONNEMENT: '--brand-green',
  INVESTISSEMENT: '--brand-yellow',
  DIVERS: '--brand-coral',
};

const EMPTY = {
  category: '', rubriqueId: '', label: '', supplier: '', invoiceNumber: '',
  academicYearId: '', amount: '', spentAt: todayISO(), method: 'cash', reference: '', note: '',
};

/**
 * Dépenses tab — recorded outgoing transactions. Summary cards (total + per
 * catégorie), filters (catégorie + date window), a filterable table, and an
 * add/edit dialog whose rubrique list is scoped to the chosen catégorie.
 */
export default function ExpensesTab() {
  const can = useAuthStore((s) => s.can);
  const canWrite = can('finance:write');
  const qc = useQueryClient();
  // The summary is a separate query from the expenses list, so the resource's
  // own list-only invalidation doesn't refresh it — do it explicitly.
  const refreshSummary = () => qc.invalidateQueries({ queryKey: ['/finance/expenses/summary'] });

  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [rubriqueId, setRubriqueId] = useState('');
  const [method, setMethod] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // form values or null
  const [confirming, setConfirming] = useState(null); // row pending delete

  const listParams = { category, from, to, academicYearId, rubriqueId, method, invoiceNumber, q };
  const { data: rows, isLoading } = expensesResource.useList(listParams);
  // Les MÊMES paramètres que la liste : le total doit porter sur les lignes
  // affichées, sans quoi il annonce une somme introuvable dans le tableau.
  const { data: summary } = useExpenseSummary(listParams);
  const { data: allRubriques } = rubriquesResource.useList();
  const { data: annees } = academicYearsResource.useList();

  const create = expensesResource.useCreate();
  const update = expensesResource.useUpdate();
  const remove = expensesResource.useRemove();

  const expenses = rows ?? [];
  const byCategory = summary?.byCategory ?? {};
  const hasFilter = category || from || to || academicYearId || rubriqueId || method || invoiceNumber || q;
  const reset = () => {
    setCategory(''); setFrom(''); setTo('');
    setAcademicYearId(''); setRubriqueId(''); setMethod(''); setInvoiceNumber(''); setQ('');
  };

  // Les rubriques du sélecteur, RANGÉES : chaque regroupement suivi de ses
  // sous-rubriques, décalées. Une liste à plat de trente libellés oblige à
  // savoir lequel contient lequel — or c'est précisément ce qu'on vient
  // chercher. Filtrer sur un regroupement prend aussi ses sous-rubriques,
  // le serveur s'en charge.
  const rubriquesRangees = useMemo(() => {
    const toutes = allRubriques ?? [];
    const filtrees = category ? toutes.filter((r) => r.category === category) : toutes;
    const racines = filtrees.filter((r) => !r.parentId);
    const sortie = [];
    for (const r of racines) {
      sortie.push({ id: r.id, label: r.name, groupe: true });
      for (const e of filtrees.filter((x) => x.parentId === r.id)) {
        sortie.push({ id: e.id, label: `   ${e.name}`, groupe: false });
      }
    }
    // Les sous-rubriques dont le parent est filtré : à la fin plutôt que
    // disparues — elles restent utilisées par des dépenses.
    const vues = new Set(sortie.map((x) => x.id));
    for (const r of filtrees) if (!vues.has(r.id)) sortie.push({ id: r.id, label: r.name, groupe: false });
    return sortie;
  }, [allRubriques, category]);

  /**
   * L'export porte SUR CE QUI EST AFFICHÉ, filtres compris — pas sur toute
   * l'école. Exporter autre chose que le tableau qu'on regarde produit un
   * fichier que personne ne sait rapprocher de son écran.
   */
  const exporter = () => {
    downloadCsv(
      'depenses',
      [
        'Dépense', 'Catégorie', 'Regroupement', 'Rubrique', 'Montant', 'Année',
        'Date de saisie', 'Date de paiement', 'Prestataire', 'N° de facture',
        'N° de chèque', 'Mode', 'Pièces', 'Saisi par', 'Remarques',
      ],
      expenses.map((e) => [
        e.label ?? '',
        CATEGORY_LABEL[e.category] ?? e.category,
        e.rubrique?.parent?.name ?? '',
        e.rubriqueLabel ?? e.rubrique?.name ?? '',
        csvMontant(e.amount),
        e.academicYear?.label ?? '',
        e.createdAt ? fmt(e.createdAt) : '',
        e.spentAt ? fmt(e.spentAt) : '',
        e.supplier ?? '', e.invoiceNumber ?? '', e.reference ?? '',
        EXPENSE_METHOD_LABEL[e.method] ?? e.method,
        e._count?.documents ?? 0,
        e.createdByLabel ?? '',
        e.note ?? '',
      ])
    );
  };

  const openNew = () => setEditing({ ...EMPTY });
  const openEdit = (r) =>
    setEditing({
      id: r.id,
      category: r.category,
      rubriqueId: r.rubriqueId ?? '',
      label: r.label ?? '',
      supplier: r.supplier ?? '',
      invoiceNumber: r.invoiceNumber ?? '',
      academicYearId: r.academicYearId ?? '',
      amount: String(r.amount ?? ''),
      spentAt: r.spentAt ? r.spentAt.slice(0, 10) : todayISO(),
      method: r.method ?? 'cash',
      reference: r.reference ?? '',
      note: r.note ?? '',
    });

  const onConfirmDelete = async () => {
    try {
      await remove.mutateAsync(confirming.id);
      refreshSummary();
      toast.success('Dépense supprimée');
    } catch (e) {
      toast.error(e?.message || 'Échec de la suppression');
    }
    setConfirming(null);
  };

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="flex items-center gap-3 pt-5">
            <div className="rounded-lg bg-primary/10 p-2 text-primary"><TrendingDown className="h-5 w-5" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Total dépenses</p>
              <p className="text-lg font-semibold">{money(summary?.total)}</p>
              <p className="text-xs text-muted-foreground">{summary?.count ?? 0} dépense(s)</p>
            </div>
          </CardContent>
        </Card>
        {EXPENSE_CATEGORIES.map((c) => (
          <Card key={c.code} className="border-l-4" style={{ borderLeftColor: `hsl(var(${CATEGORY_ACCENT[c.code]}))` }}>
            <CardContent className="pt-5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: `hsl(var(${CATEGORY_ACCENT[c.code]}))` }} />
                <p className="text-xs text-muted-foreground">{c.label}</p>
              </div>
              <p className="text-lg font-semibold">{money(byCategory[c.code]?.total ?? 0)}</p>
              <p className="text-xs text-muted-foreground">{byCategory[c.code]?.count ?? 0} dépense(s)</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters + action */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-5">
          <div className="space-y-1">
            <Label className="text-xs">Catégorie</Label>
            <Select className="w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Toutes</option>
              {EXPENSE_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-40" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
              <option value="">Toutes</option>
              {(annees ?? []).map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Rubrique</Label>
            <Select className="w-56" value={rubriqueId} onChange={(e) => setRubriqueId(e.target.value)}>
              <option value="">Toutes</option>
              {rubriquesRangees.map((r) => (
                <option key={r.id} value={r.id}>{r.groupe ? r.label : r.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Mode de paiement</Label>
            <Select className="w-40" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Tous</option>
              {EXPENSE_METHODS.map((m) => (
                <option key={m} value={m}>{EXPENSE_METHOD_LABEL[m]}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">N° de facture</Label>
            <Input
              className="w-36"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="F-2026-114"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Recherche</Label>
            <Input
              className="w-52"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Intitulé, prestataire, note…"
            />
          </div>
          {hasFilter && <Button variant="outline" size="sm" onClick={reset}>Réinitialiser</Button>}
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" onClick={exporter} disabled={!expenses.length}>
              <Download className="h-4 w-4" /> Exporter
            </Button>
            {canWrite && <Button onClick={openNew}><Plus className="h-4 w-4" /> Nouvelle dépense</Button>}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      {isLoading ? (
        <Card>
          <CardContent className="space-y-3 py-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : !expenses.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <Wallet className="h-8 w-8" />
            <p>Aucune dépense {hasFilter ? 'pour ces critères' : 'enregistrée'}.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  {/* L'INTITULÉ EN PREMIER. La rubrique dit la famille, jamais
                      la dépense : trois lignes « Frais de fonctionnement » à
                      100, 800 et 1 500 DH ne se distinguent pas sans lui. */}
                  <TableHead>Dépense</TableHead>
                  <TableHead>Rubrique</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead>Année</TableHead>
                  <TableHead>Saisie</TableHead>
                  <TableHead>Paiement</TableHead>
                  <TableHead className="text-center">Pièces</TableHead>
                  <TableHead>Prestataire</TableHead>
                  <TableHead>Mode</TableHead>
                  {canWrite && <TableHead className="w-24 text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((e) => (
                  <TableRow key={e.id} className="group">
                    <TableCell className="max-w-[220px]">
                      <span className="block truncate font-semibold">{e.label || e.rubriqueLabel || 'Dépense'}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {CATEGORY_LABEL[e.category] ?? e.category}
                        {e.invoiceNumber ? ` · facture ${e.invoiceNumber}` : ''}
                        {e.reference ? ` · réf. ${e.reference}` : ''}
                      </span>
                    </TableCell>
                    {/* Le REGROUPEMENT puis la sous-rubrique, comme sur la
                        référence : « Salaires et Compensations » au-dessus de
                        « primes ». La couleur de la rubrique porte l'identité. */}
                    <TableCell>
                      <span className="flex flex-col items-start gap-0.5">
                        {e.rubrique?.parent && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: e.rubrique.parent.color || '#64748b' }}
                          >
                            {e.rubrique.parent.name}
                          </span>
                        )}
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: e.rubrique?.color || '#94a3b8' }}
                        >
                          {e.rubriqueLabel ?? e.rubrique?.name ?? 'Sans rubrique'}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{money(e.amount)}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{e.academicYear?.label ?? '—'}</TableCell>
                    {/* DEUX dates, et ce ne sont pas les mêmes : quand on a
                        enregistré, et quand on a payé. Un écart d'un mois entre
                        les deux est courant, et c'est lui qu'on cherche. */}
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{fmt(e.createdAt)}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{fmt(e.spentAt)}</TableCell>
                    <TableCell className="text-center">
                      {e._count?.documents
                        ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-600 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                            <Paperclip className="h-3 w-3" /> {e._count.documents}
                          </span>
                        )
                        : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="max-w-[160px] truncate text-sm">{e.supplier || '—'}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{EXPENSE_METHOD_LABEL[e.method] ?? e.method}</TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                          <Button variant="ghost" size="icon" title="Modifier" onClick={() => openEdit(e)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Supprimer" onClick={() => setConfirming(e)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                <TableRow className="bg-muted/40">
                  <TableCell colSpan={2} className="font-semibold">Total</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{money(summary?.total)}</TableCell>
                  <TableCell colSpan={canWrite ? 7 : 6} />
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {editing && (
        <ExpenseDialog
          initial={editing}
          rubriques={allRubriques ?? []}
          annees={annees ?? []}
          submitting={create.isPending || update.isPending}
          onClose={() => setEditing(null)}
          onSubmit={async (payload) => {
            if (editing.id) {
              await update.mutateAsync({ id: editing.id, ...payload });
              toast.success('Dépense mise à jour');
            } else {
              await create.mutateAsync(payload);
              toast.success('Dépense enregistrée');
            }
            refreshSummary();
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirming)}
        title="Supprimer la dépense ?"
        message="Cette action est irréversible."
        loading={remove.isPending}
        onConfirm={onConfirmDelete}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}

/** Add/edit dialog. The rubrique dropdown is scoped to the chosen catégorie. */
function ExpenseDialog({ initial, rubriques, annees, onClose, onSubmit, submitting }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState(null);
  const set = (patch) => setV((prev) => ({ ...prev, ...patch }));

  // Rubriques belonging to the currently selected catégorie (active ones only).
  const catRubriques = useMemo(
    () => rubriques.filter((r) => r.category === v.category && r.isActive !== false),
    [rubriques, v.category]
  );

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!v.category) return setError('Catégorie requise');
    const amount = Number(v.amount);
    if (!amount || amount <= 0) return setError('Montant invalide');
    try {
      await onSubmit({
        category: v.category,
        rubriqueId: v.rubriqueId || null,
        amount,
        spentAt: v.spentAt || undefined,
        method: v.method || 'cash',
        reference: v.reference?.trim() || null,
        note: v.note?.trim() || null,
      });
    } catch (err) {
      setError(err?.message || "Échec de l'enregistrement");
    }
  };

  return (
    <Dialog open onClose={onClose}>
      <DialogHeader title={initial.id ? 'Modifier la dépense' : 'Nouvelle dépense'} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {/* L'INTITULÉ EN PREMIER : c'est ce qu'on sait avant tout le reste
            — « nettoyage des vitres » — et c'est la colonne qu'on relira. */}
        <div className="space-y-1.5">
          <Label>Intitulé <span className="text-destructive">*</span></Label>
          <Input
            value={v.label}
            onChange={(e) => set({ label: e.target.value })}
            placeholder="Nettoyage des vitres, Prime de Mme CHHIB…"
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <Label>Catégorie <span className="text-destructive">*</span></Label>
          <Select
            value={v.category}
            onChange={(e) => set({ category: e.target.value, rubriqueId: '' })}
          >
            <option value="">— sélectionner —</option>
            {EXPENSE_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Rubrique</Label>
          <Select
            value={v.rubriqueId}
            onChange={(e) => set({ rubriqueId: e.target.value })}
            disabled={!v.category}
          >
            <option value="">— aucune —</option>
            {catRubriques.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
          {v.category && catRubriques.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Aucune rubrique pour cette catégorie. Ajoutez-en dans l'onglet « Rubriques ».
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Montant (DH) <span className="text-destructive">*</span></Label>
            <Input type="number" min="0" step="0.01" value={v.amount} onChange={(e) => set({ amount: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" value={v.spentAt} onChange={(e) => set({ spentAt: e.target.value })} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Méthode</Label>
            <Select value={v.method} onChange={(e) => set({ method: e.target.value })}>
              {EXPENSE_METHODS.map((m) => <option key={m} value={m}>{EXPENSE_METHOD_LABEL[m]}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Prestataire</Label>
            <Input
              value={v.supplier}
              onChange={(e) => set({ supplier: e.target.value })}
              placeholder="À qui on a payé"
            />
          </div>
          <div className="space-y-1.5">
            <Label>N° de facture</Label>
            <Input
              value={v.invoiceNumber}
              onChange={(e) => set({ invoiceNumber: e.target.value })}
              placeholder="F-2026-114"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Année scolaire</Label>
            <Select value={v.academicYearId} onChange={(e) => set({ academicYearId: e.target.value })}>
              <option value="">— Aucune —</option>
              {(annees ?? []).map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            {/* La RÉFÉRENCE porte le numéro du chèque ou du virement — pas
                celui de la facture, qui a son propre champ. On cherche parfois
                l'un, parfois l'autre. */}
            <Label>N° de chèque / virement</Label>
            <Input value={v.reference} onChange={(e) => set({ reference: e.target.value })} placeholder="N° chèque…" />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Note</Label>
          <Input value={v.note} onChange={(e) => set({ note: e.target.value })} placeholder="Facultatif" />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={submitting}>{submitting ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
