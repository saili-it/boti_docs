import {
  prisma,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
  assertYearWritable,
} from '@boti/core';

/**
 * Le référentiel pédagogique : les matières, et qui les enseigne à qui.
 *
 * Deux usages, et le second est celui qui compte pour la suite :
 *
 *   1. Un tableau de service — « combien d'heures pour Mme Fahine ? », « quelle
 *      classe n'a pas de professeur d'arabe ? ». Aujourd'hui, un tableur.
 *
 *   2. LA SOURCE D'AUTORISATION DE L'APPEL. `assignedClassIds()` en dérive les
 *      classes qu'un enseignant a le droit d'ouvrir. Sans elle, la permission
 *      d'absence — déjà détenue par huit rôles — donnerait toutes les classes de
 *      l'école à tout le monde.
 */

const LEVEL_SELECT = { id: true, labelFr: true, cycle: true, order: true };

const SUBJECT_INCLUDE = { level: { select: LEVEL_SELECT } };

const ASSIGNMENT_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, jobTitle: true, type: true } },
  class: {
    select: {
      id: true,
      displayName: true,
      section: true,
      academicYearId: true,
      level: { select: LEVEL_SELECT },
    },
  },
  subject: { select: { id: true, code: true, labelFr: true, labelAr: true } },
};

/** Le service dit ce qu'il enseigne : une matière, ou tout. */
const assignmentLabel = (a) => a.subject?.labelFr ?? 'Toutes les matières (titulaire)';

export const teachingService = {
  /* ----------------------------------------------------------- matières -- */

  async listSubjects(scope, { levelId, q, isActive } = {}) {
    const needle = q?.trim();
    const subjects = await prisma.subject.findMany({
      where: {
        schoolId: scope,
        ...(levelId ? { levelId } : {}),
        ...(isActive === undefined ? {} : { isActive }),
        ...(needle
          ? {
              OR: [
                { labelFr: { contains: needle, mode: 'insensitive' } },
                { labelAr: { contains: needle, mode: 'insensitive' } },
                { code: { contains: needle, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      // Par niveau puis par ordre choisi. Le `id` départage : deux matières de
      // même ordre sortiraient sinon dans un ordre arbitraire, différent d'une
      // requête à l'autre.
      orderBy: [{ level: { order: 'asc' } }, { order: 'asc' }, { labelFr: 'asc' }, { id: 'asc' }],
      include: SUBJECT_INCLUDE,
    });
    return { subjects, count: subjects.length };
  },

  async createSubject(scope, data) {
    await assertLevel(scope, data.levelId);
    try {
      return await prisma.subject.create({
        data: { ...data, schoolId: scope },
        include: SUBJECT_INCLUDE,
      });
    } catch (e) {
      throw subjectConflict(e, data.code);
    }
  },

  async updateSubject(scope, id, patch) {
    const current = await this.getSubject(scope, id);
    try {
      return await prisma.subject.update({
        where: { id: current.id },
        data: patch,
        include: SUBJECT_INCLUDE,
      });
    } catch (e) {
      throw subjectConflict(e, patch.code ?? current.code);
    }
  },

  async getSubject(scope, id) {
    const subject = await prisma.subject.findUnique({ where: { id }, include: SUBJECT_INCLUDE });
    if (!subject) throw new NotFoundError('Matière introuvable');
    if (subject.schoolId !== scope) {
      throw new ForbiddenError('Matière appartient à un autre établissement');
    }
    return subject;
  },

  /**
   * Supprimer une matière.
   *
   * Refusée si elle est enseignée : la ligne d'affectation survivrait avec un
   * `subjectId` à NULL et se lirait « titulaire », ce qui est faux. Désactiver
   * est le geste juste, et l'écran le propose.
   */
  async removeSubject(scope, id) {
    const subject = await this.getSubject(scope, id);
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

  async listAssignments(scope, { academicYearId, classId, employeeId, subjectId, q, take = 200, skip = 0 } = {}) {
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

    return {
      assignments: rows.map((a) => ({ ...a, what: assignmentLabel(a) })),
      count,
    };
  },

  async createAssignment(scope, data) {
    const cls = await assertClass(scope, data.classId);
    const employee = await assertEmployee(scope, data.employeeId);
    // L'année vient de la CLASSE, jamais du client : la laisser au client
    // permettrait d'affecter à une classe d'une année et d'enregistrer sur une
    // autre.
    await assertYearWritable(cls.academicYearId, scope);

    if (data.subjectId) {
      const subject = await this.getSubject(scope, data.subjectId);
      // Une matière est définie par niveau : l'affecter à une classe d'un autre
      // niveau produirait un service que personne ne peut assurer.
      if (subject.levelId !== cls.levelId) {
        throw new BadRequestError(
          `« ${subject.labelFr} » est une matière de ${subject.level?.labelFr ?? 'un autre niveau'}, `
            + `pas de ${cls.level?.labelFr ?? 'ce niveau'}.`
        );
      }
    }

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

    if (patch.subjectId) {
      const subject = await this.getSubject(scope, patch.subjectId);
      if (subject.levelId !== current.class?.level?.id) {
        throw new BadRequestError(
          `« ${subject.labelFr} » n'est pas une matière du niveau de cette classe.`
        );
      }
    }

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

async function assertLevel(scope, levelId) {
  const level = await prisma.level.findUnique({ where: { id: levelId }, select: LEVEL_SELECT });
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
  return level;
}

async function assertClass(scope, classId) {
  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: {
      id: true,
      schoolId: true,
      levelId: true,
      academicYearId: true,
      displayName: true,
      level: { select: LEVEL_SELECT },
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

/** Traduire la violation d'unicité Prisma en phrase utile. */
function subjectConflict(e, code) {
  if (e?.code === 'P2002') {
    return new ConflictError(`Une matière avec le code « ${code} » existe déjà pour ce niveau`);
  }
  return e;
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
