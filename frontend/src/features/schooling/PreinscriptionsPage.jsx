import { useState } from 'react';
import { FilePlus, Check, X } from 'lucide-react';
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
import { useAcceptPreinscription, useRejectPreinscription } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const STATUS_TABS = [
  { value: 'pending', label: 'En attente' },
  { value: 'accepted', label: 'Acceptées' },
  { value: 'converted', label: 'Converties' },
  { value: 'rejected', label: 'Rejetées' },
];

const statusBadge = (s) =>
  s === 'converted' ? 'success' : s === 'rejected' ? 'muted' : s === 'accepted' ? 'secondary' : 'secondary';

export default function PreinscriptionsPage() {
  const canWrite = useAuthStore((s) => s.can('preinscription:write'));
  const [status, setStatus] = useState('pending');
  const [createOpen, setCreateOpen] = useState(false);
  const [acceptFor, setAcceptFor] = useState(null);

  const { data: preinscriptions, isLoading } = preinscriptionsResource.useList({ status });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Préinscriptions</h1>
          <p className="text-sm text-muted-foreground">
            Demandes d'admission facultatives. En accepter une crée une inscription (qui passe
            ensuite par la validation).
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
                  <TableHead>Année</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Statut</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {preinscriptions.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      {p.lastName} {p.firstName}
                    </TableCell>
                    <TableCell>{p.level?.labelFr ?? '—'}</TableCell>
                    <TableCell>{p.academicYear?.label ?? '—'}</TableCell>
                    <TableCell>{p.contactName || p.contactPhone || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadge(p.status)}>{p.status}</Badge>
                    </TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        {p.status === 'pending' ? (
                          <PendingActions pre={p} onAccept={() => setAcceptFor(p)} />
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {createOpen && (
        <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      )}
      {acceptFor && (
        <AcceptDialog pre={acceptFor} open onClose={() => setAcceptFor(null)} />
      )}
    </div>
  );
}

function PendingActions({ pre, onAccept }) {
  const reject = useRejectPreinscription();
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        title="Rejeter"
        disabled={reject.isPending}
        onClick={() =>
          reject.mutate(pre.id, {
            onSuccess: () => toast.success('Préinscription rejetée'),
            onError: (e) => toast.error(e.message || 'Échec du rejet'),
          })
        }
      >
        <X className="h-4 w-4 text-red-600" />
      </Button>
      <Button size="sm" onClick={onAccept}>
        <Check className="h-4 w-4" /> Accepter
      </Button>
    </div>
  );
}

/** Accept requires choosing the target niveau (it spawns an inscription). */
function AcceptDialog({ pre, open, onClose }) {
  const { data: levels } = levelsResource.useList();
  const accept = useAcceptPreinscription();
  const [levelId, setLevelId] = useState(pre.level?.id ?? pre.levelId ?? '');

  const submit = () => {
    if (!levelId) {
      toast.error('Choisissez un niveau');
      return;
    }
    accept.mutate(
      { id: pre.id, levelId },
      {
        onSuccess: () => {
          toast.success('Acceptée — inscription créée (en attente de validation)');
          onClose();
        },
        onError: (e) => toast.error(e.message || "Échec de l'acceptation"),
      }
    );
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader
        title={`Accepter ${pre.firstName} ${pre.lastName}`}
        description="Crée une inscription pour le niveau choisi. Elle restera en attente de validation."
      />
      <div className="space-y-1">
        <Label>Niveau cible</Label>
        <Select value={levelId} onChange={(e) => setLevelId(e.target.value)}>
          <option value="">Sélectionner un niveau…</option>
          {(levels || []).map((l) => (
            <option key={l.id} value={l.id}>
              {l.labelFr} ({l.cycle})
            </option>
          ))}
        </Select>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={accept.isPending}>
          Annuler
        </Button>
        <Button onClick={submit} disabled={accept.isPending}>
          <Check className="h-4 w-4" /> Accepter &amp; créer l'inscription
        </Button>
      </DialogFooter>
    </Dialog>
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
            {(years || []).map((y) => (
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
