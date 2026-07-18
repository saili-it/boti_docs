import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

/**
 * Minimal modal dialog (no external dependency). Three fixed zones so tall
 * content never overflows the viewport: a pinned header, a scrollable body, and
 * a pinned footer. The header/footer are detected from the DialogHeader /
 * DialogFooter children; everything else is the (scrolling) body. Also handles
 * Escape / overlay-click to close, background scroll lock, and initial focus.
 */
export function Dialog({ open, onClose, children, className }) {
  const panelRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;

    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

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

  // Split children into the pinned header, the pinned footer, and the body.
  let header = null;
  let footer = null;
  const body = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) {
      if (child != null && child !== false) body.push(child);
      return;
    }
    if (child.type === DialogHeader) header = child;
    else if (child.type === DialogFooter) footer = child;
    else body.push(child);
  });

  // Portal to <body> so the modal is never positioned relative to a transformed
  // ancestor (the page container's persistent fade-up transform would otherwise
  // offset `position: fixed` and break centering).
  return createPortal(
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
          'flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden',
          'rounded-2xl border bg-background shadow-xl outline-none animate-zoom-in',
          className
        )}
      >
        {header}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5">{body}</div>
        {footer}
      </div>
    </div>,
    document.body
  );
}

export function DialogHeader({ title, description }) {
  return (
    <div className="shrink-0 border-b px-6 pb-3 pt-5">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

export function DialogFooter({ children }) {
  return (
    <div className="flex shrink-0 justify-end gap-2 border-t px-6 pb-5 pt-3">{children}</div>
  );
}
