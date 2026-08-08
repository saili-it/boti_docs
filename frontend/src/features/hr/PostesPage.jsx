import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Save, Info, FileSpreadsheet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { unites } from '@/features/schooling/teaching.api';
import {
  usePostes, usePosteFamilies, useCreatePoste, useUpdatePoste, useRemovePoste,
} from './rh.api';

/**
 * Le référentiel des postes.
 *
 * Il existe parce que le texte libre ne se compte pas : « Professeur de
 * maths », « Prof maths » et « Enseignant mathématiques » étaient trois métiers
 * pour la base, et « combien d'enseignants ? » n'avait pas de réponse.
 *
 * La FAMILLE n'est pas décorative — c'est elle qui rend un employé éligible à
 * une classe. Un « Professeur de SVT » rangé en administratif ne recevra jamais
 * d'affectation, et c'est le genre d'erreur qu'on cherche pendant une heure.
 * D'où l'avertissement en bas de page plutôt qu'un silence.
 *
 * Édition EN LIGNE, comme le référentiel pédagogique : on saisit une trentaine
 * de postes d'un coup, et ouvrir une fenêtre par ligne rendrait ça pénible.
 */

const COL = 'border-l border-border/60 first:border-l-0';
const HEAD = cn(COL, 'text-center font-semibold text-foreground');

const FAMILY_TONE = {
  teacher: 'success',
  admin: 'secondary',
  support: 'muted',
  staff: 'muted',
};

export default function PostesPage() {
  const canWrite = useAuthStore((s) => s.can('employee:write'));
  const { data, isLoading } = usePostes({ includeInactive: true });
  const { data: vocab } = usePosteFamilies();
  const { data: uniteData } = unites.useList();
  const create = useCreatePoste();
  const remove = useRemovePoste();
  const [adding, setAdding] = useState(false);

  const families = vocab?.families ?? [];
  const matieres = uniteData?.unites ?? [];
  const rows = data?.postes ?? [];
  const labelOf = (code) => families.find((f) => f.code === code)?.label ?? code;

  const sansEnseignant = useMemo(
    () => rows.filter((p) => p.family === 'teacher' && p.isActive).length === 0 && rows.length > 0,
    [rows]
  );

  const [draft, setDraft] = useState({ label: '', family: 'teacher', uniteId: '', order: '' });
  const submit = () => {
    create.mutate(
      {
        label: draft.label.trim(),
        family: draft.family,
        uniteId: draft.uniteId || null,
        ...(draft.order === '' ? {} : { order: Number(draft.order) }),
      },
      {
        onSuccess: () => {
          toast.success('Poste créé');
          setDraft({ label: '', family: 'teacher', uniteId: '', order: '' });
          setAdding(false);
        },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const del = (p) => {
    const n = p._count?.employees ?? 0;
    const suite = n
      ? `\n\n${n} fiche(s) le portent : elles garderont le libellé affiché, mais ne pointeront plus vers le référentiel.`
      : '';
    if (!window.confirm(`Supprimer « ${p.label} » ?${suite}`)) return;
    remove.mutate(p.id, {
      onSuccess: () => toast.success('Poste supprimé'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  const exporter = () =>
    downloadCsv(
      'postes.csv',
      ['Poste', 'Nature', 'Matière', 'Ordre', 'Employés', 'Actif'],
      rows.map((p) => [
        p.label, labelOf(p.family), p.unite?.labelFr ?? '', p.order,
        p._count?.employees ?? 0, p.isActive ? 'Oui' : 'Non',
      ])
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Gestion des postes</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Les métiers de l'établissement. La nature du poste décide de ce que l'employé peut faire.
          </p>
          {sansEnseignant && (
            <p className="mt-1 text-sm text-red-600">
              Aucun poste de nature « Enseignant ». Personne ne pourra être affecté à une classe
              tant qu'il n'y en a pas.
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canWrite && (
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0f1b3d] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" /> Nouveau poste
            </button>
          )}
          <button
            type="button"
            onClick={exporter}
            disabled={!rows.length}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted/60 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
          </button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={HEAD}>Poste</TableHead>
                <TableHead className={cn(HEAD, 'w-52')}>Nature</TableHead>
                <TableHead className={cn(HEAD, 'w-48')}>Matière enseignée</TableHead>
                <TableHead className={cn(HEAD, 'w-24')}>Ordre</TableHead>
                <TableHead className={cn(HEAD, 'w-28')}>Employés</TableHead>
                <TableHead className={cn(HEAD, 'w-28')} />
              </TableRow>
            </TableHeader>
            <TableBody>
              {adding && canWrite && (
                <TableRow className="bg-muted/30">
                  <TableCell className={COL}>
                    <Input
                      autoFocus
                      value={draft.label}
                      onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                      placeholder="Professeur d'arabe"
                      onKeyDown={(e) => e.key === 'Enter' && draft.label.trim().length >= 2 && submit()}
                    />
                  </TableCell>
                  <TableCell className={COL}>
                    <Select
                      value={draft.family}
                      onChange={(e) => setDraft((d) => ({ ...d, family: e.target.value }))}
                    >
                      {families.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell className={COL}>
                    <Select
                      value={draft.uniteId}
                      disabled={draft.family !== 'teacher'}
                      onChange={(e) => setDraft((d) => ({ ...d, uniteId: e.target.value }))}
                    >
                      <option value="">{draft.family === 'teacher' ? '— Aucune —' : 'Sans objet'}</option>
                      {matieres.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell className={COL}>
                    <Input
                      type="number"
                      value={draft.order}
                      onChange={(e) => setDraft((d) => ({ ...d, order: e.target.value }))}
                      placeholder="0"
                    />
                  </TableCell>
                  <TableCell className={COL} />
                  <TableCell className={cn(COL, 'text-right')}>
                    <Button
                      size="sm"
                      onClick={submit}
                      disabled={draft.label.trim().length < 2 || create.isPending}
                    >
                      <Save className="h-3.5 w-3.5" /> Créer
                    </Button>
                  </TableCell>
                </TableRow>
              )}

              {isLoading && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    Chargement…
                  </TableCell>
                </TableRow>
              )}

              {rows.map((p) => (
                <PosteRow
                  key={p.id}
                  poste={p}
                  families={families}
                  matieres={matieres}
                  canWrite={canWrite}
                  onDelete={del}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Sans unités, la colonne « Matière enseignée » n'offre rien et l'écran
          aurait l'air cassé. Le dire, et donner le chemin. */}
      {!matieres.length && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
            <span>
              Aucune matière au référentiel : la colonne « Matière enseignée » restera vide.
              Sans elle, l'emploi du temps ne saura pas qui peut enseigner l'arabe — seulement
              que le poste s'appelle « Professeur d'arabe ».
            </span>
            <a
              href="/settings/referentiel-pedagogique"
              className="whitespace-nowrap rounded-full border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium"
            >
              Créer les matières
            </a>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Renommer un poste corrige toutes les fiches qui le portent. Le supprimer ne les efface pas :
        elles gardent le libellé affiché, mais ne pointent plus vers le référentiel.
      </p>
    </div>
  );
}

/**
 * Une ligne éditable.
 *
 * Le bouton d'enregistrement ne s'allume que si la ligne a changé — sans quoi
 * on ne sait plus ce qu'on a modifié dans un tableau de trente lignes.
 */
function PosteRow({ poste, families, matieres, canWrite, onDelete }) {
  const update = useUpdatePoste();
  const [form, setForm] = useState(poste);
  useEffect(() => setForm(poste), [poste]);

  const dirty =
    form.label !== poste.label
    || form.family !== poste.family
    || (form.uniteId ?? '') !== (poste.uniteId ?? '')
    || Number(form.order) !== poste.order
    || form.isActive !== poste.isActive;

  const save = (patch) =>
    update.mutate(
      { id: poste.id, ...patch },
      {
        onSuccess: () => toast.success('Poste enregistré'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <TableRow className={cn(!poste.isActive && 'opacity-55')}>
      <TableCell className={COL}>
        {canWrite ? (
          <Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
        ) : (
          <span className="font-medium">{poste.label}</span>
        )}
      </TableCell>
      <TableCell className={COL}>
        {canWrite ? (
          <Select value={form.family} onChange={(e) => setForm((f) => ({ ...f, family: e.target.value }))}>
            {families.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
          </Select>
        ) : (
          <Badge variant={FAMILY_TONE[poste.family] ?? 'muted'}>
            {families.find((f) => f.code === poste.family)?.label ?? poste.family}
          </Badge>
        )}
      </TableCell>
      <TableCell className={COL}>
        {/* Une matière n'a de sens que pour un enseignant. Le serveur la vide
            si le poste cesse d'en être un, plutôt que refuser l'édition. */}
        {canWrite ? (
          <Select
            value={form.uniteId ?? ''}
            disabled={form.family !== 'teacher'}
            onChange={(e) => setForm((f) => ({ ...f, uniteId: e.target.value }))}
          >
            <option value="">{form.family === 'teacher' ? '— Aucune —' : 'Sans objet'}</option>
            {matieres.map((u) => <option key={u.id} value={u.id}>{u.labelFr}</option>)}
          </Select>
        ) : (
          <span className="text-sm text-muted-foreground">{poste.unite?.labelFr ?? '—'}</span>
        )}
      </TableCell>
      <TableCell className={COL}>
        {canWrite ? (
          <Input
            type="number"
            value={form.order ?? 0}
            onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))}
          />
        ) : (
          <span className="tabular-nums">{poste.order}</span>
        )}
      </TableCell>
      <TableCell className={cn(COL, 'text-center')}>
        <span className="tabular-nums text-sm text-muted-foreground">
          {poste._count?.employees ?? 0}
        </span>
      </TableCell>
      <TableCell className={cn(COL, 'text-right')}>
        {canWrite && (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              title={poste.isActive ? 'Désactiver' : 'Activer'}
              onClick={() => save({ isActive: !poste.isActive })}
              className={cn(
                'h-5 w-9 rounded-full transition-colors',
                poste.isActive ? 'bg-emerald-500' : 'bg-muted-foreground/30'
              )}
            >
              <span
                className={cn(
                  'block h-4 w-4 rounded-full bg-white transition-transform',
                  poste.isActive ? 'translate-x-4' : 'translate-x-0.5'
                )}
              />
            </button>
            <Button
              size="icon"
              variant={dirty ? 'default' : 'ghost'}
              disabled={!dirty || update.isPending}
              title="Enregistrer"
              onClick={() => save({
                label: form.label.trim(),
                family: form.family,
                uniteId: form.uniteId || null,
                order: Number(form.order) || 0,
              })}
            >
              <Save className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" title="Supprimer" onClick={() => onDelete(poste)}>
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}
