import { useState } from 'react';
import { GraduationCap, Building } from 'lucide-react';
import { cn } from '@/lib/utils';
import SchoolsPage from './SchoolsPage';
import SitesPage from './SitesPage';
import { useAuthStore } from '@/stores/auth.store';

/**
 * "Paramétrage de l'établissement" — a single tabbed settings screen uniting
 * Établissements du groupe and Sites du groupe. (Comptes bancaires live under
 * Gestion financière, with the finance module.)
 */
const TABS = [
  { key: 'schools', label: 'Établissements du groupe', icon: GraduationCap, perm: 'school:read', Page: SchoolsPage },
  { key: 'sites', label: 'Sites du groupe', icon: Building, perm: 'site:read', Page: SitesPage },
];

export default function EtablissementPage() {
  const can = useAuthStore((s) => s.can);
  const tabs = TABS.filter((t) => !t.perm || can(t.perm));
  const [active, setActive] = useState(tabs[0]?.key ?? 'schools');

  const ActivePage = (tabs.find((t) => t.key === active) ?? tabs[0])?.Page;

  return (
    <div className="space-y-5">
      {/*
        Les onglets ne s'affichent qu'à partir de DEUX.
        Un onglet seul est un bouton qui ne mène nulle part : il occupe le haut
        de l'écran, invite au clic, et ne change rien. Un compte qui n'a que
        `site:read` va donc directement sur ses sites.

        La grille suit le NOMBRE d'onglets visibles au lieu d'être figée à trois :
        avec deux onglets, la troisième colonne laissait un trou que l'on prenait
        pour un onglet manquant ou un droit perdu.
      */}
      {tabs.length > 1 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {tabs.map(({ key, label, icon: Icon }) => {
            const choisi = active === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={choisi}
                onClick={() => setActive(key)}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border p-5 text-left text-sm font-semibold shadow-sm transition',
                  choisi
                    // L'onglet actif en APLAT PLEIN : une teinte pâle se
                    // confondait avec le survol de l'onglet voisin.
                    ? 'border-primary bg-primary text-primary-foreground shadow-md'
                    : 'border-border bg-card text-foreground hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md'
                )}
              >
                <span
                  className={cn(
                    'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                    choisi ? 'bg-white/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active tab content (each is a self-contained ResourcePage) */}
      {ActivePage && <ActivePage />}
    </div>
  );
}
