/**
 * App-wide toast notifications. Usable from anywhere — components, hooks, or
 * plain modules — via the `toast` helper, no React context needed.
 *
 *   import { toast } from '@/stores/toast.store';
 *   toast.success('Saved');
 *   toast.error('Something went wrong');
 */
import { create } from 'zustand';

let nextId = 1;

export const useToastStore = create((set, get) => ({
  toasts: [],

  push: (toast) => {
    const id = nextId++;
    const duration = toast.duration ?? 3500;
    set((s) => ({ toasts: [...s.toasts, { id, ...toast }] }));
    if (duration > 0) {
      setTimeout(() => get().dismiss(id), duration);
    }
    return id;
  },

  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Convenience API. */
export const toast = {
  show: (message, opts = {}) => useToastStore.getState().push({ message, ...opts }),
  success: (message, opts = {}) =>
    useToastStore.getState().push({ message, variant: 'success', ...opts }),
  error: (message, opts = {}) =>
    useToastStore.getState().push({ message, variant: 'error', ...opts }),
  info: (message, opts = {}) =>
    useToastStore.getState().push({ message, variant: 'info', ...opts }),
};
