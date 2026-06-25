import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Receipt } from 'lucide-react';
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
import { servicesResource, useServiceDetail } from './finance.api';

const FREQUENCIES = [
  { value: 'unique', label: 'Unique (une fois)' },
  { value: 'mensuel', label: 'Mensuel' },
  { value: 'annuel', label: 'Annuel' },
];
const freqLabel = (f) => FREQUENCIES.find((x) => x.value === f)?.label ?? f;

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

      {editing && (
        <ServiceDialog
          serviceId={editing === 'new' ? null : editing.id}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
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
    const payload = { name: name.trim(), description: description || null, frequency, tarifs };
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
