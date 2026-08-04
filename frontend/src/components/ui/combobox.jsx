import * as React from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * A searchable select: one control instead of a search box beside a dropdown.
 *
 * A native <select> cannot be typed into, so picking one élève out of several
 * hundred meant a separate search field that filtered a list you then had to
 * open — two controls, and no way to tell from the closed select what the search
 * had done to it. Here the search lives INSIDE the panel, the way the rest of
 * the product's pickers behave, and the trigger always shows what is actually
 * selected.
 *
 * `items` are `{ value, label, sub, meta, keywords }`. Filtering is on
 * `keywords` (falling back to label + sub), so a caller can make an élève
 * findable by matricule without printing it in the label.
 *
 * The panel is absolutely positioned: do not use this inside a container that
 * clips overflow (a scrolling modal body) without checking it first.
 */
export function Combobox({
  value,
  onChange,
  items = [],
  placeholder = 'Sélectionner…',
  searchPlaceholder = 'Rechercher…',
  emptyText = 'Aucun résultat.',
  clearable = false,
  disabled = false,
  loading = false,
  className,
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);
  const boxRef = React.useRef(null);
  const inputRef = React.useRef(null);
  const listRef = React.useRef(null);

  const selected = items.find((i) => i.value === value) ?? null;

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    // Every whitespace-separated term must match, so "saili ya" narrows rather
    // than widening — how anyone expects a name search to behave.
    const terms = q.split(/\s+/);
    return items.filter((i) => {
      const hay = (i.keywords ?? `${i.label} ${i.sub ?? ''}`).toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [items, query]);

  // Close on a click anywhere else.
  React.useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Opening puts the caret in the search box: the point of this control is that
  // you can start typing straight away.
  React.useEffect(() => {
    if (open) inputRef.current?.focus();
    else setQuery('');
  }, [open]);

  React.useEffect(() => setActive(0), [query, open]);

  // Keep the highlighted row visible while arrowing through a long list.
  React.useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const commit = (item) => {
    onChange?.(item ? item.value : '');
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive((i) => {
        const n = filtered.length;
        if (!n) return 0;
        return e.key === 'ArrowDown' ? (i + 1) % n : (i - 1 + n) % n;
      });
    } else if (e.key === 'Enter') {
      if (open && filtered[active]) {
        e.preventDefault();
        commit(filtered[active]);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    }
  };

  return (
    <div ref={boxRef} className={cn('relative', className)}>
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        className={cn(
          'flex h-10 w-full items-center gap-2 rounded-lg border border-input bg-muted/40 px-3.5 text-left text-sm transition-colors',
          'focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
          'disabled:cursor-not-allowed disabled:opacity-50',
          open && 'border-primary/40 bg-card ring-2 ring-ring/30'
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          {selected ? (
            <>
              <span className="font-medium">{selected.label}</span>
              {selected.sub && (
                <span className="ml-1.5 text-xs text-muted-foreground">{selected.sub}</span>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">{loading ? 'Chargement…' : placeholder}</span>
          )}
        </span>

        {clearable && selected && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            title="Effacer"
            onClick={(e) => { e.stopPropagation(); commit(null); }}
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        )}
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border bg-card shadow-lg">
          <div className="relative border-b p-2">
            <Search className="absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={searchPlaceholder}
              className="h-9 w-full rounded-lg border border-input bg-muted/40 pl-8 pr-2 text-sm outline-none focus-visible:border-primary/40 focus-visible:bg-card"
            />
          </div>

          <div ref={listRef} role="listbox" className="max-h-72 overflow-y-auto overscroll-contain py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">{emptyText}</p>
            ) : (
              filtered.map((item, i) => {
                const on = item.value === value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="option"
                    aria-selected={on}
                    data-active={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => commit(item)}
                    className={cn(
                      // One line per entry: these lists are scanned, not read,
                      // and a two-line row halves how many fit on screen.
                      'flex w-full items-center gap-2.5 px-3 py-1.5 text-left transition-colors',
                      i === active && 'bg-primary/[0.07]',
                      on && 'bg-primary/10'
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{item.label}</span>
                      {item.sub && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {item.sub}
                        </span>
                      )}
                    </span>
                    {item.meta && (
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {item.meta}
                      </span>
                    )}
                    {on && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                  </button>
                );
              })
            )}
          </div>

          {filtered.length > 0 && (
            <div className="border-t px-3 py-1.5 text-[0.7rem] text-muted-foreground">
              {filtered.length} résultat{filtered.length > 1 ? 's' : ''}
              {query && items.length !== filtered.length && ` sur ${items.length}`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
