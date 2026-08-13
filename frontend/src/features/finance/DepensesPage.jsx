import { useState } from 'react';
import { Wallet, Tags, Banknote, Inbox } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import ExpensesTab from './ExpensesTab';
import ExpenseRubriquesTab from './ExpenseRubriquesTab';
import ExpenseRequestsTab from './ExpenseRequestsTab';

/**
 * Dépenses — l'argent qui SORT de l'école. Deux onglets : « Dépenses », les
 * mouvements enregistrés, et « Rubriques », les libellés libres rangés sous les
 * quatre catégories fixes.
 *
 * Les deux grosses cartes carrées qui servaient d'onglets repoussaient la
 * première dépense sous la ligne de flottaison, pour un choix qui se prend une
 * fois par visite. La bande d'onglets sous l'en-tête tient sur une ligne.
 */
const TABS = [
  { key: 'depenses', label: 'Dépenses', icon: Wallet, Page: ExpensesTab },
  // Les DEMANDES entre les dépenses et le paramétrage : c'est un geste
  // quotidien, pas un réglage. Une demande en attente n'est pas encore une
  // dépense, et elle a donc son propre onglet plutôt qu'un filtre du premier.
  { key: 'demandes', label: 'Demandes', icon: Inbox, Page: ExpenseRequestsTab },
  { key: 'rubriques', label: 'Rubriques', icon: Tags, Page: ExpenseRubriquesTab },
];

/** Ce que fait l'onglet ouvert — les deux se ressemblent une fois affichés. */
const SOUS_TITRE = {
  depenses: "Ce que l'école a dépensé : la date, la rubrique, le montant et la pièce.",
  demandes: 'Les dépenses proposées, en attente d’autorisation. Elles n’entrent dans aucun total avant.',
  rubriques: 'Les libellés proposés à la saisie, rangés sous les quatre catégories de dépense.',
};

export default function DepensesPage() {
  const [active, setActive] = useState('depenses');
  const current = TABS.find((t) => t.key === active) ?? TABS[0];
  const ActivePage = current.Page;

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <Banknote className="h-4 w-4" /> Dépenses
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">{current.label}</h1>
          <p className="mt-1 max-w-3xl text-sm opacity-90">{SOUS_TITRE[current.key]}</p>
        </div>

        <div className="flex flex-wrap gap-1 border-b bg-muted/30 px-3 py-2">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActive(key)}
              className={cn(
                'flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition',
                active === key
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>
      </Card>

      <ActivePage />
    </div>
  );
}
