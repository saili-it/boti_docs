import { randomBytes } from 'node:crypto';
import { prisma, NotFoundError, ConflictError } from '@boti/core';

/**
 * Test attempts — the applicant's run at a niveau's quiz. An attempt is created
 * automatically when an inscription is saved and taken via a public tokenised
 * link. Auto-graded on submit.
 *
 * DEUX conditions, et non une seule :
 *   1. le NIVEAU exige un test (`admissionTestRequired`, réglé sur l'écran
 *      Niveaux — c'est là que l'école décide) ;
 *   2. un modèle ACTIF existe pour ce niveau.
 *
 * La première manquait. Le drapeau était enregistré, édité à l'écran, validé
 * par le schéma — et lu par personne : l'attribution ne regardait que
 * l'existence d'un modèle. Éteindre « Test obligatoire » sur un niveau qui a un
 * modèle ne changeait donc RIEN, et l'écran mentait sans le dire. Un réglage
 * qui ne règle rien est pire qu'absent : on le coche en croyant avoir décidé.
 */
export const testAttemptService = {
  /**
   * Create an attempt for an inscription against its niveau's active template.
   * Returns the attempt (with token), or null quand le niveau n'exige pas de
   * test ou n'en a aucun de configuré. Safe to pass a transaction client.
   * Idempotent per (inscription) is NOT enforced here — callers create one at
   * inscription time (or on retest).
   */
  async createForInscription(scope, inscriptionId, levelId, client = prisma) {
    const template = await modeleExigible(scope, levelId, client);
    if (!template) return null;

    return client.testAttempt.create({
      data: {
        inscriptionId,
        templateId: template.id,
        token: generateToken(),
        status: 'pending',
      },
    });
  },

  /** Attach an admission test to a prospect student (front-door flow). */
  async createForProspectStudent(scope, prospectStudentId, levelId, client = prisma) {
    const template = await modeleExigible(scope, levelId, client);
    if (!template) return null;

    return client.testAttempt.create({
      data: {
        prospectStudentId,
        templateId: template.id,
        token: generateToken(),
        status: 'pending',
      },
    });
  },

  /**
   * PUBLIC: fetch an attempt by its token for the applicant to take. Strips the
   * correct-answer flags (never leak them to the client). Throws if already
   * submitted.
   */
  async getByToken(token) {
    const attempt = await prisma.testAttempt.findUnique({
      where: { token },
      include: {
        inscription: { select: { firstName: true, lastName: true } },
        prospectStudent: { select: { firstName: true, lastName: true } },
        template: {
          include: {
            level: { select: { labelFr: true } },
            questions: {
              orderBy: { order: 'asc' },
              include: { options: { orderBy: { order: 'asc' } } },
            },
          },
        },
      },
    });
    if (!attempt) throw new NotFoundError('Test introuvable');

    // The applicant is a prospect student (new front-door) or an inscription.
    const who = attempt.prospectStudent ?? attempt.inscription;

    return {
      token: attempt.token,
      status: attempt.status,
      submittedAt: attempt.submittedAt,
      applicant: who ? `${who.firstName} ${who.lastName}`.trim() : null,
      title: attempt.template.title,
      level: attempt.template.level?.labelFr ?? null,
      // Questions WITHOUT isCorrect — the public client must not see the key.
      questions: attempt.template.questions.map((q) => ({
        id: q.id,
        text: q.text,
        note: q.note,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      })),
    };
  },

  /**
   * PUBLIC: submit answers for an attempt. Auto-grades (full points per question
   * only if the selected option set EXACTLY matches the correct set), stores the
   * answers + per-question awarded points, and locks the attempt. One submission.
   * Returns only a minimal confirmation (no score — score is staff-only).
   */
  async submit(token, answersInput) {
    const attempt = await prisma.testAttempt.findUnique({
      where: { token },
      include: {
        template: {
          include: { questions: { include: { options: true } } },
        },
      },
    });
    if (!attempt) throw new NotFoundError('Test introuvable');
    if (attempt.status === 'submitted') {
      throw new ConflictError('Ce test a déjà été soumis');
    }

    const byQuestion = new Map(attempt.template.questions.map((q) => [q.id, q]));
    const submitted = new Map(answersInput.map((a) => [a.questionId, a.selectedOptionIds]));

    let score = 0;
    let maxScore = 0;
    const answerRows = [];

    for (const q of attempt.template.questions) {
      maxScore += q.points;
      const correctIds = new Set(q.options.filter((o) => o.isCorrect).map((o) => o.id));
      const validOptionIds = new Set(q.options.map((o) => o.id));
      // Keep only ids that actually belong to this question.
      const chosen = new Set(
        (submitted.get(q.id) ?? []).filter((id) => validOptionIds.has(id))
      );
      const exact =
        chosen.size === correctIds.size && [...chosen].every((id) => correctIds.has(id));
      const awarded = exact ? q.points : 0;
      score += awarded;
      answerRows.push({
        questionId: q.id,
        selectedOptionIds: [...chosen],
        awardedPoints: awarded,
      });
    }

    const scorePercent = maxScore > 0 ? Math.round((score / maxScore) * 10000) / 100 : 0;

    await prisma.$transaction(async (tx) => {
      await tx.testAnswer.createMany({
        data: answerRows.map((r) => ({ ...r, attemptId: attempt.id })),
      });
      await tx.testAttempt.update({
        where: { id: attempt.id },
        data: { status: 'submitted', score, maxScore, scorePercent, submittedAt: new Date() },
      });
    });

    // Deliberately minimal — the applicant sees only a thank-you.
    return { ok: true };
  },

  /** Staff view of an attempt with the score + graded answers (authenticated). */
  async getForStaff(scope, attemptId) {
    const attempt = await prisma.testAttempt.findUnique({
      where: { id: attemptId },
      include: {
        inscription: { select: { id: true, schoolId: true, firstName: true, lastName: true } },
        template: {
          include: {
            questions: { orderBy: { order: 'asc' }, include: { options: true } },
          },
        },
        answers: true,
      },
    });
    if (!attempt) throw new NotFoundError('Tentative introuvable');
    if (attempt.inscription?.schoolId !== scope) {
      throw new NotFoundError('Tentative introuvable');
    }
    return attempt;
  },
};

/** A URL-safe secret for the public link. */
/**
 * Le modèle de test à faire passer pour ce niveau — ou `null`.
 *
 * L'ORDRE DES DEUX CONDITIONS COMPTE POUR CE QU'IL SIGNIFIE : on demande
 * d'abord au NIVEAU s'il exige un test. Un niveau qui n'en exige pas n'en fait
 * pas passer, même si un modèle traîne, actif, hérité d'une année précédente.
 * C'est l'écran Niveaux qui décide, comme l'école l'a voulu — la présence d'un
 * modèle n'est plus une décision déguisée.
 */
async function modeleExigible(scope, levelId, client = prisma) {
  const niveau = await client.level.findUnique({
    where: { id: levelId },
    select: { admissionTestRequired: true },
  });
  if (!niveau?.admissionTestRequired) return null;

  return client.testTemplate.findFirst({
    where: { schoolId: scope, levelId, isActive: true },
    select: { id: true },
  });
}

function generateToken() {
  return randomBytes(24).toString('base64url');
}
