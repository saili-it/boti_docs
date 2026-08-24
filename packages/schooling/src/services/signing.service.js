import { prisma, NotFoundError, ConflictError, assertYearWritable } from '@boti/core';
import { billingService, FACTURE_STATUS, FACTURE_INCLUDE } from '@boti/finance';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';
import { ENROLLMENT_STATUS } from '../schemas/enrollment.schema.js';
import { nextSequence } from './sequence.service.js';

/** Round to 2 decimals to avoid float drift when comparing balances. */
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const signingService = {
  /**
   * SIGN — the terminal step of the inscription workflow. In one transaction it:
   * marks the facture signed, issues a Receipt (Reçu), creates the Student from
   * the inscription's "infos personnel" + a niveau-level Enrollment, links them
   * to the inscription, and marks the inscription completed. This is where the
   * élève is created automatically in the DB.
   *
   * Signing does NOT require the facture to be fully paid: a parent may pay any
   * amount and the élève is still created and enrolled. The remaining balance
   * stays visible on the facture, and the monthly scolarité runs on its own
   * échéancier. The reçu is issued for the amount ACTUALLY received, not for the
   * facture total — a reçu must never claim money the école did not take.
   */
  async sign(scope, factureId) {
    const facture = await billingService.getFacture(scope, factureId);
    if (facture.status === FACTURE_STATUS.SIGNED) {
      throw new ConflictError('La facture est déjà signée');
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

      // 2. Issue the Reçu — for what was actually received, which may be less
      // than the facture total when the parent is still paying it off.
      const number = await nextSequence(tx, scope, 'RECEIPT');
      await tx.receipt.create({
        data: { schoolId: scope, factureId, number, amount: round2(facture.paidAmount) },
      });

      // 3. Create the élève (unless a réinscription, where the student exists).
      let studentId = ins.studentId;
      if (ins.type !== INSCRIPTION_TYPE.REINSCRIPTION && !studentId) {
        // Convert the prospect (lead) into a real Parent (client) if the
        // inscription came from one — reusing the same Parent across siblings.
        const parentId = await resolveParentFromProspect(tx, scope, ins.prospectId);

        // TOUTE l'identité recueillie sur le dossier suit l'élève.
        //
        // Cinq champs seulement passaient ici. Le reste — les noms en arabe, le
        // lieu de naissance, l'adresse, les dates, et surtout l'ANCIEN
        // ÉTABLISSEMENT — restait sur l'inscription : la fiche du nouvel élève
        // s'ouvrait vide sur des cases que la famille avait pourtant remplies,
        // et l'on ressaisissait à la main ce que le dossier savait déjà.
        // La provenance compte doublement depuis que le certificat de radiation
        // n'est réclamé qu'à ceux qui viennent d'ailleurs : perdue, l'exigence
        // se relâchait toute seule au moment de la signature.
        const student = await tx.student.create({
          data: {
            schoolId: scope,
            parentId,
            firstName: ins.firstName,
            lastName: ins.lastName,
            firstNameAr: ins.firstNameAr,
            lastNameAr: ins.lastNameAr,
            dateOfBirth: ins.dateOfBirth,
            birthPlace: ins.birthPlace,
            gender: ins.gender,
            masarCode: ins.masarCode,
            address: ins.address,
            previousSchool: ins.previousSchool,
            inscriptionDate: ins.inscriptionDate,
            entryDate: ins.entryDate,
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
