import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Receipt, Filter, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { levelsResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import { Select } from '@/components/ui/select';
import { DISCOUNT_POLICIES, policyLabel } from '@/lib/remise';
import { servicesResource, useServiceDetail, useGrille } from './finance.api';

const FREQUENCIES = [
  { value: 'unique', label: 'Unique (une fois)' },
  { value: 'mensuel', label: 'Mensuel' },
  { value: 'annuel', label: 'Annuel' },
];
const freqLabel = (f) => FREQUENCIES.find((x) => x.value === f)?.label ?? f;
// Badge tone per remise policy: refused = neutral, admin-only = highlighted.
const policyVariant = (p) => (p === 'none' ? 'muted' : p === 'admin' ? 'warning' : 'secondary');
const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * Tab 1 — Services de l'école. Creating a service also sets its per-niveau prices
 * (price + obligatoire/optionnel) in the same dialog → it builds the grille too.
 */
export default function ServicesTab() {
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const { data: services, isLoading } = servicesResource.useList();
  const remove = servicesResource.useRemove();
  const [editing, setEditing] = useState(null); // 'new' | service row | null

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">
            Services de l'école
            {!isLoading && <span className="ml-2 text-sm font-normal text-muted-foreground">({services?.length ?? 0})</span>}
          </h2>
          <p className="text-sm text-muted-foreground">
            Chaque service est créé avec son prix et les niveaux où il s'applique.
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> Nouveau service
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !services?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
            <Receipt className="h-8 w-8 opacity-40" />
            <p className="text-sm">Aucun service. Créez-en un (inscription, transport, cantine…).</p>
            {canWrite && (
              <Button variant="outline" size="sm" onClick={() => setEditing('new')}>
                <Plus className="h-4 w-4" /> Créer le premier service
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Fréquence</TableHead>
                  <TableHead>Remise acceptée</TableHead>
                  <TableHead>Niveaux tarifés</TableHead>
                  <TableHead>Actif</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{freqLabel(s.frequency)}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={policyVariant(s.discountPolicy)}>
                        {policyLabel(s.discountPolicy)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="muted">{s._count?.tarifs ?? '—'}</Badge>
                    </TableCell>
                    <TableCell>
                      {s.isActive === false ? <Badge variant="muted">inactif</Badge> : <Badge variant="success">actif</Badge>}
                    </TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" title="Modifier" onClick={() => setEditing(s)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Supprimer"
                          onClick={() =>
                            remove.mutate(s.id, {
                              onSuccess: () => toast.success('Service supprimé'),
                              onError: (e) => toast.error(e.message || 'Échec'),
                            })
                          }>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Detailed, filterable view: every tarif line (service × niveau). */}
      <TarifLines services={services} />

      {editing && (
        <ServiceDialog
          serviceId={editing === 'new' ? null : editing.id}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/**
 * Detailed grille view: one row per configured tarif line, showing the service,
 * the niveau, the price, whether it's obligatoire, and the billing frequency.
 * Filterable by niveau and by service, plus free-text search.
 */
function TarifLines({ services }) {
  const { data: levels } = levelsResource.useList();
  const [levelId, setLevelId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [search, setSearch] = useState('');

  // Server-side filter by niveau (the /grille endpoint supports it); service &
  // search are applied client-side over the returned matrix.
  const { data: grille, isLoading } = useGrille(levelId || undefined);

  // Frequency per service (the grid doesn't carry it; join from the list).
  const freqById = useMemo(
    () => Object.fromEntries((services || []).map((s) => [s.id, s.frequency])),
    [services]
  );

  // Flatten the matrix to one row per SET line.
  const allLines = useMemo(() => {
    const out = [];
    for (const row of grille?.rows ?? []) {
      for (const line of row.lines) {
        if (!line.set) continue; // only niveaux this service actually applies to
        out.push({
          key: `${row.level.id}:${line.serviceId}`,
          levelId: row.level.id,
          levelLabel: row.level.labelFr,
          cycle: row.level.cycle,
          serviceId: line.serviceId,
          serviceName: line.serviceName,
          price: line.price,
          obligatoire: line.obligatoire,
          frequency: freqById[line.serviceId],
        });
      }
    }
    return out;
  }, [grille, freqById]);

  const lines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLines.filter((l) => {
      if (serviceId && l.serviceId !== serviceId) return false;
      if (q && !`${l.serviceName} ${l.levelLabel} ${l.cycle}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allLines, serviceId, search]);

  const total = useMemo(() => lines.reduce((s, l) => s + (Number(l.price) || 0), 0), [lines]);
  const hasFilter = levelId || serviceId || search.trim();

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Filter className="h-4 w-4" /> Détail des tarifs
          </div>
          <div className="ml-auto flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Niveau</Label>
              <Select value={levelId} onChange={(e) => setLevelId(e.target.value)} className="w-44">
                <option value="">Tous les niveaux</option>
                {(levels || []).map((l) => (
                  <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Service</Label>
              <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="w-44">
                <option value="">Tous les services</option>
                {(services || []).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Recherche</Label>
              <Input
                className="w-44"
                placeholder="Service, niveau…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {hasFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setLevelId(''); setServiceId(''); setSearch(''); }}
              >
                <X className="h-4 w-4" /> Réinitialiser
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Chargement…</p>
        ) : !lines.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {hasFilter ? 'Aucun tarif ne correspond aux filtres.' : 'Aucun tarif configuré. Ajoutez un service avec ses niveaux.'}
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Cycle</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Fréquence</TableHead>
                  <TableHead className="text-right">Prix</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((l) => (
                  <TableRow key={l.key}>
                    <TableCell className="font-medium">{l.serviceName}</TableCell>
                    <TableCell>{l.levelLabel}</TableCell>
                    <TableCell><Badge variant="muted">{l.cycle}</Badge></TableCell>
                    <TableCell>
                      {l.obligatoire
                        ? <Badge variant="secondary">Obligatoire</Badge>
                        : <Badge variant="warning">Optionnel</Badge>}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-muted-foreground">{freqLabel(l.frequency)}</span>
                    </TableCell>
                    <TableCell className="text-right font-medium">{money(l.price)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between border-t pt-3 text-sm">
              <span className="text-muted-foreground">{lines.length} ligne(s)</span>
              <span className="font-medium">Total affiché : {money(total)}</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** Combined create/edit: name + per-niveau price grid. */
function ServiceDialog({ serviceId, onClose }) {
  const isEdit = Boolean(serviceId);
  const { data: levels } = levelsResource.useList();
  const { data: detail } = useServiceDetail(serviceId);
  const create = servicesResource.useCreate();
  const update = servicesResource.useUpdate();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('mensuel');
  // Which remise may reduce this service: aucune / remise / remise admin.
  const [discountPolicy, setDiscountPolicy] = useState('standard');
  // per-levelId: { checked, price, obligatoire }
  const [lines, setLines] = useState({});

  // Seed from levels (and existing detail when editing).
  useEffect(() => {
    if (!levels) return;
    const existing = Object.fromEntries((detail?.tarifs ?? []).map((t) => [t.levelId, t]));
    const next = {};
    for (const l of levels) {
      const t = existing[l.id];
      next[l.id] = {
        checked: Boolean(t),
        price: t?.price ?? 0,
        obligatoire: t?.obligatoire ?? true,
      };
    }
    setLines(next);
    if (detail) {
      setName(detail.name ?? '');
      setDescription(detail.description ?? '');
      setFrequency(detail.frequency ?? 'mensuel');
      setDiscountPolicy(detail.discountPolicy ?? 'standard');
    }
  }, [levels, detail]);

  const setLine = (id, field, value) =>
    setLines((ls) => ({ ...ls, [id]: { ...ls[id], [field]: value } }));

  const submit = () => {
    if (!name.trim()) return toast.error('Nom du service requis');
    const tarifs = (levels || [])
      .filter((l) => lines[l.id]?.checked)
      .map((l) => ({
        levelId: l.id,
        price: Number(lines[l.id].price) || 0,
        obligatoire: Boolean(lines[l.id].obligatoire),
      }));
    const payload = {
      name: name.trim(),
      description: description || null,
      frequency,
      discountPolicy,
      tarifs,
    };
    const opts = {
      onSuccess: () => {
        toast.success(isEdit ? 'Service mis à jour' : 'Service créé');
        onClose();
      },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isEdit) update.mutate({ id: serviceId, ...payload }, opts);
    else create.mutate(payload, opts);
  };

  const busy = create.isPending || update.isPending;

  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title={isEdit ? 'Modifier le service' : 'Nouveau service'}
        description="Définissez le service, son prix et les niveaux concernés."
      />

      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label>Nom du service *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Transport…" />
          </div>
          <div className="space-y-1">
            <Label>Fréquence</Label>
            <Select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
              {FREQUENCIES.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Description</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>

        <div className="space-y-1">
          <Label>Remise acceptée</Label>
          <Select value={discountPolicy} onChange={(e) => setDiscountPolicy(e.target.value)}>
            {DISCOUNT_POLICIES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">
            {discountPolicy === 'none'
              ? 'Ce service est toujours facturé au prix plein : aucune remise ne le réduit.'
              : discountPolicy === 'admin'
                ? "Seule une remise réservée à l'administrateur peut réduire ce service."
                : 'Une remise normale réduit ce service (une remise admin aussi).'}
          </p>
        </div>

        <div>
          <Label>Tarifs par niveau</Label>
          <p className="mb-2 text-xs text-muted-foreground">
            Cochez les niveaux concernés, puis fixez le prix et s'il est obligatoire.
          </p>
          <div className="max-h-72 overflow-y-auto rounded-md border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 text-left">Niveau</th>
                  <th className="px-3 py-2 text-center">Appliquer</th>
                  <th className="px-3 py-2 text-left">Type</th>
                  <th className="px-3 py-2 text-left">Prix (DH)</th>
                </tr>
              </thead>
              <tbody>
                {(levels || []).length === 0 && (
                  <tr><td colSpan={4} className="px-3 py-4 text-center text-muted-foreground">Aucun niveau. Créez des niveaux d'abord.</td></tr>
                )}
                {(levels || []).map((l) => {
                  const ln = lines[l.id] || { checked: false, price: 0, obligatoire: true };
                  return (
                    <tr key={l.id} className={cn('border-b last:border-0', !ln.checked && 'opacity-60')}>
                      <td className="px-3 py-2 font-medium">
                        {l.labelFr} <span className="text-xs text-muted-foreground">({l.cycle})</span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input type="checkbox" checked={ln.checked}
                          onChange={(e) => setLine(l.id, 'checked', e.target.checked)} />
                      </td>
                      <td className="px-3 py-2">
                        <div className="inline-flex rounded-md border p-0.5">
                          <button type="button" disabled={!ln.checked}
                            onClick={() => setLine(l.id, 'obligatoire', true)}
                            className={cn('rounded px-2 py-0.5 text-xs font-medium',
                              ln.obligatoire ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
                            Oblig.
                          </button>
                          <button type="button" disabled={!ln.checked}
                            onClick={() => setLine(l.id, 'obligatoire', false)}
                            className={cn('rounded px-2 py-0.5 text-xs font-medium',
                              !ln.obligatoire ? 'bg-amber-500 text-white' : 'text-muted-foreground')}>
                            Option.
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Input type="number" min={0} className="h-8 w-28"
                          value={ln.price} disabled={!ln.checked}
                          onChange={(e) => setLine(l.id, 'price', e.target.value)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>Annuler</Button>
        <Button onClick={submit} disabled={busy}>{isEdit ? 'Enregistrer' : 'Créer'}</Button>
      </DialogFooter>
    </Dialog>
  );
}
