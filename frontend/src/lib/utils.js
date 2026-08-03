import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * Copy text to the clipboard, including outside a secure context.
 *
 * `navigator.clipboard` only exists on HTTPS or localhost. Once deployed on a
 * plain http:// host it is UNDEFINED, so `navigator.clipboard.writeText(...)`
 * throws a TypeError — which is why "Lien test" appeared broken with no usable
 * message in production while working fine on localhost.
 *
 * Falls back to the legacy textarea + execCommand path, which is deprecated but
 * still works over plain HTTP in every current browser. Returns false only when
 * both paths fail, so the caller can show the link for a manual copy.
 */
export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Denied / document not focused — fall through to the legacy path.
    }
  }
  const ta = document.createElement('textarea');
  try {
    ta.value = text;
    ta.setAttribute('readonly', '');
    // Off-screen but still selectable; `fixed` avoids scrolling the page.
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    ta.remove();
  }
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
