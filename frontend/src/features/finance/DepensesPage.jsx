import { useState } from 'react';
import { Wallet, Tags } from 'lucide-react';
import { cn } from '@/lib/utils';
import ExpensesTab from './ExpensesTab';
import ExpenseRubriquesTab from './ExpenseRubriquesTab';

/**
 * Dépenses — the school's outgoing spend (Gestion financière). Two tabs:
 * « Dépenses » (recorded transactions) and « Rubriques » (the free-text labels
 * under each of the 4 fixed catégories).
 */
const TABS = [
  { key: 'depenses', label: 'Dépenses', icon: Wallet, Page: ExpensesTab },
  { key: 'rubriques', label: 'Rubriques', icon: Tags, Page: ExpenseRubriquesTab },
];

export default function DepensesPage() {
  const [active, setActive] = useState('depenses');
  const ActivePage = TABS.find((t) => t.key === active)?.Page ?? ExpensesTab;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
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
