import {
  prisma,
  putObject,
  removeObject,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
} from '@boti/core';

/**
 * Le dossier de l'employé — CV, CIN, diplôme, contrat signé, casier
 * judiciaire…
 *
 * DÉPÔT LIBRE : chaque pièce porte un libellé saisi au moment du dépôt, et
 * aucune n'est déclarée « attendue ». C'est le choix de l'école. Conséquence
 * assumée : le produit ne peut PAS dire qu'un dossier est incomplet, puisque
 * personne n'a dit de quoi il devait être fait.
 *
 * Les fichiers vivent dans MinIO ; la base ne garde que la clé, le nom
 * d'origine et de quoi les servir.
 */

// 15 Mo. Un CV ou une CIN scannée tient largement dedans ; au-delà c'est une
// photo brute de téléphone qu'il vaut mieux refuser tout de suite que laisser
// gonfler le stockage puis expirer à l'ouverture.
const TAILLE_MAX = 15 * 1024 * 1024;

export const employeeDocumentService = {
  /** Les pièces d'une fiche, la plus récente en tête. */
  async list(scope, employeeId) {
    await assertEmployee(scope, employeeId);
    return prisma.employeeDocument.findMany({
      where: { employeeId },
      // Le `id` départage : deux pièces déposées dans la même seconde
      // sortiraient sinon dans un ordre arbitraire, et la liste bougerait d'un
      // rafraîchissement à l'autre.
      orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
    });
  },

  /**
   * Déposer une pièce. Le libellé est OBLIGATOIRE : un fichier sans nom
   * oblige à l'ouvrir pour savoir ce qu'il contient, et un dossier de dix
   * pièces devient dix clics.
   */
  async add(scope, employeeId, { label, fileName, contentType, buffer }, auteur = {}) {
    await assertEmployee(scope, employeeId);

    const intitule = String(label ?? '').trim();
    if (intitule.length < 2) throw new BadRequestError('Nommez la pièce (2 caractères au moins)');
    if (!buffer?.length) throw new BadRequestError('Aucun fichier téléversé');
    if (buffer.length > TAILLE_MAX) {
      throw new BadRequestError(`Fichier trop lourd (${Math.round(buffer.length / 1024 / 1024)} Mo) — 15 Mo au maximum`);
    }

    // La clé porte l'identifiant de la PIÈCE, pas son libellé : deux « CV »
    // doivent pouvoir coexister, et un libellé accentué ou renommé ne doit pas
    // laisser un objet introuvable derrière lui.
    const id = cuidLike();
    const objectKey = `employees/${employeeId}/documents/${id}`;
    await putObject(objectKey, buffer, buffer.length, {
      'Content-Type': contentType || 'application/octet-stream',
    });

    return prisma.employeeDocument.create({
      data: {
        id,
        schoolId: scope,
        employeeId,
        label: intitule,
        objectKey,
        fileName: fileName || intitule,
        contentType: contentType || null,
        size: buffer.length,
        uploadedById: auteur.userId ?? null,
        uploadedByLabel: auteur.userLabel ?? null,
      },
    });
  },

  /** Une pièce, vérifiée pour l'école — utilisée pour la servir. */
  async getForServe(scope, id) {
    const doc = await prisma.employeeDocument.findUnique({ where: { id } });
    if (!doc) throw new NotFoundError('Pièce introuvable');
    if (doc.schoolId !== scope) throw new ForbiddenError('La pièce appartient à un autre établissement');
    return doc;
  },

  /**
   * Retirer une pièce.
   *
   * La ligne part D'ABORD, l'objet ensuite. Dans l'ordre inverse, un échec de
   * suppression en base laisserait une pièce qui s'affiche et ne s'ouvre plus.
   * Un objet orphelin dans MinIO ne se voit pas ; une pièce cassée à l'écran,
   * si.
   */
  async remove(scope, employeeId, id) {
    await assertEmployee(scope, employeeId);
    const doc = await this.getForServe(scope, id);
    if (doc.employeeId !== employeeId) {
      throw new BadRequestError("Cette pièce n'appartient pas à cet employé");
    }
    await prisma.employeeDocument.delete({ where: { id } });
    await removeObject(doc.objectKey).catch(() => {});
    return { removed: true };
  },

  /**
   * Enregistrer (ou remplacer) la photo.
   *
   * La clé est FIXE — `employees/<id>/photo` — donc un nouveau dépôt écrase
   * l'ancien et ne laisse rien derrière. Même montage que la photo d'élève.
   */
  async setPhoto(scope, employeeId, { contentType, buffer }) {
    const employe = await assertEmployee(scope, employeeId);
    if (!contentType?.startsWith('image/')) throw new BadRequestError('Le fichier doit être une image');
    if (!buffer?.length) throw new BadRequestError('Aucun fichier téléversé');
    if (buffer.length > TAILLE_MAX) throw new BadRequestError('Image trop lourde — 15 Mo au maximum');

    const objectKey = `employees/${employe.id}/photo`;
    await putObject(objectKey, buffer, buffer.length, { 'Content-Type': contentType });
    const maj = await prisma.employee.update({
      where: { id: employe.id },
      data: { photo: objectKey },
    });
    return { id: maj.id, photo: maj.photo };
  },
};

/* ----------------------------------------------------------------- helpers -- */

async function assertEmployee(scope, employeeId) {
  const e = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!e) throw new NotFoundError('Employé introuvable');
  if (e.schoolId !== scope) throw new ForbiddenError("L'employé appartient à un autre établissement");
  return e;
}

/**
 * Un identifiant opaque et trié par le temps.
 *
 * Il sert AUSSI de nom d'objet dans MinIO, d'où le format restreint : pas
 * d'accent, pas d'espace, rien qui demande un échappement dans une URL.
 */
function cuidLike() {
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 10);
  return `doc${t}${r}`;
}
