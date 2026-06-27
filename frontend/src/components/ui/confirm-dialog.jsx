import { AlertTriangle } from 'lucide-react';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/**
 * In-app confirmation dialog (replaces window.confirm). Controlled via `open`.
 *   <ConfirmDialog open={...} title="Delete site?" onConfirm={...} onCancel={...} loading={...} />
 */
export default function ConfirmDialog({
  open,
  title = 'Êtes-vous sûr ?',
  message,
  confirmLabel = 'Supprimer',
  cancelLabel = 'Annuler',
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Dialog open={open} onClose={loading ? () => {} : onCancel} className="max-w-sm">
      <div className="flex items-start gap-3">
        <div
          className={
            destructive
              ? 'rounded-full bg-red-50 p-2 text-destructive'
              : 'rounded-full bg-brand-light/10 p-2 text-brand-dark'
          }
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          {message && <p className="mt-1 text-sm text-muted-foreground">{message}</p>}
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          variant={destructive ? 'destructive' : 'default'}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'En cours…' : confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
