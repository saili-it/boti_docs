import * as React from 'react';
import { cn } from '@/lib/utils';

/** Native <select> styled to match the design tokens. */
const Select = React.forwardRef(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'select-native flex h-10 w-full cursor-pointer rounded-lg border border-input bg-muted/40 px-3.5 py-1 text-sm transition-colors focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export { Select };
