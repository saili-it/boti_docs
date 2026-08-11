import {
  prisma,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  nextSequenceValue,
} from '@boti/core';

/**
 * Le référentiel pédagogique, à trois niveaux, et le service des enseignants.
 *
 *   Discipline  « Matières littéraires »   — la famille
 *   Unité       « Français »               — ce que l'emploi du temps colore
 *   Matière     « Dictée/orthographe »     — ce qui reçoit une note
 *
 * Et par-dessus, l'affectation : qui enseigne quoi, à quelle classe. Elle a deux
 * usages, et le second est celui qui compte pour la suite :
 *
 *   1. Un tableau de service — « combien d'heures pour Mme Fahine ? », « quelle
 *      classe n'a pas de professeur d'arabe ? ». Aujourd'hui, un tableur.
 *
 *   2. LA SOURCE D'AUTORISATION DE L'APPEL. `assignedClassIds()` en dérive les
 *      classes qu'un enseignant a le droit d'ouvrir. Sans elle, la permission
 *      d'absence — déjà détenue par huit rôles — donnerait toutes les classes de
 *      l'école à tout le monde.
 */

const UNITE_BRIEF = {
  id: true,
  labelFr: true,
  isRtl: true,
  colorBg: true,
  colorText: true,
  discipline: { select: { id: true, label: true } },
};

// L'include et le libellé des affectations sont partis avec leur CRUD, vers
// `affectation-prof.service.js`. Ils décrivaient une affectation rattachée à
// une MATIÈRE, avec un « Toutes les matières (titulaire) » pour le cas où
// elle était nulle — deux notions que le passage à l'unité a supprimées.

/**
 * Charger une ligne et vérifier qu'elle appartient bien à l'établissement actif.
 *
 * Factorisé parce que la vérification se répète sur quatre modèles, et qu'une
 * seule oubliée laisserait une école lire ou modifier le référentiel d'une
 * autre.
 */
async function own(model, scope, id, what) {
  const row = await model.findUnique({ where: { id } });
  if (!row) throw new NotFoundError(`${what} introuvable`);
  if (row.schoolId !== scope) {
    throw new ForbiddenError(`${what} appartient à un autre établissement`);
  }
  return row;
}

export const teachingService = {
  /* -------------------------------------------------------- disciplines -- */

  async listDisciplines(scope) {
    const disciplines = await prisma.discipline.findMany({
      where: { schoolId: scope },
      orderBy: [{ order: 'asc' }, { label: 'asc' }, { id: 'asc' }],
      include: { _count: { select: { unites: true } } },
    });
    return { disciplines, count: disciplines.length };
  },

  async createDiscipline(scope, data) {
    try {
      return await prisma.discipline.create({ data: { ...data, schoolId: scope } });
    } catch (e) {
      throw dupe(e, `La famille « ${data.label} » existe déjà`);
    }
  },

  async updateDiscipline(scope, id, patch) {
    const current = await own(prisma.discipline, scope, id, 'Famille de matières');
    try {
      return await prisma.discipline.update({ where: { id: current.id }, data: patch });
    } catch (e) {
      throw dupe(e, `La famille « ${patch.label} » existe déjà`);
    }
  },

  /**
   * Supprimer une famille ne détruit pas ses unités : elles se retrouvent sans
   * famille, ce qui est un état lisible et réparable. Le contraire ferait
   * disparaître tout un pan du référentiel sur un clic.
   */
  async removeDiscipline(scope, id) {
    const d = await own(prisma.discipline, scope, id, 'Famille de matières');
    await prisma.discipline.delete({ where: { id: d.id } });
  },

  /* -------------------------------------------------------------- unités -- */

  async listUnites(scope, { disciplineId, q, isActive } = {}) {
    const needle = q?.trim();
    const unites = await prisma.unite.findMany({
      where: {
        schoolId: scope,
        ...(disciplineId ? { disciplineId } : {}),
        ...(isActive === undefined ? {} : { isActive }),
        ...(needle
          ? {
              OR: [
                { labelFr: { contains: needle, mode: 'insensitive' } },
                { labelAr: { contains: needle, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      // Le `id` départage : deux unités de même ordre sortiraient sinon dans un
      // ordre arbitraire, différent d'une requête à l'autre.
      orderBy: [{ order: 'asc' }, { labelFr: 'asc' }, { id: 'asc' }],
      include: {
        discipline: { select: { id: true, label: true } },
        _count: { select: { subjects: true } },
      },
    });
    return { unites, count: unites.length };
  },

  async createUnite(scope, data) {
    if (data.disciplineId) {
      await own(prisma.discipline, scope, data.disciplineId, 'Famille de matières');
    }
    try {
      return await prisma.unite.create({
        data: { ...data, schoolId: scope },
        include: { discipline: { select: { id: true, label: true } } },
      });
    } catch (e) {
      throw dupe(e, `L'unité « ${data.labelFr} » existe déjà`);
    }
  },

  async updateUnite(scope, id, patch) {
    const current = await own(prisma.unite, scope, id, 'Unité');
    if (patch.disciplineId) {
      await own(prisma.discipline, scope, patch.disciplineId, 'Famille de matières');
    }
    try {
      return await prisma.unite.update({
        where: { id: current.id },
        data: patch,
        include: { discipline: { select: { id: true, label: true } } },
      });
    } catch (e) {
      throw dupe(e, `L'unité « ${patch.labelFr} » existe déjà`);
    }
  },

  /**
   * Supprimer une unité emporte ses matières — c'est le sens de la cascade, et
   * l'écran l'annonce en donnant le nombre. Refusée si l'une d'elles est
   * enseignée : l'affectation survivrait avec une matière nulle et se lirait
   * « titulaire », ce qui serait faux.
   */
  async removeUnite(scope, id) {
    const u = await own(prisma.unite, scope, id, 'Unité');
    // Sur l'UNITÉ directement, plus par ses matières : depuis que
    // l'affectation porte l'unité, passer par `subject` interrogeait une
    // relation qui n'existe plus — la requête levait, et la suppression
    // échouait en silence derrière un 500.
    const used = await prisma.teachingAssignment.count({ where: { uniteId: u.id } });
    if (used > 0) {
      throw new ConflictError(
        `« ${u.labelFr} » est enseignée dans ${used} affectation(s). `
          + "Retirez-les, ou désactivez l'unité plutôt que de la supprimer."
      );
    }
    await prisma.unite.delete({ where: { id: u.id } });
  },

  /* ------------------------------------------------------------ matières -- */

  async listSubjects(scope, { uniteId, disciplineId, q, isActive } = {}) {
    const needle = q?.trim();
    const subjects = await prisma.subject.findMany({
      where: {
        schoolId: scope,
        ...(uniteId ? { uniteId } : {}),
        ...(disciplineId ? { unite: { disciplineId } } : {}),
        ...(isActive === undefined ? {} : { isActive }),
        ...(needle
          ? {
              OR: [
                { labelFr: { contains: needle, mode: 'insensitive' } },
                { labelAr: { contains: needle, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      // Groupées par unité, comme sur l'écran : c'est ainsi qu'on les lit.
      orderBy: [
        { unite: { order: 'asc' } },
        { unite: { labelFr: 'asc' } },
        { order: 'asc' },
        { ref: 'asc' },
      ],
      include: { unite: { select: UNITE_BRIEF } },
    });
    return { subjects, count: subjects.length };
  },

  /**
   * Le numéro d'une matière est attribué par le SERVEUR, jamais par le client.
   * Deux personnes créant une matière au même instant obtiendraient sinon le
   * même numéro — et c'est celui que les enseignants recopient sur leurs
   * documents papier.
   *
   * Il ne se réutilise pas : on prend toujours le suivant du plus grand, même
   * si un trou existe. Voir un numéro changer de main parce qu'une matière a
   * été supprimée serait pire que le trou.
   */
  async createSubject(scope, data) {
    const unite = await own(prisma.unite, scope, data.uniteId, 'Unité');
    return prisma.$transaction(async (tx) => {
      // Un VRAI compteur, pas un MAX+1 : supprimer la dernière matière ferait
      // reculer le maximum, et la suivante reprendrait un numéro déjà écrit sur
      // des documents papier. Le compteur, lui, ne recule jamais.
      const ref = await nextSequenceValue(tx, scope, 'SUBJECT');
      try {
        return await tx.subject.create({
          data: { ...data, uniteId: unite.id, schoolId: scope, ref },
          include: { unite: { select: UNITE_BRIEF } },
        });
      } catch (e) {
        throw dupe(e, `« ${data.labelFr} » existe déjà dans cette unité`);
      }
    });
  },

  async updateSubject(scope, id, patch) {
    const current = await own(prisma.subject, scope, id, 'Matière');
    if (patch.uniteId) await own(prisma.unite, scope, patch.uniteId, 'Unité');
    try {
      return await prisma.subject.update({
        where: { id: current.id },
        data: patch,
        include: { unite: { select: UNITE_BRIEF } },
      });
    } catch (e) {
      throw dupe(e, `« ${patch.labelFr} » existe déjà dans cette unité`);
    }
  },

  async getSubject(scope, id) {
    return own(prisma.subject, scope, id, 'Matière');
  },

  /**
   * Supprimer une matière.
   *
   * Le refus qui vivait ici gardait une ligne d'affectation d'un `subjectId`
   * passé à NULL, qui se serait relue « titulaire ». Les affectations portent
   * désormais l'UNITÉ — comme la maquette, les postes et l'emploi du temps —
   * donc ce garde-fou n'a plus rien à garder.
   */
  async removeSubject(scope, id) {
    const subject = await own(prisma.subject, scope, id, 'Matière');
    await prisma.subject.delete({ where: { id: subject.id } });
  },

  /* ------------------------------------------------------- affectations -- */

  // Le CRUD des affectations vit désormais dans `affectation-prof.service.js`.
  // Il partait d'une liste vide où l'on ajoutait des lignes ; il part maintenant
  // de la MAQUETTE, ce qui permet de dire ce qui MANQUE — une liste
  // d'affectations, seule, ne le peut pas.
  //
  // Ce qui reste ici est le PÉRIMÈTRE : quelles classes un enseignant a le droit
  // d'ouvrir. C'est une question d'autorisation, pas de paramétrage, et c'est la
  // saisie d'absences qui la lira.

  /* --------------------------------------------------------- périmètre -- */

  /**
   * Les classes qu'un utilisateur a le droit d'ouvrir, d'après son service.
   *
   * C'est la fonction dont dépendra la saisie d'absences. Elle ÉCHOUE FERMÉ :
   * un utilisateur sans employé rattaché, ou sans aucune affectation, obtient un
   * tableau vide — pas toutes les classes.
   *
   * L'inverse — « restreindre seulement si l'utilisateur a des affectations » —
   * est la version tentante et fausse : un enseignant dont le service n'a pas
   * encore été saisi hériterait de l'école entière, et personne ne le verrait
   * parce que ça a l'air de marcher. C'est exactement le défaut que
   * `assertYearWritable` documente sous le nom de garde-fou « failed OPEN ».
   */
  async assignedClassIds(scope, userId, academicYearId) {
    if (!userId) return [];
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { employeeId: true },
    });
    if (!user?.employeeId) return [];

    const rows = await prisma.teachingAssignment.findMany({
      where: {
        schoolId: scope,
        employeeId: user.employeeId,
        ...(academicYearId ? { academicYearId } : {}),
      },
      select: { classId: true },
    });
    return [...new Set(rows.map((r) => r.classId))];
  },

  /**
   * Le service d'un enseignant.
   *
   * Délégué à `affectationProfService.getTeacher` : les heures viennent de la
   * maquette, et deux calculs séparés auraient fini par donner deux totaux à la
   * même personne.
   */
};

/* ------------------------------------------------------------- helpers -- */

// `assertClass` et `assertEmployee` sont partis avec le CRUD des
// affectations, vers  qui a les siens — avec
// deux garde-fous de plus : l'employé doit être actif, et de nature
// « Enseignant ».

/** Traduire une violation d'unicité Prisma en phrase utile. */
function dupe(e, message) {
  return e?.code === 'P2002' ? new ConflictError(message) : e;
}

/**
 * Deux contraintes peuvent sauter ici, et elles ne disent pas la même chose :
 * l'unique ordinaire (même enseignant, même classe, même matière) et l'index
 * PARTIEL qui interdit deux titulaires sur une même classe — celui que Prisma
 * ne sait pas exprimer, parce que Postgres traite les NULL comme distincts.
 */
