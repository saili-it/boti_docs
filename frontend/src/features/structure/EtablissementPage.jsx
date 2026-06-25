import { useState } from 'react';
import { GraduationCap, Building, Landmark } from 'lucide-react';
import { cn } from '@/lib/utils';
import SchoolsPage from './SchoolsPage';
import SitesPage from './SitesPage';
import BankAccountsPage from './BankAccountsPage';
import { useAuthStore } from '@/stores/auth.store';

/**
 * "Paramétrage de l'établissement" — a single tabbed settings screen uniting
 * Établissements du groupe, Sites du groupe, and Comptes bancaires.
 */
const TABS = [
  { key: 'schools', label: 'Établissements du groupe', icon: GraduationCap, perm: 'school:read', Page: SchoolsPage },
  { key: 'sites', label: 'Sites du groupe', icon: Building, perm: 'site:read', Page: SitesPage },
  { key: 'bank', label: 'Comptes bancaires', icon: Landmark, perm: 'bankAccount:read', Page: BankAccountsPage },
];

export default function EtablissementPage() {
  const can = useAuthStore((s) => s.can);
  const tabs = TABS.filter((t) => !t.perm || can(t.perm));
  const [active, setActive] = useState(tabs[0]?.key ?? 'schools');

  const ActivePage = (tabs.find((t) => t.key === active) ?? tabs[0])?.Page;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Paramétrage de l'établissement</h1>

      {/* Tab cards, like the design */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActive(key)}
            className={cn(
              'flex flex-col items-center gap-2 rounded-lg border p-6 text-sm font-medium transition-colors',
              active === key
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            )}
          >
            <span
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full border',
                active === key ? 'border-primary-foreground/40' : 'border-gray-300'
              )}
            >
              <Icon className="h-5 w-5" />
            </span>
            {label}
          </button>
        ))}
      </div>

      {/* Active tab content (each is a self-contained ResourcePage) */}
      {ActivePage && <ActivePage />}
    </div>
  );
}
