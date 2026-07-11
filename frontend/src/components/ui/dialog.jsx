import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Minimal modal dialog (no external dependency). Renders an overlay + centered
 * panel when `open`. Closing on overlay click / Escape is handled here.
 */
export function Dialog({ open, onClose, children, className }) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'w-full max-w-md rounded-2xl border bg-background p-6 shadow-xl animate-zoom-in',
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function DialogHeader({ title, description }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

export function DialogFooter({ children }) {
  return <div className="mt-6 flex justify-end gap-2">{children}</div>;
}
