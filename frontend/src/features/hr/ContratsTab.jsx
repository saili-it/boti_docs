import { useState } from 'react';
import { Plus, Trash2, Save, X, Info, CircleDot } from 'lucide-react';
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
import { useContracts, useContractKinds, useCreateContract, useRemoveContract } from './rh.api';

/**
 * Les contrats de l'employé.
 *
 * Une LISTE, pas un formulaire : un contrat se renouvelle, et écraser celui de
 * l'an dernier ferait perdre depuis quand la personne est là et ce qu'on lui
 * devait alors.
 *
 * Le contrat COURANT est désigné par le serveur, qui le déduit des dates. Un
 * drapeau se désynchronise dès qu'on oublie de l'éteindre, et deux contrats
 * courants donneraient deux volumes horaires à la même personne.
 */

const fr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

export default function ContratsTab({ employee }) {
  const canWrite = useAuthStore((s) => s.can('employee:write'));
  const { data, isLoading } = useContracts(employee.id);
  const { data: vocab } = useContractKinds();
  const remove = useRemoveContract();
  const [adding, setAdding] = useState(false);

  const kinds = vocab?.kinds ?? [];
  const rows = data?.contracts ?? [];
  const labelOf = (code) => kinds.find((k) => k.code === code)?.label ?? code;

  const del = (c) => {
    if (!window.confirm(`Supprimer le contrat du ${fr(c.startDate)} ?`)) return;
    remove.mutate(c.id, {
      onSuccess: () => toast.success('Contrat supprimé'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });
  };

  return (
    <div className="space-y-4">
      {canWrite && (
        <div className="flex justify-end">
          <Button onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Nouveau contrat
          </Button>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <p>
              Aucun contrat. Tant qu'il n'y en a pas, on ne sait ni combien d'heures cette personne
              doit, ni si elle est vacataire — et l'emploi du temps ne peut rien en déduire.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nature</TableHead>
                  <TableHead>Période</TableHead>
                  <TableHead className="text-right">Heures/semaine</TableHead>
                  <TableHead className="text-right">Max/jour</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => {
                  const courant = c.id === data.currentId;
                  return (
                    <TableRow key={c.id} className={cn(!courant && 'opacity-60')}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge variant={c.kind === 'vacataire' ? 'secondary' : 'muted'}>
                            {labelOf(c.kind)}
                          </Badge>
                          {courant && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <CircleDot className="h-3 w-3" /> en cours
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {fr(c.startDate)} → {c.endDate ? fr(c.endDate) : 'indéterminée'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.weeklyHours ?? '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.maxHoursPerDay ?? '—'}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{c.note || '—'}</TableCell>
                      <TableCell className="text-right">
                        {canWrite && (
                          <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(c)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Le contrat « en cours » se déduit des dates, il ne se coche pas. Deux contrats ne peuvent
        pas se chevaucher : terminez le précédent avant d'en ouvrir un nouveau.
      </p>

      {adding && (
        <ContratDialog employeeId={employee.id} kinds={kinds} onClose={() => setAdding(false)} />
      )}
    </div>
  );
}

function ContratDialog({ employeeId, kinds, onClose }) {
  const create = useCreateContract();
  const [form, setForm] = useState({
    kind: 'cdi',
    startDate: '',
    endDate: '',
    weeklyHours: '',
    maxHoursPerDay: '',
    note: '',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.startDate && (!form.endDate || form.endDate >= form.startDate);

  const submit = () =>
    create.mutate(
      {
        employeeId,
        kind: form.kind,
        startDate: form.startDate,
        endDate: form.endDate || null,
        // Une chaîne vide veut dire « pas renseigné », donc NULL — et surtout
        // pas 0, qui voudrait dire « aucune heure ».
        weeklyHours: form.weeklyHours === '' ? null : Number(form.weeklyHours),
        maxHoursPerDay: form.maxHoursPerDay === '' ? null : Number(form.maxHoursPerDay),
        note: form.note.trim() || null,
      },
      {
        onSuccess: () => { toast.success('Contrat enregistré'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Nouveau contrat"
        description="Ce que l'école doit à cette personne, et sur quelle période."
      />

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Nature</Label>
            <Select value={form.kind} onChange={set('kind')}>
              {kinds.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Heures / semaine</Label>
            <Input
              type="number"
              step="0.5"
              min="0"
              value={form.weeklyHours}
              onChange={set('weeklyHours')}
              placeholder="Laisser vide si non compté"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Début</Label>
            <Input type="date" value={form.startDate} onChange={set('startDate')} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Fin</Label>
            <Input
              type="date"
              value={form.endDate}
              min={form.startDate || undefined}
              onChange={set('endDate')}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Maximum d'heures par jour</Label>
          <Input
            type="number"
            step="0.5"
            min="0"
            value={form.maxHoursPerDay}
            onChange={set('maxHoursPerDay')}
            placeholder="Facultatif"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Note</Label>
          <Input value={form.note} onChange={set('note')} placeholder="Renouvellement 2026-2027" />
        </div>

        {form.kind === 'vacataire' && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Un vacataire enseigne ailleurs : <strong>aucun n'est disponible à plein temps</strong>.
            Un onglet « Disponibilités » apparaîtra une fois ce contrat enregistré — tant qu'elles
            ne sont pas saisies, l'emploi du temps refusera de lui poser un cours, parce que le
            poser reviendrait à inventer sa disponibilité.
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!valid || create.isPending}>
          <Save className="h-4 w-4" /> {create.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
