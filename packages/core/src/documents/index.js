/**
 * Les pièces d'un dossier — laquelle est VRAIMENT réclamée, et à qui.
 *
 * Ce module ne touche NI la base NI le réseau. C'est ce qui permet aux DEUX
 * compteurs de le partager : la liste des pièces d'un dossier
 * (documentService.checklist) et le résumé « n documents manquants » de la liste
 * des élèves (studentService.enrichStudents). Écrite deux fois, la règle
 * divergerait d'un cas, et l'on obtiendrait la pire des sorties — un écran qui
 * dit « sans objet » pendant qu'un autre dit « manquant », sans erreur nulle
 * part pour trancher.
 *
 * ---------------------------------------------------------------------------
 * POURQUOI UNE OBLIGATION PEUT ÊTRE CONDITIONNELLE
 * ---------------------------------------------------------------------------
 * Une case « obligatoire » ne sait dire que « tout le monde » ou « personne ».
 * Le certificat de radiation n'entre dans aucune des deux : il n'existe que pour
 * un élève qui quitte un autre établissement. Coché, il affichait un dossier
 * éternellement incomplet pour un enfant qui entre en petite section — une
 * pièce qu'on ne pourra jamais fournir. L'équipe apprenait alors à ignorer le
 * compteur, ce qui désarme aussi l'alerte le jour où il manque un vrai acte de
 * naissance.
 */

/** Les conditions connues. `null` — l'obligation vaut pour tout le monde. */
export const CONDITIONS = {
  /** L'élève vient d'un autre établissement (« ancien établissement » renseigné). */
  PREVIOUS_SCHOOL: 'previous_school',
};

export const CONDITIONS_CONNUES = Object.values(CONDITIONS);

/**
 * Les faits du dossier sur lesquels une condition peut porter.
 *
 * La provenance est cherchée d'abord sur l'INSCRIPTION — c'est là que la famille
 * l'a déclarée — puis sur la fiche ÉLÈVE, qui est la seule des deux qu'on puisse
 * corriger après l'admission.
 *
 * Le `trim()` n'est pas un détail : un espace tapé par inadvertance dans le
 * champ déclencherait une exigence que personne ne saurait expliquer.
 */
export function contexteDuDossier({ previousSchool, student } = {}) {
  const provenance = previousSchool ?? student?.previousSchool ?? '';
  return {
    vientDUnAutreEtablissement: String(provenance).trim().length > 0,
  };
}

/**
 * Cette condition est-elle remplie pour ce dossier ?
 *
 * Une condition INCONNUE est traitée comme REMPLIE, donc la pièce est réclamée.
 * Si une base porte une condition qu'une version plus ancienne du serveur ne
 * connaît pas, mieux vaut réclamer une pièce à tort — visible, corrigeable —
 * que relâcher une exigence en silence : personne ne remarque une exigence qui
 * disparaît.
 */
export function conditionRemplie(requiredIf, contexte = {}) {
  if (!requiredIf) return true;
  if (requiredIf === CONDITIONS.PREVIOUS_SCHOOL) {
    return Boolean(contexte.vientDUnAutreEtablissement);
  }
  return true;
}

/**
 * La pièce est-elle exigée de CE dossier ?
 *
 * La condition RÉTRÉCIT l'obligation, elle ne l'invente jamais : une pièce que
 * l'école a laissée facultative le reste, quelle que soit sa condition. Sans
 * cette asymétrie, `requiredIf` deviendrait une seconde façon de rendre
 * obligatoire, et l'écran de paramétrage aurait deux commandes qui se
 * contredisent.
 */
export function pieceExigee(type, contexte = {}) {
  return Boolean(type?.required) && conditionRemplie(type?.requiredIf, contexte);
}

/** Les pièces réellement exigées d'un dossier, parmi les types fournis. */
export function piecesExigees(types = [], contexte = {}) {
  return types.filter((t) => pieceExigee(t, contexte));
}
