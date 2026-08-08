import { prisma, NotFoundError, ForbiddenError, ConflictError } from '@boti/core';

const UNITE = { unite: { select: { id: true, labelFr: true, colorBg: true, colorText: true } } };

/**
 * Vérifier la matière, et la VIDER si le poste n'enseigne plus.
 *
 * Un « Secrétaire » avec la matière Arabe est une donnée qui ne veut rien dire,
 * et l'emploi du temps finirait par la proposer. La vider plutôt que refuser
 * l'enregistrement : basculer un poste de `teacher` vers `admin` est une
 * décision légitime, et bloquer l'édition obligerait à deux gestes pour une
 * seule intention.
 */
async function withUnite(scope, data, familleFinale) {
  if (familleFinale && familleFinale !== 'teacher') return { ...data, uniteId: null };
  if (data.uniteId === undefined) return data;
  if (!data.uniteId) return { ...data, uniteId: null };

  const unite = await prisma.unite.findUnique({ where: { id: data.uniteId } });
  if (!unite) throw new NotFoundError('Matière introuvable');
  if (unite.schoolId !== scope) {
    throw new ForbiddenError('La matière appartient à un autre établissement');
  }
  return data;
}

/**
 * Le référentiel des postes.
 *
 * Il existe parce que le texte libre ne se compte pas : « Professeur de
 * maths », « Prof maths » et « Enseignant mathématiques » étaient trois métiers
 * différents pour la base, et aucune question du genre « combien
 * d'enseignants ? » n'avait de réponse.
 */
export const posteService = {
  async list(scope, { family, includeInactive } = {}) {
    const postes = await prisma.poste.findMany({
      where: {
        schoolId: scope,
        ...(family ? { family } : {}),
        ...(includeInactive ? {} : { isActive: true }),
      },
      // Le `id` départage : deux postes de même rang sortiraient sinon dans un
      // ordre arbitraire, différent d'une requête à l'autre.
      orderBy: [{ order: 'asc' }, { label: 'asc' }, { id: 'asc' }],
      include: { ...UNITE, _count: { select: { employees: true } } },
    });
    return { postes, count: postes.length };
  },

  async getById(scope, id) {
    const poste = await prisma.poste.findUnique({ where: { id } });
    if (!poste) throw new NotFoundError('Poste introuvable');
    if (poste.schoolId !== scope) {
      throw new ForbiddenError('Le poste appartient à un autre établissement');
    }
    return poste;
  },

  async create(scope, data) {
    const exists = await prisma.poste.findUnique({
      where: { schoolId_label: { schoolId: scope, label: data.label } },
    });
    if (exists) throw new ConflictError(`Le poste « ${data.label} » existe déjà`);
    const resolved = await withUnite(scope, data, data.family ?? 'staff');
    return prisma.poste.create({ data: { ...resolved, schoolId: scope }, include: UNITE });
  },

  /**
   * Renommer un poste MET À JOUR les fiches qui le portent.
   *
   * `Employee.posteLabel` est une copie, mais elle existe pour survivre à une
   * SUPPRESSION, pas pour figer une correction : corriger « Proffesseur » doit
   * corriger toutes les fiches, sinon la faute reste affichée partout et
   * l'école recrée un poste bien orthographié à côté.
   *
   * Changer la FAMILLE reclasse aussi les employés — un poste passé de `staff`
   * à `teacher` doit rendre ses titulaires éligibles à une classe, sans quoi il
   * faudrait rouvrir chaque fiche pour un réglage déjà fait ici.
   */
  async update(scope, id, patch) {
    const poste = await this.getById(scope, id);

    if (patch.label && patch.label !== poste.label) {
      const clash = await prisma.poste.findUnique({
        where: { schoolId_label: { schoolId: scope, label: patch.label } },
      });
      if (clash) throw new ConflictError(`Le poste « ${patch.label} » existe déjà`);
    }

    const resolved = await withUnite(scope, patch, patch.family ?? poste.family);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.poste.update({ where: { id }, data: resolved, include: UNITE });
      const propagation = {};
      if (patch.label && patch.label !== poste.label) propagation.posteLabel = updated.label;
      if (patch.family && patch.family !== poste.family) propagation.type = updated.family;
      if (Object.keys(propagation).length) {
        await tx.employee.updateMany({ where: { posteId: id }, data: propagation });
      }
      return updated;
    });
  },

  /**
   * Supprimer un poste : autorisé, et les fiches gardent leur libellé.
   *
   * Le FK est en `SetNull` et `posteLabel` a été recopié : un employé dont le
   * poste disparaît affiche encore son métier. C'est le même montage que
   * `Expense.rubriqueLabel` — l'inverse, un blocage, obligerait à rouvrir
   * quinze fiches avant de pouvoir corriger le référentiel.
   */
  async remove(scope, id) {
    const poste = await this.getById(scope, id);
    await prisma.poste.delete({ where: { id: poste.id } });
  },
};
