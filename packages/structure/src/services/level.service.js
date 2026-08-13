import { prisma, NotFoundError, ConflictError, BadRequestError } from '@boti/core';

const INCLUDE = {
  nextLevel: { select: { id: true, labelFr: true } },
  _count: { select: { classes: true } },
};

export const levelService = {
  async list() {
    const niveaux = await prisma.level.findMany({
      // Le `id` départage : deux niveaux de même rang sortiraient sinon dans un
      // ordre arbitraire, et les flèches monter/descendre deviendraient
      // imprévisibles.
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      include: INCLUDE,
    });

    // UN MODÈLE DE TEST EXISTE-T-IL ? Le drapeau « Test obligatoire » ne suffit
    // pas à faire passer un test : il faut aussi un questionnaire actif. Un
    // niveau qui exige un test sans en avoir un n'en fera passer AUCUN, en
    // silence — et c'est exactement le genre d'oubli qu'on découvre en
    // septembre. L'écran le signale sur la ligne, à condition de savoir.
    const modeles = await prisma.testTemplate.findMany({
      where: { levelId: { in: niveaux.map((n) => n.id) }, isActive: true },
      select: { levelId: true },
    });
    const avecModele = new Set(modeles.map((m) => m.levelId));

    return niveaux.map((n) => ({ ...n, hasAdmissionTest: avecModele.has(n.id) }));
  },

  /**
   * Réordonner la liste entière, en une transaction.
   *
   * On reçoit l'ordre COMPLET plutôt qu'un « monte d'un cran » : deux clics
   * rapides sur la flèche partiraient du même état et le second annulerait le
   * premier. Ici, rejouer la même requête donne le même résultat.
   *
   * Les rangs sont réécrits de 0 à n-1 : conserver les anciens laisserait des
   * trous et des ex æquo, et c'est justement ce qui rend un ordre instable.
   */
  async reorder(ids) {
    const known = await prisma.level.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (known.length !== ids.length) {
      throw new BadRequestError('Un des niveaux à réordonner est introuvable');
    }
    await prisma.$transaction(
      ids.map((id, index) => prisma.level.update({ where: { id }, data: { order: index } }))
    );
    return this.list();
  },

  async getById(id) {
    const level = await prisma.level.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!level) throw new NotFoundError('Niveau introuvable');
    return level;
  },

  async create(data) {
    if (data.nextLevelId) await assertNextLevel(data.nextLevelId, null);
    return prisma.level.create({ data: dedupeKinds(data), include: INCLUDE });
  },

  async update(id, data) {
    await this.getById(id);
    if (data.nextLevelId) await assertNextLevel(data.nextLevelId, id);
    return prisma.level.update({ where: { id }, data: dedupeKinds(data), include: INCLUDE });
  },

  /**
   * Delete a level — ONLY when nothing references it. Some FKs would raise
   * (classes/enrollments/inscriptions/objectives), others cascade silently
   * (grille/scolarité/tests wiped) or set-null silently (levels pointing here as
   * their nextLevel — the progression chain breaks). Any reference blocks the
   * delete; deactivate (isActive:false) to retire a niveau while keeping it.
   */
  async remove(id) {
    await this.getById(id);
    const [
      classes,
      enrollments,
      inscriptions,
      preinscriptions,
      objectives,
      grille,
      tuitions,
      tests,
      prevLevels,
    ] = await Promise.all([
      prisma.class.count({ where: { levelId: id } }),
      prisma.enrollment.count({ where: { levelId: id } }),
      prisma.inscription.count({ where: { levelId: id } }),
      prisma.preinscription.count({ where: { levelId: id } }),
      prisma.enrollmentObjective.count({ where: { levelId: id } }),
      prisma.grilleTarif.count({ where: { levelId: id } }),
      prisma.levelTuition.count({ where: { levelId: id } }),
      prisma.testTemplate.count({ where: { levelId: id } }),
      prisma.level.count({ where: { nextLevelId: id } }),
    ]);
    const blockers = [
      classes && `${classes} classe(s)`,
      enrollments && `${enrollments} enrôlement(s)`,
      inscriptions && `${inscriptions} inscription(s)`,
      preinscriptions && `${preinscriptions} préinscription(s)`,
      objectives && `${objectives} objectif(s) de planification`,
      grille && `${grille} ligne(s) de grille tarifaire`,
      tuitions && `${tuitions} tarif(s) de scolarité`,
      tests && `${tests} test(s) d'admission`,
      prevLevels && `${prevLevels} niveau(x) qui le référencent comme niveau suivant`,
    ].filter(Boolean);
    if (blockers.length > 0) {
      throw new ConflictError(
        `Impossible de supprimer le niveau : il est utilisé par ${blockers.join(', ')}. ` +
          `Désactivez-le plutôt pour le retirer sans casser ces liens.`
      );
    }
    await prisma.level.delete({ where: { id } });
  },
};

/**
 * Deux fois la même puce afficherait deux fois « Contrôle Continu ».
 * Dédoublonné ici et pas dans Zod : Zod valide la forme, le service range.
 */
function dedupeKinds(data) {
  if (!data.evaluationKinds) return data;
  return { ...data, evaluationKinds: [...new Set(data.evaluationKinds)] };
}

/** The next level must exist and cannot be the level itself. */
async function assertNextLevel(nextLevelId, selfId) {
  if (selfId && nextLevelId === selfId) {
    throw new BadRequestError('Un niveau ne peut pas être son propre niveau suivant');
  }
  const exists = await prisma.level.findUnique({ where: { id: nextLevelId } });
  if (!exists) throw new BadRequestError("Le niveau suivant référencé n'existe pas");
}
