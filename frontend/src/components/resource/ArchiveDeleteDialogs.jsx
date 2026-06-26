import { useState } from 'react';
import { Archive, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { toast } from '@/stores/toast.store';

/**
 * Reusable "archive with motif" dialog. `onArchive(reason)` should return a
 * promise (e.g. a mutation's mutateAsync). Used by Students/Employees/Classes.
 */
export function ArchiveDialog({ title, onArchive, busy, onClose }) {
  const [reason, setReason] = useState('');
  const submit = async () => {
    if (!reason.trim()) return toast.error('Motif requis');
    try {
      await onArchive(reason.trim());
      toast.success('Archivé');
      onClose();
    } catch (e) {
      toast.error(e?.message || 'Échec');
    }
  };
  return (
    <Dialog open onClose={onClose}>
      <DialogHeader title={title} description="Élément masqué des listes actives. Réversible — indiquez le motif." />
      <div className="space-y-1">
        <Label>Motif d’archivage *</Label>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Départ, transfert, exclusion…" autoFocus />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>Annuler</Button>
        <Button onClick={submit} disabled={busy}><Archive className="h-4 w-4" /> Archiver</Button>
      </DialogFooter>
    </Dialog>
  );
}

/**
 * Reusable "delete permanently with motif + typed confirmation" dialog.
 * `onDelete(reason)` should return a promise.
 */
export function DeleteDialog({ title, description, onDelete, busy, onClose }) {
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState('');
  const submit = async () => {
    try {
      await onDelete(reason.trim() || null);
      toast.success('Supprimé définitivement');
      onClose();
    } catch (e) {
      toast.error(e?.message || 'Échec');
    }
  };
  return (
    <Dialog open onClose={onClose}>
      <DialogHeader
        title={title}
        description={description || 'Suppression DÉFINITIVE et irréversible.'}
      />
      <div className="space-y-3">
        <div className="space-y-1">
          <Label>Motif (audit)</Label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Raison de la suppression…" />
        </div>
        <div className="space-y-1">
          <Label>Tapez SUPPRIMER pour confirmer</Label>
          <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="SUPPRIMER" />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>Annuler</Button>
        <Button variant="destructive" disabled={busy || confirm !== 'SUPPRIMER'} onClick={submit}>
          <Trash2 className="h-4 w-4" /> Supprimer définitivement
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
