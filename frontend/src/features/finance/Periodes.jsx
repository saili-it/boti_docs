import { cn } from '@/lib/utils';

/**
 * Ce qu'un règlement couvre, en une ligne.
 *
 * ------------------------------------------------------------------------
 * DIX MOIS ÉCRITS EN TOUTES LETTRES NE SE LISENT PAS — ILS SE SAUTENT.
 * ------------------------------------------------------------------------
 * Le serveur renvoie « octobre 2026 · novembre 2026 · … · juin 2027 ». Posé tel
 * quel dans une cellule, ce texte fait douze lignes de haut, pousse la ligne du
 * tableau à 200 px, et repousse hors de l'écran les colonnes qui portent la
 * décision — le montant, l'état, le bouton. Personne ne lit les dix mois : on
 * veut savoir COMBIEN de mois, et DE QUAND À QUAND.
 *
 * La liste complète n'est pas perdue pour autant : elle reste dans l'infobulle,
 * à un survol, pour la seule question qui demande le détail (« est-ce que mars
 * est dedans ? »).
 *
 * Une ou deux périodes s'écrivent en clair : les résumer ne ferait rien gagner
 * et coûterait la lecture directe.
 */

/** « octobre 2026 » → « oct. 2026 ». Les noms longs sont ce qui fait déborder. */
const ABREGE = {
  janvier: 'janv.', février: 'févr.', mars: 'mars', avril: 'avr.',
  mai: 'mai', juin: 'juin', juillet: 'juil.', août: 'août',
  septembre: 'sept.', octobre: 'oct.', novembre: 'nov.', décembre: 'déc.',
};
const abrege = (mois) =>
  mois.replace(/^(\p{L}+)/u, (m) => ABREGE[m.toLowerCase()] ?? m);

export default function Periodes({ detail, className }) {
  const texte = String(detail ?? '').trim();
  if (!texte) return <span className="text-muted-foreground">—</span>;

  const parts = texte.split('·').map((p) => p.trim()).filter(Boolean);

  // « Frais d'inscription », « Facture FAC-2026-0017 » : un libellé, pas une
  // suite de mois. Il passe tel quel.
  if (parts.length <= 2) {
    return <span className={cn('text-sm', className)}>{parts.join(' · ')}</span>;
  }

  return (
    <span className={cn('inline-flex items-baseline gap-1.5 whitespace-nowrap text-sm', className)} title={parts.join(' · ')}>
      <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-bold tabular-nums">
        {parts.length} mois
      </span>
      <span className="text-muted-foreground">
        {abrege(parts[0])} → {abrege(parts[parts.length - 1])}
      </span>
    </span>
  );
}
