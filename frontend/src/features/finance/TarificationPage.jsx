import { useState } from 'react';
import { GraduationCap, ReceiptText, Tag, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import ServicesTab from './ServicesTab';
import GrilleTab from './GrilleTab';
import DiscountsTab from './DiscountsTab';
import ReasonsTab from './ReasonsTab';

/**
 * Tarification — financial configuration, 4 tabs (matches the design):
 * Services de l'école · Grille tarifaire · Remises · Motif des Remises.
 */
const TABS = [
  { key: 'services', label: "Services de l'école", icon: GraduationCap, Page: ServicesTab },
  { key: 'grille', label: 'Grille tarifaire', icon: ReceiptText, Page: GrilleTab },
  { key: 'remises', label: 'Remises', icon: Tag, Page: DiscountsTab },
  { key: 'motifs', label: 'Motif des Remises', icon: Info, Page: ReasonsTab },
];

export default function TarificationPage() {
  const [active, setActive] = useState('services');
  const ActivePage = TABS.find((t) => t.key === active)?.Page ?? ServicesTab;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Tarification</h1>

      {/* Tab cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActive(key)}
            className={cn(
              'flex flex-col items-center gap-2 rounded-lg border p-5 text-sm font-medium transition-colors',
              active === key
                ? 'border-primary bg-primary text-primary-foreground'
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

      <ActivePage />
    </div>
  );
}
