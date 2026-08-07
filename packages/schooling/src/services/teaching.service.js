import {
  prisma,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  assertYearWritable,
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

const ASSIGNMENT_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, jobTitle: true, type: true } },
  class: {
    select: {
      id: true,
      displayName: true,
      section: true,
      academicYearId: true,
      level: { select: { id: true, labelFr: true, cycle: true } },
    },
  },
  subject: { select: { id: true, ref: true, labelFr: true, unite: { select: UNITE_BRIEF } } },
};

/** Le service dit ce qu'il enseigne : une matière, ou tout. */
const assignmentLabel = (a) => a.subject?.labelFr ?? 'Toutes les matières (titulaire)';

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
    const used = await prisma.teachingAssignment.count({
      where: { subject: { uniteId: u.id } },
    });
    if (used > 0) {
      throw new ConflictError(
        `Les matières de « ${u.labelFr} » sont enseignées dans ${used} affectation(s). `
          + "Désactivez l'unité plutôt que de la supprimer."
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
   * Supprimer une matière enseignée est refusé : la ligne d'affectation
   * survivrait avec un `subjectId` à NULL et se lirait « titulaire », ce qui
   * est faux. Désactiver est le geste juste, et l'écran le propose.
   */
  async removeSubject(scope, id) {
    const subject = await own(prisma.subject, scope, id, 'Matière');
    const used = await prisma.teachingAssignment.count({ where: { subjectId: subject.id } });
    if (used > 0) {
      throw new ConflictError(
        `« ${subject.labelFr} » est enseignée dans ${used} affectation(s). `
          + 'Désactivez-la plutôt que de la supprimer.'
      );
    }
    await prisma.subject.delete({ where: { id: subject.id } });
  },

  /* ------------------------------------------------------- affectations -- */

  async listAssignments(
    scope,
    { academicYearId, classId, employeeId, subjectId, q, take = 200, skip = 0 } = {}
  ) {
    const needle = q?.trim();
    const where = {
      schoolId: scope,
      ...(academicYearId ? { academicYearId } : {}),
      ...(classId ? { classId } : {}),
      ...(employeeId ? { employeeId } : {}),
      ...(subjectId ? { subjectId } : {}),
      ...(needle
        ? {
            OR: [
              { employee: { firstName: { contains: needle, mode: 'insensitive' } } },
              { employee: { lastName: { contains: needle, mode: 'insensitive' } } },
              { class: { displayName: { contains: needle, mode: 'insensitive' } } },
              { subject: { labelFr: { contains: needle, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, count] = await Promise.all([
      prisma.teachingAssignment.findMany({
        where,
        // Départage par `id` : sans lui, deux affectations du même enseignant
        // sortent dans un ordre arbitraire et la pagination répète des lignes.
        orderBy: [
          { employee: { lastName: 'asc' } },
          { class: { displayName: 'asc' } },
          { id: 'asc' },
        ],
        take: Number(take),
        skip: Number(skip),
        include: ASSIGNMENT_INCLUDE,
      }),
      prisma.teachingAssignment.count({ where }),
    ]);

    return { assignments: rows.map((a) => ({ ...a, what: assignmentLabel(a) })), count };
  },

  async createAssignment(scope, data) {
    const cls = await assertClass(scope, data.classId);
    const employee = await assertEmployee(scope, data.employeeId);
    // L'année vient de la CLASSE, jamais du client : la laisser au client
    // permettrait d'affecter à une classe d'une année et d'enregistrer sur une
    // autre.
    await assertYearWritable(cls.academicYearId, scope);
    if (data.subjectId) await own(prisma.subject, scope, data.subjectId, 'Matière');

    try {
      return await prisma.teachingAssignment.create({
        data: {
          schoolId: scope,
          academicYearId: cls.academicYearId,
          employeeId: employee.id,
          classId: cls.id,
          subjectId: data.subjectId ?? null,
          isTitulaire: data.isTitulaire ?? !data.subjectId,
          weeklyHours: data.weeklyHours ?? null,
        },
        include: ASSIGNMENT_INCLUDE,
      });
    } catch (e) {
      throw assignmentConflict(e, employee, cls, data.subjectId);
    }
  },

  async updateAssignment(scope, id, patch) {
    const current = await this.getAssignment(scope, id);
    await assertYearWritable(current.academicYearId, scope);
    if (patch.subjectId) await own(prisma.subject, scope, patch.subjectId, 'Matière');

    try {
      return await prisma.teachingAssignment.update({
        where: { id: current.id },
        data: patch,
        include: ASSIGNMENT_INCLUDE,
      });
    } catch (e) {
      throw assignmentConflict(e, current.employee, current.class, patch.subjectId);
    }
  },

  async getAssignment(scope, id) {
    const row = await prisma.teachingAssignment.findUnique({
      where: { id },
      include: ASSIGNMENT_INCLUDE,
    });
    if (!row) throw new NotFoundError('Affectation introuvable');
    if (row.schoolId !== scope) {
      throw new ForbiddenError('Affectation appartient à un autre établissement');
    }
    return row;
  },

  async removeAssignment(scope, id) {
    const row = await this.getAssignment(scope, id);
    await assertYearWritable(row.academicYearId, scope);
    await prisma.teachingAssignment.delete({ where: { id: row.id } });
  },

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

  /** Le service d'un enseignant, tel qu'il le lit sur sa propre fiche. */
  async serviceOf(scope, employeeId, academicYearId) {
    const { assignments } = await this.listAssignments(scope, {
      employeeId,
      academicYearId,
      take: 500,
    });
    const hours = assignments.reduce((s, a) => s + Number(a.weeklyHours ?? 0), 0);
    return {
      assignments,
      classCount: new Set(assignments.map((a) => a.classId)).size,
      weeklyHours: Math.round(hours * 10) / 10,
    };
  },
};

/* ------------------------------------------------------------- helpers -- */

async function assertClass(scope, classId) {
  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: {
      id: true,
      schoolId: true,
      levelId: true,
      academicYearId: true,
      displayName: true,
      level: { select: { id: true, labelFr: true, cycle: true } },
    },
  });
  if (!cls) throw new NotFoundError('Classe introuvable');
  if (cls.schoolId !== scope) throw new ForbiddenError('Classe appartient à un autre établissement');
  return cls;
}

async function assertEmployee(scope, employeeId) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, schoolId: true, firstName: true, lastName: true },
  });
  if (!employee) throw new NotFoundError('Employé introuvable');
  if (employee.schoolId !== scope) {
    throw new ForbiddenError('Employé appartient à un autre établissement');
  }
  return employee;
}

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
function assignmentConflict(e, employee, cls, subjectId) {
  if (e?.code !== 'P2002') return e;
  const who = `${employee?.lastName ?? ''} ${employee?.firstName ?? ''}`.trim() || 'Cet enseignant';
  const where = cls?.displayName ?? 'cette classe';
  return new ConflictError(
    subjectId
      ? `${who} enseigne déjà cette matière à ${where}`
      : `${who} est déjà titulaire de ${where}`
  );
}
