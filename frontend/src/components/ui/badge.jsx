import { cn } from '@/lib/utils';

const variants = {
  default: 'bg-primary text-primary-foreground',
  secondary: 'bg-primary/10 text-primary ring-1 ring-inset ring-primary/15',
  outline: 'text-foreground ring-1 ring-inset ring-border',
  success: 'bg-green-50 text-green-700 ring-1 ring-inset ring-green-600/20',
  warning: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-500/25',
  info: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20',
  muted: 'bg-muted text-muted-foreground ring-1 ring-inset ring-border/60',
};

export function Badge({ className, variant = 'default', ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
