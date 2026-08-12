import { useMemo, useState } from 'react';
import {
  Check, X, AlertTriangle, Search, ChevronLeft, ChevronRight, Info, Gavel,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { levelsResource } from '@/lib/resources';
import { libelleKind, libelleEtat } from '@boti/core/evaluation';
import { unites as unitesResource } from './teaching.api';
// La liste des enseignants vit dans le module RH : c'est lui qui la sert, et
// la recopier ici en aurait fait une seconde à maintenir.
import { useEnseignants } from '@/features/hr/rh.api';
import { useEvaluations, useDeciderEvaluation, useDeciderPlusieurs } from './evaluation.api';

/**
 * La file de validation.
 *
 * ------------------------------------------------------------------------
 * CE QU'UNE LISTE PERD, ET QU'ON LUI REND.
 * ------------------------------------------------------------------------
 *
 * Validées une par une, trois épreuves d'un même mardi paraissent chacune
 * raisonnable — c'est précisément ainsi qu'une classe se retrouve avec trois
 * contrôles dans la journée. Un calendrier le montre ; une liste, non.
 *
 * Chaque ligne porte donc la CHARGE DU JOUR de sa classe, et celles qui
 * dépassent 1 sont teintées. Cocher tout et valider reste possible — c'est le
 * geste qu'on vient faire —, mais plus à l'aveugle : le bandeau compte les
 * lignes en conflit avant qu'on appuie.
 *
 * Le tri, la recherche et la pagination sont CÔTÉ ÉCRAN. Une file d'attente
 * compte quelques dizaines de lignes ; paginer côté serveur ferait trois
 * requêtes pour ce qu'un tri local fait sans latence, et casserait la sélection
 * multiple d'une page à l'autre.
 */

const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

const ETATS = [
  { code: 'proposed', label: 'Non validées' },
  { code: 'validated', label: 'Validées' },
  { code: 'refused', label: 'Refusées' },
  { code: '', label: 'Toutes' },
];

const COLONNES = [
  { cle: 'title', label: 'Examen' },
  { cle: 'classLabel', label: 'Classe' },
  { cle: 'kind', label: 'Type' },
  { cle: 'periode', label: 'Période' },
  { cle: 'teacherLabel', label: 'Enseignant' },
  { cle: 'date', label: 'Date' },
];

const initiales = (nom) =>
  String(nom ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase();

export default function FileValidationEvaluations({ academicYearId }) {
  const { data: levels } = levelsResource.useList();
  const { data: unitesData } = unitesResource.useList();
  const { data: enseignantsData } = useEnseignants(
    academicYearId ? { academicYearId } : undefined
  );

  const [state, setState] = useState('proposed');
  const [levelId, setLevelId] = useState('');
  const [uniteId, setUniteId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [q, setQ] = useState('');
  const [tri, setTri] = useState({ cle: 'date', sens: 1 });
  const [taille, setTaille] = useState(10);
  const [page, setPage] = useState(1);
  const [choisies, setChoisies] = useState(new Set());
  const [groupe, setGroupe] = useState(null); // 'validated' | 'refused'

  const { data, isLoading } = useEvaluations(
    academicYearId
      ? {
        academicYearId,
        ...(state ? { state } : {}),
        ...(levelId ? { levelId } : {}),
        ...(uniteId ? { uniteId } : {}),
        ...(employeeId ? { employeeId } : {}),
      }
      : undefined
  );
  const decider = useDeciderEvaluation();
  const deciderPlusieurs = useDeciderPlusieurs();

  const lignes = useMemo(() => {
    const rows = (data?.evaluations ?? []).map((e) => ({
      ...e,
      periode: e.period?.label ?? '—',
    }));
    const needle = q.trim().toLowerCase();
    const filtrees = needle
      ? rows.filter((e) =>
        `${e.title} ${e.uniteLabel} ${e.classLabel} ${e.teacherLabel ?? ''}`
          .toLowerCase().includes(needle))
      : rows;
    return [...filtrees].sort((a, b) => {
      const x = String(a[tri.cle] ?? '');
      const y = String(b[tri.cle] ?? '');
      // Départage par `id` : deux épreuves du même jour changeraient d'ordre
      // d'un rendu à l'autre, et la case cochée suivrait une autre ligne.
      return (x.localeCompare(y) || String(a.id).localeCompare(String(b.id))) * tri.sens;
    });
  }, [data, q, tri]);

  const pages = Math.max(1, Math.ceil(lignes.length / taille));
  const pageSure = Math.min(page, pages);
  const visibles = lignes.slice((pageSure - 1) * taille, pageSure * taille);

  const enConflit = lignes.filter((e) => (e.chargeDuJour ?? 1) > 1);
  const choisiesEnConflit = [...choisies].filter(
    (id) => enConflit.some((e) => e.id === id)
  ).length;

  const basculer = (id) =>
    setChoisies((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  const toutesVisibles = visibles.length > 0 && visibles.every((e) => choisies.has(e.id));
  const basculerPage = () =>
    setChoisies((s) => {
      const n = new Set(s);
      if (toutesVisibles) visibles.forEach((e) => n.delete(e.id));
      else visibles.forEach((e) => n.add(e.id));
      return n;
    });

  const trierPar = (cle) =>
    setTri((t) => ({ cle, sens: t.cle === cle ? -t.sens : 1 }));

  const unique = (id, etat, note) =>
    decider.mutate({ id, state: etat, note }, {
      onSuccess: () => toast.success(etat === 'validated' ? 'Évaluation annoncée' : 'Évaluation refusée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------- les filtres */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <Label className="text-[11px]">Niveau</Label>
            <Select className="h-9 w-auto min-w-40" value={levelId}
              onChange={(e) => { setLevelId(e.target.value); setPage(1); }}>
              <option value="">Tous les niveaux</option>
              {(levels ?? []).map((l) => (
                <option key={l.id} value={l.id}>{l.labelFr}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Unité</Label>
            <Select className="h-9 w-auto min-w-44" value={uniteId}
              onChange={(e) => { setUniteId(e.target.value); setPage(1); }}>
              <option value="">Toutes les unités</option>
              {(unitesData?.unites ?? unitesData ?? []).map((u) => (
                <option key={u.id} value={u.id}>{u.labelFr}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Enseignant</Label>
            <Select className="h-9 w-auto min-w-44" value={employeeId}
              onChange={(e) => { setEmployeeId(e.target.value); setPage(1); }}>
              <option value="">Tous les enseignants</option>
              {(enseignantsData?.enseignants ?? []).map((p) => (
                <option key={p.id} value={p.id}>{p.lastName} {p.firstName}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">État</Label>
            <Select className="h-9 w-auto min-w-36" value={state}
              onChange={(e) => { setState(e.target.value); setPage(1); setChoisies(new Set()); }}>
              {ETATS.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
            </Select>
          </div>
          <div className="relative min-w-52 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-9 pl-9" placeholder="Rechercher…" value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
        </CardContent>
      </Card>

      {/* Ce que la liste ferait perdre, rendu avant qu'on coche tout. */}
      {enConflit.length > 0 && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-start gap-2 p-3.5 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>{enConflit.length} évaluation{enConflit.length > 1 ? 's' : ''}</strong> tombe
              {enConflit.length > 1 ? 'nt' : ''} un jour où la classe en subit déjà une autre. Les
              lignes concernées sont teintées : validées d'un bloc, elles produisent une journée
              qu'aucun des enseignants ne pouvait voir depuis sa matière.
            </span>
          </CardContent>
        </Card>
      )}

      {/* --------------------------------------------------------- la table */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">
            Afficher
            <Select className="h-8 w-auto" value={taille}
              onChange={(e) => { setTaille(Number(e.target.value)); setPage(1); }}>
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
            éléments
          </span>
          <span className="text-muted-foreground tabular-nums">
            {lignes.length} évaluation{lignes.length > 1 ? 's' : ''}
            {choisies.size > 0 && ` · ${choisies.size} sélectionnée${choisies.size > 1 ? 's' : ''}`}
          </span>
        </div>

        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
          ) : !lignes.length ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              Aucune évaluation ne correspond à ces filtres.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input type="checkbox" className="h-4 w-4 accent-brand"
                      checked={toutesVisibles} onChange={basculerPage} />
                  </TableHead>
                  {COLONNES.map((c) => (
                    <TableHead key={c.cle}>
                      <button type="button" className="flex items-center gap-1 hover:text-foreground"
                        onClick={() => trierPar(c.cle)}>
                        {c.label}
                        <span className="text-[10px] opacity-60">
                          {tri.cle === c.cle ? (tri.sens > 0 ? '▲' : '▼') : '↕'}
                        </span>
                      </button>
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.map((e) => {
                  const conflit = (e.chargeDuJour ?? 1) > 1;
                  return (
                    <TableRow key={e.id} className={cn(conflit && 'bg-amber-50/70')}>
                      <TableCell>
                        <input type="checkbox" className="h-4 w-4 accent-brand"
                          checked={choisies.has(e.id)} onChange={() => basculer(e.id)} />
                      </TableCell>
                      <TableCell>
                        <span className="block font-semibold">{e.uniteLabel}</span>
                        <span className="block text-xs text-muted-foreground">{e.title}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{e.classLabel}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {libelleKind(e.kind)}{e.rang ? ` ${e.rang.rang}` : ''}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{e.periode}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-[10px] font-bold">
                            {initiales(e.teacherLabel ?? e.createdByLabel)}
                          </span>
                          <span className="text-sm">
                            {e.teacherLabel ?? (
                              <span className="text-muted-foreground">Non précisé</span>
                            )}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">
                        {frDate(e.date)}
                        {conflit && (
                          <span className="ml-1.5 text-xs font-semibold text-amber-700">
                            ({e.chargeDuJour} ce jour-là)
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {e.state === 'proposed' ? (
                          <span className="flex justify-end gap-1.5">
                            <button type="button" title="Valider"
                              onClick={() => unique(e.id, 'validated')}
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 transition hover:bg-emerald-600 hover:text-white">
                              <Check className="h-4 w-4" strokeWidth={3} />
                            </button>
                            <button type="button" title="Refuser"
                              onClick={() => setGroupe({ mode: 'refused', ids: [e.id] })}
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 text-red-700 transition hover:bg-red-600 hover:text-white">
                              <X className="h-4 w-4" strokeWidth={3} />
                            </button>
                          </span>
                        ) : (
                          <Badge variant={e.state === 'validated' ? 'success' : 'muted'}>
                            {libelleEtat(e.state)}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {/* -------------------------------------- actions groupées + pages */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
          <span className="flex flex-wrap items-center gap-2">
            <Button
              disabled={!choisies.size}
              onClick={() => setGroupe({ mode: 'validated', ids: [...choisies] })}
            >
              <Check className="h-4 w-4" /> Valider la sélection
            </Button>
            <Button
              variant="destructive"
              disabled={!choisies.size}
              onClick={() => setGroupe({ mode: 'refused', ids: [...choisies] })}
            >
              <X className="h-4 w-4" /> Refuser la sélection
            </Button>
            {choisiesEnConflit > 0 && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                dont {choisiesEnConflit} en conflit de journée
              </span>
            )}
          </span>

          <span className="flex items-center gap-1 text-sm">
            <Button variant="ghost" size="icon" disabled={pageSure <= 1}
              onClick={() => setPage(pageSure - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-2 tabular-nums text-muted-foreground">
              {pageSure} / {pages}
            </span>
            <Button variant="ghost" size="icon" disabled={pageSure >= pages}
              onClick={() => setPage(pageSure + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </span>
        </div>
      </Card>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Valider annonce l'évaluation ; refuser la conserve au planning avec son motif. Le compte
        « ce jour-là » porte sur toute la journée de la classe, même sur les lignes que les filtres
        ne montrent pas.
      </p>

      {groupe && (
        <DialogGroupe
          mode={groupe.mode}
          nombre={groupe.ids.length}
          conflits={groupe.ids.filter((id) => enConflit.some((e) => e.id === id)).length}
          onClose={() => setGroupe(null)}
          enCours={deciderPlusieurs.isPending || decider.isPending}
          onValider={(note) => {
            const suite = {
              onSuccess: (r) => {
                const echecs = r?.echecs?.length ?? 0;
                if (echecs) toast.error(`${echecs} n'ont pas pu être traitées`);
                else toast.success(
                  groupe.mode === 'validated' ? 'Évaluations annoncées' : 'Évaluations refusées'
                );
                setChoisies(new Set());
                setGroupe(null);
              },
              onError: (e) => toast.error(e.message || 'Échec'),
            };
            deciderPlusieurs.mutate({ ids: groupe.ids, state: groupe.mode, note }, suite);
          }}
        />
      )}
    </div>
  );
}

function DialogGroupe({ mode, nombre, conflits, onClose, onValider, enCours }) {
  const [note, setNote] = useState('');
  const valide = mode === 'validated';
  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title={valide ? `Valider ${nombre} évaluation${nombre > 1 ? 's' : ''}`
          : `Refuser ${nombre} évaluation${nombre > 1 ? 's' : ''}`}
        description={valide
          ? 'Elles seront annoncées au calendrier de leur classe.'
          : 'Elles resteront au planning, marquées refusées, avec leur motif.'}
      />

      {conflits > 0 && valide && (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>{conflits}</strong> de ces épreuves tombe{conflits > 1 ? 'nt' : ''} un jour où
            la classe en subit déjà une autre. Vous pouvez valider quand même — mais c'est
            précisément la journée que personne ne voit depuis une seule matière.
          </span>
        </p>
      )}

      <div className="space-y-1">
        <Label className="text-xs">Motif {valide ? '(facultatif)' : ''}</Label>
        <Input value={note} onChange={(e) => setNote(e.target.value)}
          placeholder={valide ? 'Vu' : 'Trop proche d’un autre contrôle'} />
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={enCours}>Annuler</Button>
        <Button variant={valide ? 'default' : 'destructive'} disabled={enCours}
          onClick={() => onValider(note.trim() || null)}>
          <Gavel className="h-4 w-4" /> {valide ? 'Valider' : 'Refuser'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
