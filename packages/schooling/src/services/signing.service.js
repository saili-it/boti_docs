import { prisma, NotFoundError, ConflictError, assertYearWritable } from '@boti/core';
import { billingService, FACTURE_STATUS, FACTURE_INCLUDE } from '@boti/finance';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';
import { ENROLLMENT_STATUS } from '../schemas/enrollment.schema.js';
import { nextSequence } from './sequence.service.js';

/** Round to 2 decimals to avoid float drift when comparing balances. */
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const signingService = {
  /**
   * SIGN — the terminal step of the inscription workflow. Only allowed once the
   * facture is fully paid. In one transaction it: marks the facture signed,
   * issues a Receipt (Reçu), creates the Student from the inscription's "infos
   * personnel" + a niveau-level Enrollment, links them to the inscription, and
   * marks the inscription completed. This is where the élève is created
   * automatically in the DB.
   */
  async sign(scope, factureId) {
    const facture = await billingService.getFacture(scope, factureId);
    if (facture.status === FACTURE_STATUS.SIGNED) {
      throw new ConflictError('La facture est déjà signée');
    }
    if (round2(facture.paidAmount) < round2(facture.totalAmount)) {
      throw new ConflictError(
        `La facture n'est pas entièrement payée (${facture.paidAmount}/${facture.totalAmount})`
      );
    }

    const ins = await prisma.inscription.findUnique({ where: { id: facture.inscriptionId } });
    if (!ins) throw new NotFoundError('Inscription pour cette facture introuvable');
    await assertYearWritable(ins.academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      // 1. Sign the facture.
      await tx.facture.update({
        where: { id: factureId },
        data: { status: FACTURE_STATUS.SIGNED, signedAt: new Date() },
      });

      // 2. Issue the Reçu.
      const number = await nextSequence(tx, scope, 'RECEIPT');
      await tx.receipt.create({
        data: { schoolId: scope, factureId, number, amount: facture.totalAmount },
      });

      // 3. Create the élève (unless a réinscription, where the student exists).
      let studentId = ins.studentId;
      if (ins.type !== INSCRIPTION_TYPE.REINSCRIPTION && !studentId) {
        // Convert the prospect (lead) into a real Parent (client) if the
        // inscription came from one — reusing the same Parent across siblings.
        const parentId = await resolveParentFromProspect(tx, scope, ins.prospectId);

        const student = await tx.student.create({
          data: {
            schoolId: scope,
            parentId,
            firstName: ins.firstName,
            lastName: ins.lastName,
            dateOfBirth: ins.dateOfBirth,
            gender: ins.gender,
            masarCode: ins.masarCode,
          },
        });
        studentId = student.id;

        // Create the PRIMARY tuteur link for the new élève, reusing the same
        // Parent resolved from the prospect. This is what makes the fiche's
        // "Parents / Tuteurs" + "Fratrie" show data (both read student_guardians),
        // and siblings sharing this Parent connect automatically. Idempotent on
        // the (studentId, parentId) unique. Skipped when there was no prospect.
        if (parentId) {
          const relationship = ins.guardianRelationship ?? 'tuteur';
          await tx.studentGuardian.upsert({
            where: { studentId_parentId: { studentId, parentId } },
            create: { studentId, parentId, relationship, isPrimary: true },
            update: {},
          });
        }
      }

      // 4. Enroll into the niveau (classId NULL — affectation is a later step).
      const enrollment = await tx.enrollment.create({
        data: {
          schoolId: scope,
          studentId,
          levelId: ins.levelId,
          academicYearId: ins.academicYearId,
          classId: null,
          status: ENROLLMENT_STATUS.ACTIVE,
        },
      });

      // 5. Link + complete the inscription.
      await tx.inscription.update({
        where: { id: ins.id },
        data: {
          status: INSCRIPTION_STATUS.COMPLETED,
          studentId,
          enrollmentId: enrollment.id,
        },
      });

      return tx.facture.findUnique({ where: { id: factureId }, include: FACTURE_INCLUDE });
    });
  },
};

/**
 * Turn a Prospect (lead) into a real Parent (client) the first time one of its
 * inscriptions completes. Idempotent: if the prospect already has a Parent, that
 * one is reused (so siblings share a single Parent). Returns the parentId, or
 * null when the inscription has no prospect. Runs inside the sign() transaction.
 */
async function resolveParentFromProspect(tx, scope, prospectId) {
  if (!prospectId) return null;
  const prospect = await tx.prospect.findUnique({ where: { id: prospectId } });
  if (!prospect || prospect.schoolId !== scope) return null;
  if (prospect.parentId) return prospect.parentId;

  const parent = await tx.parent.create({
    data: {
      schoolId: scope,
      firstName: prospect.firstName,
      lastName: prospect.lastName,
      phone: prospect.phone,
      email: prospect.email,
      address: prospect.address,
    },
  });
  await tx.prospect.update({ where: { id: prospectId }, data: { parentId: parent.id } });
  return parent.id;
}
