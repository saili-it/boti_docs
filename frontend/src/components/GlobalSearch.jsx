import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Search, Baby, GraduationCap, CornerDownLeft } from 'lucide-react';
import { studentsResource, classesResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';

/**
 * Global search over students + classes for the active établissement.
 * Lists are fetched lazily (only once the user focuses the box) and cached by
 * react-query, then filtered client-side. Click or Enter navigates to the
 * matching detail page.
 */
export default function GlobalSearch() {
  const navigate = useNavigate();
  const can = useAuthStore((s) => s.can);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef(null);

  const canStudents = can('student:read');
  const canClasses = can('class:read');

  // Fetch only after first focus, and only what the user may read.
  const { data: students } = studentsResource.useList(
    open && canStudents ? { status: 'active' } : undefined,
  );
  const { data: classes } = classesResource.useList(open && canClasses ? {} : undefined);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits = [];
    for (const s of students ?? []) {
      const name = `${s.lastName ?? ''} ${s.firstName ?? ''}`.trim();
      if (name.toLowerCase().includes(q) || String(s.masarCode ?? '').toLowerCase().includes(q)) {
        hits.push({ id: s.id, type: 'student', label: name || '—', sub: s.masarCode ?? 'Élève', to: `/students/${s.id}` });
      }
    }
    for (const c of classes ?? []) {
      const name = c.displayName ?? c.section ?? '';
      if (name.toLowerCase().includes(q)) {
        hits.push({ id: c.id, type: 'class', label: name, sub: c.level?.labelFr ?? 'Classe', to: `/classes/${c.id}` });
      }
    }
    return hits.slice(0, 8);
  }, [query, students, classes]);

  useEffect(() => setActive(0), [query]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const go = (r) => {
    if (!r) return;
    navigate(r.to);
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      go(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showPanel = open && query.trim().length > 0;

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Rechercher un élève, une classe…"
        className="h-10 w-full rounded-full border border-border bg-muted/50 pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-2 focus:ring-ring/30"
      />

      {showPanel && (
        <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border bg-card py-1 shadow-lg">
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              Aucun résultat pour « {query} ».
            </p>
          ) : (
            results.map((r, i) => {
              const Icon = r.type === 'student' ? Baby : GraduationCap;
              return (
                <button
                  key={`${r.type}-${r.id}`}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm ${
                    i === active ? 'bg-muted' : ''
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{r.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{r.sub}</span>
                  </span>
                  {i === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
