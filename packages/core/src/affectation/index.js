/**
 * Qui proposer pour enseigner quoi.
 *
 * Ce module est PUR — il n'importe rien, pas même de Node — parce que la règle
 * doit être ÉPROUVABLE. Elle vivait dans l'écran d'affectation, où aucun test
 * d'API ne pouvait l'atteindre : on la vérifiait en la réécrivant dans un
 * script, c'est-à-dire en testant une copie plutôt que le code livré.
 *
 * Il s'importe côté navigateur par le sous-chemin `@boti/core/affectation` :
 * l'entrée `.` de @boti/core embarque Prisma. Même montage que
 * `@boti/core/seances` et `@boti/core/hr`.
 *
 * LA RÈGLE : pour les mathématiques, on ne propose que les professeurs de
 * mathématiques. Trois précisions font tout le sel de ce « que ».
 */

/**
 * Un candidat déclare-t-il cette matière ?
 *
 * Une liste VIDE ne veut pas dire « aucune » mais « on ne sait pas ». Ne rien
 * savoir des matières de quelqu'un ne doit pas le rendre inaffectable : une
 * école remplit ses classes avant ses fiches. C'est délibérément l'inverse du
 * refus par défaut des disponibilités, où vide veut dire « pas encore négocié »
 * pour un vacataire dont on sait qu'il a des contraintes.
 */
export function declareMatiere(candidat, uniteId) {
  const siennes = candidat?.unites ?? [];
  if (!siennes.length) return true;
  return siennes.some((u) => u?.id === uniteId);
}

/** Sait-on qu'il enseigne AUTRE chose ? La seule raison de le masquer. */
export function horsSpecialite(candidat, uniteId) {
  const siennes = candidat?.unites ?? [];
  return siennes.length > 0 && !siennes.some((u) => u?.id === uniteId);
}

/**
 * Les professeurs proposables pour une unité.
 *
 * Gardés :
 *  1. ceux qui déclarent cette matière ;
 *  2. ceux qui n'en déclarent AUCUNE — on ne sait pas qu'ils ne l'enseignent
 *     pas, et les masquer rendrait inaffectable quiconque a une fiche vide ;
 *  3. celui qui est DÉJÀ affecté ici, même hors spécialité. Sans cette règle,
 *     une affectation existante s'afficherait vide et le premier
 *     enregistrement l'effacerait sans que personne l'ait demandé.
 *
 * `tous` lève le filtre : une école manque de monde et confie régulièrement une
 * unité à quelqu'un dont ce n'est pas le métier. Le filtre est un défaut, pas
 * un verrou.
 */
export function proposables(candidats, uniteId, { dejaAffecte = null, tous = false } = {}) {
  const liste = candidats ?? [];
  if (tous) return [...liste];
  return liste.filter(
    (c) => c?.id === dejaAffecte || declareMatiere(c, uniteId)
  );
}

/** Combien sont masqués — un choix invisible n'en est pas un. */
export function nbMasques(candidats, uniteId, options) {
  return (candidats ?? []).length - proposables(candidats, uniteId, options).length;
}
