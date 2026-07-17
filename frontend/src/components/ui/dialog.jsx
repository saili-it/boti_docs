import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Minimal modal dialog (no external dependency). Renders an overlay + centered
 * panel when `open`. Handles: Escape / overlay-click to close, background scroll
 * lock, initial focus into the panel, and internal scrolling for tall content
 * (the panel never exceeds the viewport — its body scrolls instead, while a
 * sticky DialogHeader / DialogFooter stay pinned).
 */
export function Dialog({ open, onClose, children, className }) {
  const panelRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;

    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);

    // Lock background scroll while the modal is open.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus into the panel (first focusable field, else the panel itself).
    const panel = panelRef.current;
    const focusable = panel?.querySelector(
      'input, select, textarea, button, [href], [tabindex]:not([tabindex="-1"])'
    );
    (focusable ?? panel)?.focus?.({ preventScroll: true });

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cn(
          'flex max-h-[90vh] w-full max-w-md flex-col overflow-y-auto overscroll-contain',
          'rounded-2xl border bg-background p-6 shadow-xl outline-none animate-zoom-in',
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
    <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-4 border-b bg-background px-6 pb-3 pt-6">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

export function DialogFooter({ children }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-6 flex justify-end gap-2 border-t bg-background px-6 pb-6 pt-3">
      {children}
    </div>
  );
}
