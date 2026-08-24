import { prisma, NotFoundError, ForbiddenError, BadRequestError, ConflictError } from '@boti/core';
import { testAttemptService } from './test-attempt.service.js';
import { resolveServiceSelection } from './inscription.service.js';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';

const LIST_INCLUDE = {
  parent: { select: { id: true } },
  // Students + their niveau for the CRM row chips ("ENFANTS").
  students: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      // Set once the student has been sent to finance — what the family's
      // status is derived from (see familyStatus).
      inscriptionId: true,
      level: { select: { id: true, labelFr: true } },
    },
  },
  _count: { select: { students: true, inscriptions: true } },
};

/** The states a family file can be in, derived from its students. */
export const PROSPECT_STATUS = Object.freeze({
  NOUVEAU: 'nouveau',
  PARTIEL: 'partiel',
  CONVERTI: 'converti',
});

/**
 * Where a family stands, computed from its children rather than stored.
 *
 * It used to be a column flipped to "converti" by "Valider tous". That was true
 * only until the next child was added: a family converted last week and given a
 * new élève today still read "Converti" while that élève had never been sent to
 * finance. A stored flag cannot survive the file growing.
 *
 *   nouveau  — no student converted yet
 *   partiel  — some converted, at least one still waiting
 *   converti — every student has an inscription
 *
 * A file with no students at all is "nouveau": there is nothing to convert yet.
 */
export function familyStatus(students = []) {
  if (!students.length) return PROSPECT_STATUS.NOUVEAU;
  const converted = students.filter((s) => s.inscriptionId ?? s.inscription).length;
  if (converted === 0) return PROSPECT_STATUS.NOUVEAU;
  return converted === students.length ? PROSPECT_STATUS.CONVERTI : PROSPECT_STATUS.PARTIEL;
}

/** Attach the derived status to a prospect row (or null). */
const withStatus = (p) => (p ? { ...p, status: familyStatus(p.students) } : p);

// The fiche: parent + all students with their niveau/année, admission decision
// and admission test attempt (score/status), plus the finance-visible note.
const FICHE_INCLUDE = {
  parent: { select: { id: true } },
  students: {
    orderBy: { createdAt: 'asc' },
    include: {
      level: { select: { id: true, labelFr: true, cycle: true } },
      academicYear: { select: { id: true, label: true } },
      testAttempts: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, token: true, status: true, score: true, maxScore: true,
          scorePercent: true, submittedAt: true,
        },
      },
      inscription: { select: { id: true, status: true } },
    },
  },
};

const ADMISSION = { PENDING: 'pending', ADMIS: 'admis', NON_ADMIS: 'non_admis' };

/**
 * Prospects — the FAMILY ADMISSION FILE: a parent + one or more students, each
 * with their desired niveau/année, an admission test (attached here, at the
 * prospect stage) and an admission decision. The secretary can leave a note that
 * finance reads. "Valider tous" converts the file to finance (an Inscription per
 * student). Scoped to the active établissement.
 */
export const prospectService = {
  async list(scope, { source, status, q, view = 'active' } = {}) {
    const rows = await prisma.prospect.findMany({
      where: {
        schoolId: scope,
        // Archived files are hidden from the CRM unless explicitly asked for.
        ...(view === 'archived' ? { archivedAt: { not: null } } : { archivedAt: null }),
        ...(source ? { source } : {}),
        ...(q
          ? {
              OR: [
                { firstName: { contains: q, mode: 'insensitive' } },
                { lastName: { contains: q, mode: 'insensitive' } },
                { phone: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      include: LIST_INCLUDE,
    });
    // The status is derived from the students, so it is filtered here rather
    // than in SQL — there is no column to filter on.
    const withStatuses = rows.map(withStatus);
    return status ? withStatuses.filter((p) => p.status === status) : withStatuses;
  },

  /** The full fiche (parent + students + tests + note). */
  async getById(scope, id) {
    const prospect = await prisma.prospect.findUnique({ where: { id }, include: FICHE_INCLUDE });
    if (!prospect) throw new NotFoundError('Prospect introuvable');
    if (prospect.schoolId !== scope) {
      throw new ForbiddenError('Prospect appartient à un autre établissement');
    }
    await annotateTestAvailability(scope, prospect.students);
    return withStatus(prospect);
  },

  /**
   * Attach the niveau's admission test to a student that doesn't have one yet.
   *
   * A test is normally auto-attached at prospect creation, but only if the niveau
   * ALREADY had an active template. When the test is created afterwards (the
   * common case: the secretary hits "aucun test pour ce niveau", the direction
   * then builds it), nothing ever revisits the student. This is the catch-up.
   */
  async assignTest(scope, id, prospectStudentId) {
    const prospect = await this.getById(scope, id);
    const student = prospect.students.find((s) => s.id === prospectStudentId);
    if (!student) throw new NotFoundError('Élève du prospect introuvable');
    if (student.testAttempts?.length) {
      throw new ConflictError('Cet élève a déjà un test d’admission');
    }
    const attempt = await testAttemptService.createForProspectStudent(
      scope, student.id, student.levelId
    );
    if (!attempt) {
      throw new BadRequestError(
        `Aucun test actif pour le niveau ${student.level?.labelFr ?? ''}`.trim()
      );
    }
    return this.getById(scope, id);
  },

  /**
   * Create a family file: the parent + its students. Each student's niveau/année
   * must belong to the école; if the niveau has an active test template, an
   * admission test is auto-attached to the student.
   */
  async create(scope, data) {
    const { students = [], parentProspectId, ...parent } = data;
    if (!students.length) throw new BadRequestError('Au moins un élève est requis');
    for (const s of students) await assertLevelYear(scope, s.levelId, s.academicYearId);

    /**
     * Reusing an existing parent adds the children to THAT family file — it does
     * not open a second one.
     *
     * This used to copy the parent's coordinates onto a brand-new Prospect and
     * merely point both rows at a shared Parent. The picker then listed the same
     * family twice ("assouli mohamed · 1 élève" and "assouli mohamed · 2 élèves"),
     * their children split across two files, and every later pick made another.
     * Choosing an existing parent means "these are also their children".
     */
    let existing = null;
    let sharedParentId = null;
    if (parentProspectId) {
      existing = await prisma.prospect.findUnique({ where: { id: parentProspectId } });
      if (!existing) throw new BadRequestError('Parent existant introuvable');
      if (existing.schoolId !== scope) {
        throw new ForbiddenError('Parent appartient à un autre établissement');
      }
      // Adding children to an archived file would file them out of sight.
      if (existing.archivedAt) {
        throw new BadRequestError('Ce parent est archivé — restaurez sa fiche avant d’y ajouter un élève');
      }
      sharedParentId = await ensureParentForProspect(scope, existing);
    }

    const prospect = await prisma.$transaction(async (tx) => {
      const p = existing
        ? await tx.prospect.update({
            where: { id: existing.id },
            data: {
              // Keep the file's own identity and coordinates; only make sure it
              // carries the shared Parent, and append the note rather than
              // overwrite what the secretary already wrote there.
              parentId: existing.parentId ?? sharedParentId,
              ...(parent.note?.trim()
                ? {
                    note: [existing.note, parent.note.trim()].filter(Boolean).join('\n'),
                  }
                : {}),
            },
          })
        : await tx.prospect.create({
            data: {
              ...normalize(parent),
              schoolId: scope,
              parentId: sharedParentId,
            },
          });
      for (const s of students) {
        const ps = await tx.prospectStudent.create({
          data: {
            prospectId: p.id,
            firstName: s.firstName,
            lastName: s.lastName,
            firstNameAr: s.firstNameAr ?? null,
            lastNameAr: s.lastNameAr ?? null,
            gender: s.gender ?? null,
            dateOfBirth: s.dateOfBirth ?? null,
            birthPlace: s.birthPlace ?? null,
            masarCode: s.masarCode ?? null,
            previousSchool: s.previousSchool ?? null,
            academicYearId: s.academicYearId,
            levelId: s.levelId,
          },
        });
        await testAttemptService.createForProspectStudent(scope, ps.id, s.levelId, tx);
      }
      return p;
    });
    return this.getById(scope, prospect.id);
  },

  /** Update the parent info + the finance-visible note. */
  async update(scope, id, data) {
    await this.getById(scope, id);
    return prisma.prospect.update({
      where: { id },
      data: normalize(data),
      include: FICHE_INCLUDE,
    });
  },

  /** Set the finance-visible secretary note. */
  async setNote(scope, id, note) {
    await this.getById(scope, id);
    return prisma.prospect.update({
      where: { id },
      data: { note: note?.trim() || null },
      include: FICHE_INCLUDE,
    });
  },

  /** Admission decision on one student's test: admis / non_admis / pending. */
  async setAdmission(scope, id, prospectStudentId, admissionResult) {
    const prospect = await this.getById(scope, id);
    const student = prospect.students.find((s) => s.id === prospectStudentId);
    if (!student) throw new NotFoundError('Élève du prospect introuvable');
    if (!Object.values(ADMISSION).includes(admissionResult)) {
      throw new BadRequestError('Décision invalide');
    }
    await prisma.prospectStudent.update({
      where: { id: prospectStudentId },
      data: { admissionResult },
    });
    return this.getById(scope, id);
  },

  /**
   * "Valider tous" — convert the family file to finance: create an Inscription
   * for every student not rejected (non_admis), carrying the admission decision.
   * Marks the prospect "converti". Idempotent: already-converted students skip.
   */
  async validateAll(scope, id) {
    const prospect = await this.getById(scope, id);
    // Send EVERY not-yet-converted student to finance (including non_admis — the
    // decision is carried onto the inscription for finance's information).
    const toConvert = prospect.students.filter((s) => !s.inscription);
    if (!toConvert.length) {
      throw new ConflictError('Aucun élève à convertir (déjà tous convertis)');
    }

    const contactName = `${prospect.lastName} ${prospect.firstName}`.trim();
    await prisma.$transaction(async (tx) => {
      for (const s of toConvert) {
        const inscription = await tx.inscription.create({
          data: {
            schoolId: scope,
            academicYearId: s.academicYearId,
            levelId: s.levelId,
            type: INSCRIPTION_TYPE.NEW,
            status: INSCRIPTION_STATUS.PENDING,
            firstName: s.firstName,
            lastName: s.lastName,
            // Le prénom arabe manquait ici alors que le nom passait : saisi au
            // dossier de famille, il disparaissait à la conversion et l'élève
            // naissait avec un demi-nom arabe.
            firstNameAr: s.firstNameAr ?? null,
            lastNameAr: s.lastNameAr ?? null,
            dateOfBirth: s.dateOfBirth ?? null,
            birthPlace: s.birthPlace ?? null,
            gender: s.gender ?? null,
            masarCode: s.masarCode ?? null,
            // La provenance suit le dossier : c'est elle que la liste des pièces
            // interroge pour savoir si le certificat de radiation est exigible.
            previousSchool: s.previousSchool ?? null,
            admissionResult: s.admissionResult === ADMISSION.PENDING ? null : s.admissionResult,
            prospectId: prospect.id,
            contactName,
            contactPhone: prospect.phone ?? null,
            contactEmail: prospect.email ?? null,
          },
        });
        // LE PANIER DU NIVEAU VISÉ.
        //
        // Sans ces lignes, le dossier arrivait à la finance VIDE et la facture
        // générée valait 0 DH — sans que rien ne le signale, puisqu'une facture
        // à zéro est une facture valide. Exactement le trou déjà corrigé sur
        // les réinscriptions de fin d'année : deux chemins mènent à une
        // inscription, et un seul remplissait le panier.
        //
        // Les OBLIGATOIRES seulement : cantine et transport sont un choix de la
        // famille, que la finance ajoutera en validant. Les inventer ici les
        // facturerait à qui n'en veut pas.
        const lignes = await resolveServiceSelection(scope, s.levelId, [], tx);
        if (lignes.length) {
          await tx.inscriptionService.createMany({
            data: lignes.map((l) => ({
              inscriptionId: inscription.id,
              serviceId: l.serviceId,
              obligatoire: l.obligatoire,
            })),
          });
        }

        await tx.prospectStudent.update({
          where: { id: s.id },
          data: { inscriptionId: inscription.id },
        });
      }
      // No family-level flag to set: the status IS the state of the students,
      // computed on read (see familyStatus). Stamping "converti" here is what
      // made a family look converted after a new élève was added to it.
    });
    return this.getById(scope, id);
  },

  /**
   * Archive a family file (soft, reversible) with a motif — the lead that went
   * nowhere, the family that left. It drops out of the CRM list but keeps its
   * students, tests and inscriptions.
   */
  async archive(scope, id, reason) {
    const prospect = await this.getById(scope, id);
    if (prospect.archivedAt) throw new BadRequestError('Ce prospect est déjà archivé');
    await prisma.prospect.update({
      where: { id },
      data: { archivedAt: new Date(), archiveReason: reason ?? null },
    });
    return this.getById(scope, id);
  },

  /** Restore an archived family file back to the active CRM list. */
  async restore(scope, id) {
    const prospect = await this.getById(scope, id);
    if (!prospect.archivedAt) throw new BadRequestError("Ce prospect n'est pas archivé");
    await prisma.prospect.update({
      where: { id },
      data: { archivedAt: null, archiveReason: null },
    });
    return this.getById(scope, id);
  },

  /**
   * Hard delete — removes the family file and its students permanently (the
   * students cascade). BLOCKED once any child has been sent to finance: the
   * delete would detach (SetNull) the inscriptions carrying the factures/reçus.
   * Archive is the right path for a real family. `reason` is for the audit log.
   */
  async remove(scope, id, reason) {
    const prospect = await this.getById(scope, id);
    const converted = prospect.students.filter((s) => s.inscription).length;
    if (converted > 0) {
      throw new ConflictError(
        `Impossible de supprimer définitivement ce prospect : ${converted} élève(s) ont déjà été envoyés à la finance. ` +
          `Archivez-le plutôt pour conserver son historique (inscriptions, factures, reçus).`
      );
    }
    // Audit line (the row is about to be physically removed).
    console.info(
      `[prospect:delete] ${prospect.lastName} ${prospect.firstName} (${id}) dans l'école ${scope} — motif: ${reason ?? '—'}`
    );
    await prisma.prospect.delete({ where: { id } });
  },
};

/**
 * Stamp `testAvailable` on each student: does their niveau have an active test
 * template RIGHT NOW? Lets the fiche tell "ce niveau n'a pas de test" apart from
 * "un test existe désormais, mais cet élève n'en a pas encore" — the second is
 * fixable in one click (assignTest), the first is not.
 *
 * One query for all the niveaux on the fiche, not one per student.
 */
async function annotateTestAvailability(scope, students = []) {
  const levelIds = [...new Set(students.map((s) => s.levelId).filter(Boolean))];
  if (!levelIds.length) return;
  const templates = await prisma.testTemplate.findMany({
    where: { schoolId: scope, levelId: { in: levelIds }, isActive: true },
    select: { levelId: true },
  });
  const withTest = new Set(templates.map((t) => t.levelId));
  for (const s of students) s.testAvailable = withTest.has(s.levelId);
}

/** The niveau + année must exist and belong to the école. */
async function assertLevelYear(scope, levelId, academicYearId) {
  if (!levelId || !academicYearId) throw new BadRequestError('Niveau et année requis pour chaque élève');
  const [level, year] = await Promise.all([
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
  if (!year || year.schoolId !== scope) {
    throw new BadRequestError("L'année scolaire n'appartient pas à cet établissement");
  }
}

/** Normalise empty strings to null for the optional fields. */
function normalize(data) {
  const out = { ...data };
  for (const k of ['phone', 'email', 'address', 'sourceDetail', 'note']) {
    if (out[k] === '') out[k] = null;
  }
  return out;
}

/**
 * Ensure a prospect has a real Parent client to share across its family files.
 * Reuses the prospect's existing parentId when set; otherwise materialises a
 * Parent from its coordinates and stamps it back onto the source prospect. Returns
 * the shared parentId.
 */
async function ensureParentForProspect(scope, prospect) {
  if (prospect.parentId) return prospect.parentId;
  const parent = await prisma.parent.create({
    data: {
      schoolId: scope,
      firstName: prospect.firstName,
      lastName: prospect.lastName,
      phone: prospect.phone,
      email: prospect.email,
      address: prospect.address,
    },
  });
  await prisma.prospect.update({ where: { id: prospect.id }, data: { parentId: parent.id } });
  return parent.id;
}
