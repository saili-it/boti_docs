import { useState } from 'react';
import { ReceiptText, PhoneCall, BarChart3, FileMinus, Landmark, LineChart } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import ReceiptsTab from './ReceiptsTab';
import RecouvrementTab from './RecouvrementTab';
import RapportsTab from './RapportsTab';
import AvoirsTab from './AvoirsTab';
import ValidationTab from './ValidationTab';
import { usePendingReglementsCount } from './finance.api';

/**
 * Suivi financier — ce qu'on va CHERCHER, par opposition à ce qu'on saisit.
 *
 * Encaisser a ses propres entrées (Nouveau paiement, Encaissements, Dépenses).
 * Cette page regroupe ce que la finance vient consulter : un reçu à réimprimer,
 * un impayé à relancer, un rapport, un avoir, un chèque à constater. Des onglets
 * plutôt que cinq lignes de menu de plus — le groupe Finance en compterait neuf,
 * sur un menu qu'on venait d'alléger.
 *
 * ------------------------------------------------------------------------
 * CE QU'IL N'EST PAS : LE « JOURNAL DES PAIEMENTS ».
 * ------------------------------------------------------------------------
 * Le journal est le registre comptable : tout ce qui est entré, dans l'ordre,
 * avec ce que c'est devenu. Ici, rien n'est un registre — chaque onglet est une
 * TÂCHE. Les deux se recoupent sur l'onglet « À valider », qui montre les mêmes
 * chèques que le journal, mais seuls et triés par ancienneté : c'est le seul
 * endroit où l'on voit qu'un papier traîne depuis trois semaines.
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
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            {/* LE TITRE NE CHANGE PLUS AVEC L'ONGLET.
                Il affichait « Reçus », puis « Rapports », puis « Avoirs » : on
                croyait changer d'écran à chaque clic, et plus rien ne disait
                qu'on était toujours dans Suivi financier — alors que le menu, lui,
                gardait cette ligne allumée. Le nom de l'écran est fixe, l'onglet
                se lit dans la barre juste dessous, et la phrase suit l'onglet. */}
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <LineChart className="h-4 w-4" /> Gestion financière
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Suivi financier
              </h1>
              <p className="mt-1 max-w-3xl text-sm opacity-90">
                <strong>{current.label}</strong> — {SUBTITLE[current.key]}
              </p>
            </div>

            {/* Un règlement qui attend la banque n'est encore rien : il doit se
                voir depuis N'IMPORTE QUEL onglet, pas seulement depuis le sien —
                sinon il n'est vu que par qui le cherchait déjà. */}
            {pending > 0 && active !== 'validation' && (
              <button
                type="button"
                onClick={() => setActive('validation')}
                className="flex shrink-0 items-center gap-2.5 rounded-2xl bg-amber-500 px-4 py-2.5 text-left text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-600 hover:shadow-md"
              >
                <Landmark className="h-5 w-5 shrink-0" />
                <span>
                  <span className="block text-lg font-bold leading-none tabular-nums">{pending}</span>
                  <span className="block text-xs font-semibold opacity-90">
                    règlement{pending > 1 ? 's' : ''} à constater
                  </span>
                </span>
              </button>
            )}
          </div>
        </div>

        {TABS.length > 1 && (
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
                {key === 'validation' && pending > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 text-xs font-bold text-white tabular-nums">
                    {pending}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </Card>

      <ActivePage />
    </div>
  );
}
