import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/** Format a date value as YYYY-MM-DD (empty string for null/undefined). */
export function formatDate(d) {
  return d ? new Date(d).toISOString().slice(0, 10) : '';
}
