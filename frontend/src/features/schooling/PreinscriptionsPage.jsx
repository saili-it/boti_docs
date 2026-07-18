import { useState } from 'react';
import { useNavigate } from 'react-router';
import { FilePlus, ChevronRight, CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  preinscriptionsResource,
  levelsResource,
  academicYearsResource,
} from '@/lib/resources';
import { formatDate as fmt, selectableYears } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const STATUS_TABS = [
  { value: 'pending', label: 'Nouveaux' },
  { value: 'scheduled', label: 'RDV planifiés' },
  { value: 'to_recontact', label: 'À rappeler' },
  { value: 'accepted', label: 'Acceptées' },
  { value: 'converted', label: 'Converties' },
  { value: 'lost', label: 'Perdues' },
  { value: 'rejected', label: 'Rejetées' },
];

const STATUS_META = {
  pending: { label: 'Nouveau', variant: 'secondary' },
  scheduled: { label: 'RDV planifié', variant: 'warning' },
  to_recontact: { label: 'À rappeler', variant: 'warning' },
  accepted: { label: 'Accepté', variant: 'success' },
  converted: { label: 'Converti', variant: 'success' },
  lost: { label: 'Perdu', variant: 'muted' },
  rejected: { label: 'Rejeté', variant: 'muted' },
};

export default function PreinscriptionsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('preinscription:write'));
  const [status, setStatus] = useState('pending');
  const [createOpen, setCreateOpen] = useState(false);

  const { data: preinscriptions, isLoading } = preinscriptionsResource.useList({ status });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Leads d'admission. Appelez le parent puis suivez le lead : planifiez un RDV, à rappeler,
            acceptez (→ inscription) ou marquez perdu. Ouvrez une fiche pour agir.
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => setCreateOpen(true)}>
            <FilePlus className="h-4 w-4" /> Nouvelle préinscription
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        {STATUS_TABS.map((t) => (
          <Button
            key={t.value}
            variant={status === t.value ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatus(t.value)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !preinscriptions?.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Aucune préinscription avec ce statut.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidat</TableHead>
                  <TableHead>Niveau souhaité</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>RDV</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {preinscriptions.map((p) => {
                  const meta = STATUS_META[p.status] ?? { label: p.status, variant: 'secondary' };
                  return (
                    <TableRow key={p.id} className="cursor-pointer hover:bg-muted/40"
                      onClick={() => navigate(`/preinscriptions/${p.id}`)}>
                      <TableCell className="font-medium">{p.lastName} {p.firstName}</TableCell>
                      <TableCell>{p.level?.labelFr ?? '—'}</TableCell>
                      <TableCell>{p.contactName || p.contactPhone || '—'}</TableCell>
                      <TableCell>
                        {p.appointmentAt ? (
                          <span className="inline-flex items-center gap-1 text-amber-600">
                            <CalendarClock className="h-3.5 w-3.5" />{fmt(p.appointmentAt)}
                          </span>
                        ) : '—'}
                      </TableCell>
                      <TableCell><Badge variant={meta.variant}>{meta.label}</Badge></TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        <ChevronRight className="ml-auto h-4 w-4" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {createOpen && (
        <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}

function CreateDialog({ open, onClose }) {
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const create = preinscriptionsResource.useCreate();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    academicYearId: years?.find((y) => y.isCurrent)?.id ?? '',
    levelId: '',
    contactName: '',
    contactPhone: '',
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.firstName || !form.lastName || !form.academicYearId) {
      toast.error("Le nom et l'année sont requis");
      return;
    }
    create.mutate(
      {
        firstName: form.firstName,
        lastName: form.lastName,
        academicYearId: form.academicYearId,
        levelId: form.levelId || null,
        contactName: form.contactName || null,
        contactPhone: form.contactPhone || null,
      },
      {
        onSuccess: () => {
          toast.success('Préinscription créée');
          onClose();
        },
        onError: (e) => toast.error(e.message || "Échec de l'enregistrement"),
      }
    );
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader
        title="Nouvelle préinscription"
        description="Une demande légère. Le niveau souhaité est facultatif à ce stade."
      />
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Prénom</Label>
            <Input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Nom</Label>
            <Input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Année scolaire</Label>
          <Select value={form.academicYearId} onChange={(e) => set('academicYearId', e.target.value)}>
            <option value="">Sélectionner une année…</option>
            {selectableYears(years, form.academicYearId).map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
                {y.isCurrent ? ' (actuelle)' : ''}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Niveau souhaité (optionnel)</Label>
          <Select value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
            <option value="">Décider plus tard</option>
            {(levels || []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.labelFr} ({l.cycle})
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Nom du contact (optionnel)</Label>
            <Input value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Téléphone du contact (optionnel)</Label>
            <Input value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          Annuler
        </Button>
        <Button onClick={submit} disabled={create.isPending}>
          Créer
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
