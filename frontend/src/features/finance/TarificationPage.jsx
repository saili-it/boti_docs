import { useState } from 'react';
import { GraduationCap, ReceiptText, Tag, Info, CalendarClock, Wallet } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import ServicesTab from './ServicesTab';
import GrilleTab from './GrilleTab';
import DiscountsTab from './DiscountsTab';
import ReasonsTab from './ReasonsTab';
import RecouvrementSettingsTab from './RecouvrementSettingsTab';

/**
 * Tarification — la configuration financière : ce qu'on facture, à quel prix,
 * avec quelles remises, et à partir de quand un mois non réglé est en retard.
 *
 * La tolérance de paiement a sa place ici et pas dans Paramétrage de
 * l'établissement : c'est une règle d'argent, gardée par finance:write comme le
 * reste de cet écran, alors que Paramétrage est un CRUD d'établissements réservé
 * à l'administration.
 *
 * Les cinq onglets étaient cinq grosses cartes carrées qui prenaient la moitié
 * de l'écran avant qu'un seul tarif ne soit visible. Une bande d'onglets soudée
 * sous l'en-tête dit la même chose en une ligne : le choix reste entier, le
 * travail commence tout de suite en dessous.
 */
const TABS = [
  { key: 'services', label: "Services de l'école", icon: GraduationCap, Page: ServicesTab },
  { key: 'grille', label: 'Grille tarifaire', icon: ReceiptText, Page: GrilleTab },
  { key: 'remises', label: 'Remises', icon: Tag, Page: DiscountsTab },
  { key: 'motifs', label: 'Motif des Remises', icon: Info, Page: ReasonsTab },
  { key: 'recouvrement', label: 'Recouvrement', icon: CalendarClock, Page: RecouvrementSettingsTab },
];

/**
 * Ce que règle l'onglet ouvert.
 *
 * Cinq écrans de configuration se ressemblent tous une fois ouverts — une
 * grille de montants ressemble à une grille de remises. La phrase dit lequel on
 * regarde, et sur quoi il agit en aval.
 */
const SOUS_TITRE = {
  services: "Ce que l'école facture en plus de la scolarité : cantine, transport, activités.",
  grille: 'Le prix de chaque niveau et de chaque service — la base de toute facture.',
  remises: 'Les réductions applicables à une facture, et jusqu\'où elles peuvent aller.',
  motifs: 'Pourquoi une remise est accordée — le motif est repris sur la facture.',
  recouvrement: 'À partir de combien de jours un mois non réglé bascule en retard.',
};

export default function TarificationPage() {
  const [active, setActive] = useState('services');
  const current = TABS.find((t) => t.key === active) ?? TABS[0];
  const ActivePage = current.Page;

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <Wallet className="h-4 w-4" /> Tarification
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
