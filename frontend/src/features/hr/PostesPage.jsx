import { useEffect, useMemo, useState } from 'react';
import {
  Plus, Trash2, Save, Info, FileSpreadsheet, Briefcase, AlertTriangle, X,
} from 'lucide-react';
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
 * Le poste dit la FONCTION — professeur, responsable pédagogique, agent de
 * sortie — et rien de plus. Il a porté une matière le temps d'une journée ;
 * elle vit désormais sur la personne, dans l'onglet « Matières » de sa fiche,
 * où elle peut être multiple. Un poste par matière aurait multiplié ce
 * référentiel par celui des unités.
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
  const create = useCreatePoste();
  const remove = useRemovePoste();
  const [adding, setAdding] = useState(false);

  const families = vocab?.families ?? [];
  // Mémoïsée : `?? []` fabrique un tableau neuf à chaque rendu tant que la
  // requête n'a rien retourné, ce qui relancerait les comptes en boucle.
  const rows = useMemo(() => data?.postes ?? [], [data]);
  const labelOf = (code) => families.find((f) => f.code === code)?.label ?? code;

  const sansEnseignant = useMemo(
    () => rows.filter((p) => p.family === 'teacher' && p.isActive).length === 0 && rows.length > 0,
    [rows]
  );

  // Les deux chiffres qui décrivent le référentiel : combien de postes servent,
  // et combien de personnes ils rangent.
  const actifs = useMemo(() => rows.filter((p) => p.isActive).length, [rows]);
  const employes = useMemo(
    () => rows.reduce((n, p) => n + (p._count?.employees ?? 0), 0),
    [rows]
  );

  const [draft, setDraft] = useState({ label: '', family: 'teacher', order: '' });
  const submit = () => {
    create.mutate(
      {
        label: draft.label.trim(),
        family: draft.family,
        ...(draft.order === '' ? {} : { order: Number(draft.order) }),
      },
      {
        onSuccess: () => {
          toast.success('Poste créé');
          setDraft({ label: '', family: 'teacher', order: '' });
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
      ['Poste', 'Nature', 'Ordre', 'Employés', 'Actif'],
      rows.map((p) => [
        p.label, labelOf(p.family), p.order,
        p._count?.employees ?? 0, p.isActive ? 'Oui' : 'Non',
      ])
    );

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <Briefcase className="h-4 w-4" /> Référentiel
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Les postes de l'établissement
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                {rows.length === 0
                  ? 'La nature du poste décide de ce que l’employé peut faire.'
                  : <>
                    <strong className="text-base tabular-nums">{actifs}</strong> poste
                    {actifs > 1 ? 's' : ''} en service sur <span className="tabular-nums">{rows.length}</span>
                    {' · '}<span className="tabular-nums">{employes}</span> employé
                    {employes > 1 ? 's' : ''} rangé{employes > 1 ? 's' : ''}
                  </>}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setAdding((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
                >
                  {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {adding ? 'Annuler' : 'Nouveau poste'}
                </button>
              )}
              <button
                type="button"
                onClick={exporter}
                disabled={!rows.length}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Un référentiel sans poste enseignant bloque TOUT l'emploi du temps sans
          rien dire : c'est une alerte, pas une ligne de texte gris. */}
      {sansEnseignant && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-amber-900">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <span>
              <strong>Aucun poste de nature « Enseignant ».</strong> Personne ne pourra être affecté
              à une classe tant qu'il n'y en a pas — c'est la famille du poste, et elle seule, qui
              rend un employé éligible.
            </span>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={HEAD}>Poste</TableHead>
                <TableHead className={cn(HEAD, 'w-52')}>Nature</TableHead>
                <TableHead className={cn(HEAD, 'w-24')}>Ordre</TableHead>
                <TableHead className={cn(HEAD, 'w-28')}>Employés</TableHead>
                <TableHead className={cn(HEAD, 'w-32')} />
              </TableRow>
            </TableHeader>
            <TableBody>
              {adding && canWrite && (
                <TableRow className="bg-primary/5">
                  <TableCell className={COL}>
                    <Input
                      autoFocus
                      className="h-11"
                      value={draft.label}
                      onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                      placeholder="Professeur d'arabe"
                      onKeyDown={(e) => e.key === 'Enter' && draft.label.trim().length >= 2 && submit()}
                    />
                  </TableCell>
                  <TableCell className={COL}>
                    <Select
                      className="h-11"
                      value={draft.family}
                      onChange={(e) => setDraft((d) => ({ ...d, family: e.target.value }))}
                    >
                      {families.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell className={COL}>
                    <Input
                      type="number"
                      className="h-11 tabular-nums"
                      value={draft.order}
                      onChange={(e) => setDraft((d) => ({ ...d, order: e.target.value }))}
                      placeholder="0"
                    />
                  </TableCell>
                  <TableCell className={COL} />
                  <TableCell className={cn(COL, 'text-right')}>
                    <Button
                      onClick={submit}
                      disabled={draft.label.trim().length < 2 || create.isPending}
                    >
                      <Save className="h-3.5 w-3.5" /> Créer
                    </Button>
                  </TableCell>
                </TableRow>
              )}

              {/* Des squelettes plutôt qu'un « Chargement… » : le tableau garde
                  sa hauteur, et rien ne saute au moment où les lignes arrivent. */}
              {isLoading && [0, 1, 2, 3].map((i) => (
                <TableRow key={`sk-${i}`}>
                  {[0, 1, 2, 3, 4].map((j) => (
                    <TableCell key={j} className={COL}>
                      <div className="h-5 animate-pulse rounded bg-muted/60" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}

              {!isLoading && !rows.length && !adding && (
                <TableRow>
                  <TableCell colSpan={5} className="py-16">
                    <div className="flex flex-col items-center gap-2.5 text-center">
                      <Briefcase className="h-10 w-10 opacity-40" />
                      <p className="text-base font-semibold">Aucun poste au référentiel</p>
                      <p className="max-w-lg text-sm text-muted-foreground">
                        Chaque employé se range dans un poste, et c'est la nature de ce poste qui
                        le rend affectable à une classe. Tant qu'il est vide, aucune fiche ne peut
                        être classée.
                      </p>
                      {canWrite && (
                        <Button variant="outline" className="mt-2" onClick={() => setAdding(true)}>
                          <Plus className="h-4 w-4" /> Créer le premier poste
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {rows.map((p) => (
                <PosteRow
                  key={p.id}
                  poste={p}
                  families={families}
                  canWrite={canWrite}
                  onDelete={del}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Le poste dit la fonction ; ce qu'un professeur enseigne se déclare sur sa fiche, onglet
        « Matières ». Renommer un poste corrige toutes les fiches qui le portent. Le supprimer ne les efface pas :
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
function PosteRow({ poste, families, canWrite, onDelete }) {
  const update = useUpdatePoste();
  const [form, setForm] = useState(poste);
  useEffect(() => setForm(poste), [poste]);

  const dirty =
    form.label !== poste.label
    || form.family !== poste.family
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
    <TableRow
      className={cn(
        'transition-colors',
        !poste.isActive && 'opacity-55',
        dirty && 'bg-amber-50/60'
      )}
    >
      <TableCell className={COL}>
        {canWrite ? (
          <Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
        ) : (
          <span className="font-semibold">{poste.label}</span>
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
        {canWrite ? (
          <Input
            type="number"
            className="tabular-nums"
            value={form.order ?? 0}
            onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))}
          />
        ) : (
          <span className="tabular-nums">{poste.order}</span>
        )}
      </TableCell>
      <TableCell className={cn(COL, 'text-center')}>
        {/* Le nombre de fiches concernées : c'est lui qui dit ce qu'une
            suppression coûterait, et il se lit avant de cliquer la corbeille. */}
        {(poste._count?.employees ?? 0) > 0 ? (
          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-muted px-2 text-sm font-semibold tabular-nums">
            {poste._count.employees}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className={cn(COL, 'text-right')}>
        {canWrite && (
          <div className="flex items-center justify-end gap-1.5">
            {/* Un poste désactivé reste dans l'histoire des fiches mais ne se
                propose plus : l'aplat vert dit « en service » sans légende. */}
            <button
              type="button"
              title={poste.isActive ? 'Désactiver ce poste' : 'Remettre ce poste en service'}
              onClick={() => save({ isActive: !poste.isActive })}
              className={cn(
                'flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                poste.isActive ? 'bg-emerald-600' : 'bg-muted-foreground/30'
              )}
            >
              <span
                className={cn(
                  'block h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
                  poste.isActive ? 'translate-x-5' : 'translate-x-0.5'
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
