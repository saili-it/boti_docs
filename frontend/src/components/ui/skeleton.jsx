import { cn } from '@/lib/utils';

/**
 * A loading placeholder with a soft left-to-right shimmer sweep (nicer than a
 * plain pulse). Give it a width/height via className.
 */
export function Skeleton({ className }) {
  return (
    <span
      className={cn(
        'relative block overflow-hidden rounded-md bg-muted',
        'after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer',
        'after:bg-gradient-to-r after:from-transparent after:via-white/60 after:to-transparent',
        'dark:after:via-white/10',
        className,
      )}
    />
  );
}
