import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/** Format a date value as YYYY-MM-DD (empty string for null/undefined). */
export function formatDate(d) {
  return d ? new Date(d).toISOString().slice(0, 10) : '';
}

/**
 * True when an académic year accepts writes — i.e. it is not archived, or an
 * admin has re-opened it. Use to filter year selectors in CREATION forms so a
 * locked (archived) year can't be chosen (the server would reject it anyway).
 */
export function isYearWritable(y) {
  return y?.status !== 'archived' || Boolean(y?.reopenedAt);
}

/**
 * Years selectable in a creation form: the writable ones, plus `keepId` (the
 * value already on the record being edited) so an edit form still shows it.
 */
export function selectableYears(years, keepId) {
  return (years || []).filter((y) => isYearWritable(y) || y.id === keepId);
}
