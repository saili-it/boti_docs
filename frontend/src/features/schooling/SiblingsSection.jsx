import { Link } from 'react-router';
import { User } from 'lucide-react';
import { useSiblings } from './guardians.api';

/**
 * Fratrie — the student's brothers/sisters (other students sharing a guardian).
 * Read-only; each name links to the sibling's fiche. Self-fetching, so it
 * refreshes when guardians change (shared query-key invalidation).
 */
export default function SiblingsSection({ studentId }) {
  const { data: siblings, isLoading } = useSiblings(studentId);
  if (isLoading) return <p className="py-2 text-sm text-muted-foreground">Chargement…</p>;

  const list = siblings ?? [];
  if (!list.length) {
    return <p className="text-sm text-muted-foreground">Aucun frère ou sœur enregistré.</p>;
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {list.map((s) => (
        <li key={s.id}>
          <Link
            to={`/students/${s.id}`}
            className="flex items-center gap-2 rounded-lg border p-2 text-sm transition-colors hover:bg-muted"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
              <User className="h-4 w-4" />
            </span>
            <span className="font-medium hover:underline">
              {[s.lastName, s.firstName].filter(Boolean).join(' ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
