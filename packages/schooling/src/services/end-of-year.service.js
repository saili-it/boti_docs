import {
  prisma,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
} from '@boti/core';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';
import { STUDENT_STATUS } from '../schemas/student.schema.js';

export const EOY_DECISION = {
  PENDING: 'pending',
  PASSED: 'passed',
  REPEAT: 'repeat',
  DEPARTED: 'departed',
};

/**
 * Gestion de fin d'année. The decision board lists every student of the closing
 * année (fromYear) with their current decision:
 *   pending  — not decided
 *   passed   — réinscription au niveau suivant
 *   repeat   — réinscription au même niveau
 *   departed — quitte l'école (after exit docs handed over, archived)
 */
export const endOfYearService = {
  /** The board for (fromYear, toYear): each student + suggested next niveau + decision. */
  async board(scope, { fromYearId, toYearId, fromLevelId }) {
    await assertYear(scope, fromYearId);
    if (toYearId) await assertYear(scope, toYearId);

    const enrollments = await prisma.enrollment.findMany({
      where: {
        academicYearId: fromYearId,
        student: { schoolId: scope, status: STUDENT_STATUS.ACTIVE },
        ...(fromLevelId ? { levelId: fromLevelId } : {}),
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, masarCode: true } },
        level: { select: { id: true, labelFr: true, order: true } },
      },
      orderBy: [{ level: { order: 'asc' } }, { student: { lastName: 'asc' } }],
    });

    const levels = await prisma.level.findMany({ orderBy: { order: 'asc' } });
    const nextOf = buildNextLevelMap(levels);

    const studentIds = enrollments.map((e) => e.student.id);
    const decisions = await prisma.endOfYearDecision.findMany({
      where: { schoolId: scope, fromYearId, studentId: { in: studentIds } },
    });
    const decByStudent = new Map(decisions.map((d) => [d.studentId, d]));

    const rows = enrollments.map((e) => {
      const dec = decByStudent.get(e.student.id);
      return {
        studentId: e.student.id,
        firstName: e.student.firstName,
        lastName: e.student.lastName,
        masarCode: e.student.masarCode,
        currentLevel: e.level ? { id: e.level.id, labelFr: e.level.labelFr } : null,
        suggestedLevelId: e.levelId ? nextOf.get(e.levelId) ?? e.levelId : null,
        decision: dec?.decision ?? EOY_DECISION.PENDING,
        decisionId: dec?.id ?? null,
        motif: dec?.motif ?? null,
      };
    });

    // Counts per decision for the summary header.
    const summary = { total: rows.length, pending: 0, passed: 0, repeat: 0, departed: 0 };
    for (const r of rows) summary[r.decision] = (summary[r.decision] ?? 0) + 1;

    return { rows, summary };
  },

  /**
   * PASSE / REDOUBLE — record the decision and create the réinscription (pending
   * validation) into toYear at the chosen levelId. Upserts the decision.
   */
  async decide(scope, { studentId, fromYearId, toYearId, decision, levelId }, userId) {
    if (![EOY_DECISION.PASSED, EOY_DECISION.REPEAT].includes(decision)) {
      throw new BadRequestError('Décision invalide pour cette action');
    }
    await assertYear(scope, fromYearId);
    await assertYear(scope, toYearId);
    const student = await assertStudent(scope, studentId);
    const level = await prisma.level.findUnique({ where: { id: levelId } });
    if (!level) throw new BadRequestError('Le niveau cible est requis');

    // Block if already departed or already has a réinscription for toYear.
    const existing = await prisma.endOfYearDecision.findUnique({
      where: { studentId_fromYearId: { studentId, fromYearId } },
    });
    if (existing?.decision === EOY_DECISION.DEPARTED) {
      throw new ConflictError("L'élève est marqué comme départ ; annulez d'abord le départ");
    }
    const dup = await prisma.inscription.findFirst({
      where: { academicYearId: toYearId, studentId },
      select: { id: true },
    });

    return prisma.$transaction(async (tx) => {
      // Reuse the existing réinscription if one exists, else create it.
      let inscriptionId = dup?.id ?? null;
      if (!inscriptionId) {
        const ins = await tx.inscription.create({
          data: {
            schoolId: scope,
            academicYearId: toYearId,
            levelId,
            type: INSCRIPTION_TYPE.REINSCRIPTION,
            studentId,
            firstName: student.firstName,
            lastName: student.lastName,
            dateOfBirth: student.dateOfBirth,
            gender: student.gender,
            masarCode: student.masarCode,
            status: INSCRIPTION_STATUS.PENDING,
          },
        });
        inscriptionId = ins.id;
      }

      return tx.endOfYearDecision.upsert({
        where: { studentId_fromYearId: { studentId, fromYearId } },
        update: { decision, toYearId, inscriptionId, motif: null, decidedAt: new Date() },
        create: {
          schoolId: scope, studentId, fromYearId, toYearId,
          decision, inscriptionId, decidedAt: new Date(),
        },
      });
    });
  },

  /**
   * Start (or fetch) the DÉPART workflow for a student: marks the decision
   * 'departed' and seeds the exit-documents checklist from the école's "sortie"
   * document types. Does NOT archive yet — that happens after docs are handed over.
   */
  async startDepart(scope, { studentId, fromYearId, motif }) {
    await assertYear(scope, fromYearId);
    await assertStudent(scope, studentId);

    const exitTypes = await prisma.documentType.findMany({
      where: { schoolId: scope, category: 'sortie', isActive: true },
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      select: { id: true },
    });

    return prisma.$transaction(async (tx) => {
      const decision = await tx.endOfYearDecision.upsert({
        where: { studentId_fromYearId: { studentId, fromYearId } },
        update: { decision: EOY_DECISION.DEPARTED, motif: motif ?? null, toYearId: null, inscriptionId: null, decidedAt: new Date() },
        create: { schoolId: scope, studentId, fromYearId, decision: EOY_DECISION.DEPARTED, motif: motif ?? null, decidedAt: new Date() },
      });
      // Seed checklist rows (idempotent).
      for (const t of exitTypes) {
        await tx.studentExitDocument.upsert({
          where: { decisionId_documentTypeId: { decisionId: decision.id, documentTypeId: t.id } },
          update: {},
          create: { decisionId: decision.id, documentTypeId: t.id },
        });
      }
      return decision;
    });
  },

  /** The exit-document checklist for a départ decision. */
  async departChecklist(scope, decisionId) {
    const decision = await this.getDecision(scope, decisionId);
    const [types, docs] = await Promise.all([
      prisma.documentType.findMany({
        where: { schoolId: scope, category: 'sortie', isActive: true },
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      }),
      prisma.studentExitDocument.findMany({ where: { decisionId } }),
    ]);
    const byType = new Map(docs.map((d) => [d.documentTypeId, d]));
    return types.map((t) => {
      const d = byType.get(t.id);
      return { documentTypeId: t.id, name: t.name, handedOver: d?.handedOver ?? false, id: d?.id ?? null };
    });
  },

  /** Toggle one exit document as handed-over. */
  async setExitDoc(scope, decisionId, documentTypeId, handedOver) {
    const decision = await this.getDecision(scope, decisionId);
    const type = await prisma.documentType.findUnique({ where: { id: documentTypeId } });
    if (!type || type.schoolId !== scope) throw new BadRequestError("Type de document introuvable");
    return prisma.studentExitDocument.upsert({
      where: { decisionId_documentTypeId: { decisionId: decision.id, documentTypeId } },
      update: { handedOver, handedAt: handedOver ? new Date() : null },
      create: { decisionId: decision.id, documentTypeId, handedOver, handedAt: handedOver ? new Date() : null },
    });
  },

  /**
   * Finalize the départ: archive the student (motif "Départ …"). Allowed once the
   * REQUIRED exit documents are handed over (soft — only required ones gate it).
   */
  async confirmDepart(scope, decisionId) {
    const decision = await this.getDecision(scope, decisionId);
    if (decision.decision !== EOY_DECISION.DEPARTED) {
      throw new ConflictError("Cette décision n'est pas un départ");
    }

    // Required exit docs must be handed over.
    const requiredTypes = await prisma.documentType.findMany({
      where: { schoolId: scope, category: 'sortie', isActive: true, required: true },
      select: { id: true },
    });
    if (requiredTypes.length) {
      const handed = await prisma.studentExitDocument.findMany({
        where: { decisionId, handedOver: true },
        select: { documentTypeId: true },
      });
      const handedSet = new Set(handed.map((h) => h.documentTypeId));
      const missing = requiredTypes.filter((t) => !handedSet.has(t.id));
      if (missing.length) {
        throw new ConflictError(`${missing.length} document(s) de sortie obligatoire(s) non remis`);
      }
    }

    await prisma.student.update({
      where: { id: decision.studentId },
      data: {
        status: STUDENT_STATUS.ARCHIVED,
        archiveReason: decision.motif ? `Départ — ${decision.motif}` : 'Départ fin d’année',
        archivedAt: new Date(),
      },
    });
    return { archived: true };
  },

  /** Reset a decision back to pending (un-decide). Removes the réinscription if any. */
  async reset(scope, decisionId) {
    const decision = await this.getDecision(scope, decisionId);
    return prisma.$transaction(async (tx) => {
      // If it produced a still-pending réinscription, drop it.
      if (decision.inscriptionId) {
        const ins = await tx.inscription.findUnique({ where: { id: decision.inscriptionId } });
        if (ins && ins.status === INSCRIPTION_STATUS.PENDING) {
          await tx.inscription.delete({ where: { id: ins.id } });
        }
      }
      return tx.endOfYearDecision.update({
        where: { id: decisionId },
        data: { decision: EOY_DECISION.PENDING, toYearId: null, inscriptionId: null, motif: null, decidedAt: null },
      });
    });
  },

  async getDecision(scope, id) {
    const d = await prisma.endOfYearDecision.findUnique({ where: { id } });
    if (!d) throw new NotFoundError('Décision introuvable');
    if (d.schoolId !== scope) throw new ForbiddenError('Décision appartient à un autre établissement');
    return d;
  },
};

/* ----------------------------------------------------------------- helpers -- */

function buildNextLevelMap(levels) {
  const sorted = [...levels].sort((a, b) => a.order - b.order);
  const byOrder = new Map();
  for (let i = 0; i < sorted.length - 1; i++) byOrder.set(sorted[i].id, sorted[i + 1].id);
  const map = new Map();
  for (const l of levels) map.set(l.id, l.nextLevelId ?? byOrder.get(l.id) ?? null);
  return map;
}

async function assertYear(scope, yearId) {
  const y = await prisma.academicYear.findUnique({ where: { id: yearId } });
  if (!y) throw new NotFoundError('Année scolaire introuvable');
  if (y.schoolId !== scope) throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
  return y;
}

async function assertStudent(scope, studentId) {
  const s = await prisma.student.findUnique({ where: { id: studentId } });
  if (!s) throw new NotFoundError('Élève introuvable');
  if (s.schoolId !== scope) throw new ForbiddenError("L'élève appartient à un autre établissement");
  return s;
}
