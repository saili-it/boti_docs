import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '@boti/core';

const INCLUDE = {
  level: { select: { id: true, labelFr: true, cycle: true } },
  questions: {
    orderBy: { order: 'asc' },
    include: { options: { orderBy: { order: 'asc' } } },
  },
  _count: { select: { attempts: true } },
};

/**
 * Test templates — a quiz per niveau, built in "Gestion des tests". At most one
 * per (école, niveau). Auto-assigned to an inscription's applicant when the
 * niveau has an active template. Scoped to the active établissement.
 */
export const testTemplateService = {
  async list(scope, { levelId, isActive } = {}) {
    return prisma.testTemplate.findMany({
      where: {
        schoolId: scope,
        ...(levelId ? { levelId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const tpl = await prisma.testTemplate.findUnique({ where: { id }, include: INCLUDE });
    if (!tpl) throw new NotFoundError('Test introuvable');
    if (tpl.schoolId !== scope) {
      throw new ForbiddenError('Test appartient à un autre établissement');
    }
    return tpl;
  },

  async create(scope, data) {
    const { levelId, title, isActive, questions } = data;
    await assertLevel(levelId);

    const existing = await prisma.testTemplate.findUnique({
      where: { schoolId_levelId: { schoolId: scope, levelId } },
    });
    if (existing) {
      throw new ConflictError('Un test existe déjà pour ce niveau (modifiez-le)');
    }

    return prisma.testTemplate.create({
      data: {
        schoolId: scope,
        levelId,
        title,
        isActive: isActive ?? true,
        questions: { create: buildQuestions(questions) },
      },
      include: INCLUDE,
    });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { title, isActive, questions } = data;

    // Replacing questions would cascade-delete answers of past attempts. Block it
    // once the template has been used, so scored history stays intact. (Title /
    // isActive can still be changed.)
    if (questions) {
      const used = await prisma.testAttempt.count({ where: { templateId: id } });
      if (used > 0) {
        throw new ConflictError(
          'Ce test a déjà été passé — ses questions ne peuvent plus être modifiées. Désactivez-le et créez-en un nouveau.'
        );
      }
    }

    return prisma.$transaction(async (tx) => {
      if (questions) {
        // Replace the whole question set (cascade deletes options + would orphan
        // answers, but attempts reference questions with onDelete cascade — see note).
        await tx.testQuestion.deleteMany({ where: { templateId: id } });
        await tx.testTemplate.update({
          where: { id },
          data: { questions: { create: buildQuestions(questions) } },
        });
      }
      return tx.testTemplate.update({
        where: { id },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
        include: INCLUDE,
      });
    });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    // Questions/options cascade. Attempts cascade too (a template with attempts
    // is rare to delete, but allowed).
    await prisma.testTemplate.delete({ where: { id } });
  },
};

/** Map API questions to nested Prisma create input, stamping order. */
function buildQuestions(questions) {
  return questions.map((q, qi) => ({
    text: q.text,
    note: q.note ?? null,
    points: q.points ?? 1,
    order: qi,
    options: {
      create: q.options.map((o, oi) => ({
        text: o.text,
        isCorrect: Boolean(o.isCorrect),
        order: oi,
      })),
    },
  }));
}

async function assertLevel(levelId) {
  const level = await prisma.level.findUnique({ where: { id: levelId } });
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
}
