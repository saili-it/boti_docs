import { useState } from 'react';
import { ReceiptText, PhoneCall, BarChart3, FileMinus, Landmark } from 'lucide-react';
import { cn } from '@/lib/utils';
import ReceiptsTab from './ReceiptsTab';
import RecouvrementTab from './RecouvrementTab';
import RapportsTab from './RapportsTab';
import AvoirsTab from './AvoirsTab';
import ValidationTab from './ValidationTab';
import { usePendingReglementsCount } from './finance.api';

/**
 * Suivi financier — ce qu'on consulte, par opposition à ce qu'on saisit.
 *
 * Encaisser a its own entries (Nouveau paiement, Encaissements, Dépenses). This
 * page groups what the finance team LOOKS UP: les reçus today, and — as the
 * module is completed — le recouvrement, les rapports et les demandes de
 * remises. They live as tabs rather than four more sidebar entries: the finance
 * group would otherwise reach nine, on a menu we have just finished thinning.
 *
 * The tab strip only appears once there is more than one tab, so this reads as
 * a page rather than a shell wrapped around a single thing.
 */
const TABS = [
  { key: 'validation', label: 'À valider', icon: Landmark, Page: ValidationTab },
  { key: 'recus', label: 'Reçus', icon: ReceiptText, Page: ReceiptsTab },
  { key: 'recouvrement', label: 'Recouvrement', icon: PhoneCall, Page: RecouvrementTab },
  { key: 'rapports', label: 'Rapports', icon: BarChart3, Page: RapportsTab },
  { key: 'avoirs', label: 'Avoirs', icon: FileMinus, Page: AvoirsTab },
  // À venir : Demandes de remises.
];

/** Ce que dit le sous-titre, selon l'onglet ouvert. */
const SUBTITLE = {
  validation: "Les chèques et virements reçus, en attente d'être constatés en banque.",
  recus: 'Retrouvez un reçu par son numéro, par élève ou par parent, et réimprimez-le.',
  recouvrement: 'Qui doit encore, depuis quand, et ce qui a déjà été tenté pour l\'obtenir.',
  rapports: 'Ce qui est entré, ce qui est sorti, et ce qui reste à recouvrer.',
  avoirs: 'Effacer une créance sans encaissement : annulation, exonération, erreur.',
};

export default function SuiviFinancierPage() {
  // Les reçus ouvrent l'écran, comme avant. « À valider » passe devant dès
  // qu'un chèque attend : un papier oublié dans un tiroir ne se voit dans
  // aucune liste de recettes, c'est tout l'objet de la pastille.
  const { data: waiting } = usePendingReglementsCount();
  const pending = waiting?.count ?? 0;

  const [active, setActive] = useState('recus');
  const current = TABS.find((t) => t.key === active) ?? TABS[0];
  const ActivePage = current.Page;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          {TABS.length > 1 ? 'Suivi financier' : current.label}
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{SUBTITLE[current.key]}</p>
      </div>

      {TABS.length > 1 && (
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActive(key)}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
                active === key
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
              {key === 'validation' && pending > 0 && (
                <span className="rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-700">
                  {pending}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <ActivePage />
    </div>
  );
}
