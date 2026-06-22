import { CheckCircle2, XCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/toast.store';

const VARIANTS = {
  success: { icon: CheckCircle2, classes: 'border-green-200 bg-green-50 text-green-800' },
  error: { icon: XCircle, classes: 'border-red-200 bg-red-50 text-red-800' },
  info: { icon: Info, classes: 'border-brand-light/40 bg-brand-light/10 text-brand-dark' },
  default: { icon: Info, classes: 'border-gray-200 bg-white text-gray-800' },
};

/** Renders the live toast stack. Mount once near the app root. */
export default function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2">
      {toasts.map((t) => {
        const v = VARIANTS[t.variant] || VARIANTS.default;
        const Icon = v.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              'flex items-start gap-2 rounded-md border px-3 py-2.5 shadow-lg animate-in slide-in-from-bottom-2',
              v.classes
            )}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1 text-sm">
              {t.title && <div className="font-medium">{t.title}</div>}
              <div>{t.message}</div>
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="shrink-0 opacity-60 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
