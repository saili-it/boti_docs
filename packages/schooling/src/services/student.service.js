import {
  prisma,
  NotFoundError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
  assertYearWritable,
} from '@boti/core';
import { perimetreVide } from '@boti/core/perimetre';
import { contexteDuDossier, piecesExigees } from '@boti/core/documents';
import { STUDENT_STATUS } from '../schemas/student.schema.js';
import { ENROLLMENT_STATUS } from '../schemas/enrollment.schema.js';
import { INSCRIPTION_STATUS } from '../schemas/inscription.schema.js';
import { nextSequence } from './sequence.service.js';

const INCLUDE = {
  parent: {
    select: {
      id: true,
      user: { select: { id: true, email: true } },
    },
  },
  _count: { select: { enrollments: true, guardianLinks: true } },
  // Active enrollments (most recent first) to derive the current class + niveau.
  enrollments: {
    where: { status: ENROLLMENT_STATUS.ACTIVE },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      academicYearId: true,
      level: { select: { id: true, labelFr: true, cycle: true } },
      class: { select: { id: true, displayName: true } },
      academicYear: { select: { id: true, label: true } },
    },
  },
  // The inscription a student came from: docs (checklist) + identity/date shown
  // on the list (type, date d'inscription, matricule).
  inscriptions: {
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      type: true,
      createdAt: true,
      matricule: true,
      // La provenance déclarée au dossier : c'est elle qui décide si le
      // certificat de radiation compte parmi les pièces manquantes de l'élève.
      previousSchool: true,
      documents: { select: { documentTypeId: true } },
    },
  },
};

/** Pull out the "current" enrollment (most recent active) as class+level. */
function currentScolarite(enrollments) {
  const e = enrollments?.[0];
  if (!e) return null;
  return {
    levelId: e.level?.id ?? null,
    levelLabel: e.level?.labelFr ?? null,
    cycle: e.level?.cycle ?? null,
    classId: e.class?.id ?? null,
    className: e.class?.displayName ?? null,
    academicYear: e.academicYear?.label ?? null,
  };
}

/**
 * Attach a `documents` summary to each student: how many REQUIRED document types
 * the école has, how many the student provided (via their inscription) and which
 * are missing. Students without an inscription get a null summary.
 *
 * CE COMPTEUR ET CELUI DE LA FICHE DOIVENT DIRE LA MÊME CHOSE. Il ne suffit pas
 * de filtrer sur `required` en base : depuis qu'une pièce peut n'être exigée que
 * de certains dossiers, l'obligation dépend de l'ÉLÈVE. Le tri se fait donc
 * élève par élève, avec la règle partagée — sinon la liste annonce « 2 documents
 * manquants » sur un dossier dont la fiche affiche « sans objet ici », et rien
 * nulle part ne dit lequel des deux ment.
 */
async function enrichStudents(scope, students, currentYearId) {
  if (!students.length) return students;
  const candidateTypes = await prisma.documentType.findMany({
    // Les pièces d'inscription seulement : les documents de SORTIE ont leur
    // propre liste au moment du départ, et se comptaient ici comme manquants
    // pour tout le monde.
    where: { schoolId: scope, isActive: true, required: true, category: 'inscription' },
    select: { id: true, name: true, required: true, requiredIf: true },
  });

  return students.map((s) => {
    const { inscriptions, enrollments, _count, ...rest } = s;
    const current = currentScolarite(enrollments);
    const insc = inscriptions?.[0];

    let documents = null;
    if (insc && candidateTypes.length > 0) {
      // La provenance vient du dossier, à défaut de la fiche — la même source
      // que la checklist, sans quoi les deux écrans divergeraient à nouveau.
      const contexte = contexteDuDossier({
        previousSchool: insc.previousSchool,
        student: { previousSchool: rest.previousSchool },
      });
      const exigees = piecesExigees(candidateTypes, contexte);
      const provided = new Set(insc.documents.map((d) => d.documentTypeId));
      const missing = exigees.filter((t) => !provided.has(t.id));
      documents = {
        required: exigees.length,
        provided: exigees.filter((t) => provided.has(t.id)).length,
        missing: missing.length,
        missingNames: missing.map((t) => t.name),
      };
    }

    // Réinscription needed = the student has at least one (past) enrollment but
    // NONE for the current année yet. Drops off once they re-enroll.
    const hasCurrentYear = currentYearId
      ? enrollments.some((e) => e.academicYearId === currentYearId)
      : true;
    const needsReinscription =
      Boolean(currentYearId) && enrollments.length > 0 && !hasCurrentYear;

    return {
      ...rest,
      guardianCount: _count?.guardianLinks ?? 0,
      inscriptionId: insc?.id ?? null,
      inscription: insc
        ? { id: insc.id, type: insc.type, date: insc.createdAt, matricule: insc.matricule }
        : null,
      current,
      documents,
      // No active enrollment with an assigned class → "non affecté".
      unassigned: enrollments.length > 0 && !current?.classId,
      needsReinscription,
    };
  });
}

/** The current académic year's id (for the réinscription-needed computation). */
async function currentYearId(scope) {
  const y = await prisma.academicYear.findFirst({
    where: { schoolId: scope, isCurrent: true },
    select: { id: true },
  });
  return y?.id ?? null;
}

/**
 * Students are scoped to the active établissement (`scope`). A student's class
 * is NOT stored here — it lives on their Enrollment (which may be unassigned).
 */
export const studentService = {
  /**
   * Les élèves visibles.
   *
   * UN ÉLÈVE SUIT SA CLASSE : hors périmètre complet, on ne rend que ceux qui
   * ont une inscription dans l'une des classes autorisées. C'était l'écart qui
   * comptait vraiment — huit cents fiches consultables quand on en enseigne
   * soixante.
   *
   * Le filtre du périmètre est joint par `AND` et non fondu dans celui de la
   * requête : les deux passent par `enrollments.some`, et écrire la même clé
   * deux fois dans un objet en efface une — silencieusement, et c'est celle du
   * périmètre qui serait partie.
   *
   * Conséquence assumée : un élève inscrit sans classe n'apparaît pour aucun
   * enseignant. C'est juste — il n'est encore dans le cours de personne.
   */
  async list(scope, { levelId, academicYearId, classId, unassigned, status } = {}, perimetre = { toutes: true, classIds: [], raison: 'permission' }) {
    if (perimetreVide(perimetre)) return [];

    const perimetreFilter = perimetre.toutes
      ? {}
      : { enrollments: { some: { classId: { in: perimetre.classIds } } } };

    // When any enrollment filter is given, constrain via the enrollments relation.
    const enrollmentFilter =
      levelId || academicYearId || classId || unassigned
        ? {
            enrollments: {
              some: {
                ...(levelId ? { levelId } : {}),
                ...(academicYearId ? { academicYearId } : {}),
                ...(classId ? { classId } : {}),
                ...(unassigned ? { classId: null } : {}),
              },
            },
          }
        : {};

    // Default to active students only; pass status to see archived ones.
    const statusFilter = status ? { status } : { status: STUDENT_STATUS.ACTIVE };

    const [students, curYearId] = await Promise.all([
      prisma.student.findMany({
        where: { schoolId: scope, ...statusFilter, AND: [enrollmentFilter, perimetreFilter] },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        include: INCLUDE,
      }),
      currentYearId(scope),
    ]);
    return enrichStudents(scope, students, curYearId);
  },

  async getById(scope, id, perimetre = { toutes: true, classIds: [], raison: 'permission' }) {
    const student = await prisma.student.findUnique({ where: { id }, include: INCLUDE });
    if (!student) throw new NotFoundError('Élève introuvable');
    if (student.schoolId !== scope) {
      throw new ForbiddenError('Élève appartient à un autre établissement');
    }
    await assertEleveDansPerimetre(perimetre, id);
    const [enriched] = await enrichStudents(scope, [student], await currentYearId(scope));
    return enriched;
  },

  /**
   * Full student detail for the profile page: identity + complete scolarité
   * (enrollment history, all statuses) + the originating inscription's facture
   * (the dossier/paiements link) and the remises granted on it.
   *
   * The remises are on the fiche because they are a property of the ÉLÈVE, not a
   * one-off of the facture: a remise fratrie or personnel follows the child all
   * year (and each month of the échéancier). Whoever opens the fiche has to see
   * what was granted, on which service, without walking back to the dossier.
   */
  async getDetail(scope, id, perimetre = { toutes: true, classIds: [], raison: 'permission' }) {
    await assertEleveDansPerimetre(perimetre, id);
    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        enrollments: {
          orderBy: [{ academicYear: { startDate: 'desc' } }, { createdAt: 'desc' }],
          select: {
            id: true,
            status: true,
            level: { select: { id: true, labelFr: true, cycle: true } },
            class: { select: { id: true, displayName: true } },
            academicYear: { select: { id: true, label: true } },
          },
        },
        inscriptions: {
          select: {
            id: true,
            status: true,
            // Shown on the fiche header — the number the école identifies the
            // élève by, and what a parent quotes on the phone.
            matricule: true,
            facture: {
              select: {
                id: true,
                number: true,
                status: true,
                totalAmount: true,
                paidAmount: true,
                // What was actually billed at inscription: the services (frais,
                // transport…), the scolarité months collected up front, and the
                // remises. The fiche shows it so "2 780 DH" is explainable
                // without opening the dossier in Encaissements.
                lines: {
                  orderBy: { amount: 'desc' },
                  select: { id: true, label: true, amount: true, serviceId: true, period: true },
                },
              },
            },
            // The services the élève is signed up for. `frequency` is what
            // separates a one-off (frais d'inscription) from one that comes back
            // every month on the échéancier (transport, cantine), so the fiche
            // can say which is which rather than listing bare names.
            services: {
              select: {
                id: true,
                obligatoire: true,
                service: { select: { id: true, name: true, frequency: true } },
              },
            },
            // The remises granted to the dossier, with the service each one
            // targets — the fiche shows "Fratrie −20 % sur Transport", not just
            // "Fratrie". Oldest first, their display order everywhere else.
            discounts: {
              orderBy: { createdAt: 'asc' },
              select: {
                id: true,
                label: true,
                type: true,
                value: true,
                tier: true,
                recurrence: true,
                note: true,
                service: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });
    if (!student) throw new NotFoundError('Élève introuvable');
    if (student.schoolId !== scope) {
      throw new ForbiddenError('Élève appartient à un autre établissement');
    }
    const inscription = student.inscriptions?.[0] ?? null;
    const { inscriptions, ...rest } = student;
    return {
      ...rest,
      enrollments: student.enrollments,
      inscription: inscription
        ? {
            id: inscription.id,
            status: inscription.status,
            matricule: inscription.matricule,
            facture: inscription.facture,
            discounts: inscription.discounts,
            services: inscription.services,
          }
        : null,
    };
  },

  /** Search existing parents (clients) of the école — for the "select" path. */
  async searchParents(scope, { q, limit = 20 } = {}) {
    const search = q?.trim();
    return prisma.parent.findMany({
      where: {
        schoolId: scope,
        ...(search
          ? {
              OR: [
                { firstName: { contains: search, mode: 'insensitive' } },
                { lastName: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      take: Math.min(limit, 50),
      select: { id: true, firstName: true, lastName: true, phone: true, email: true },
    });
  },

  /**
   * Create a student — the full "Nouvel élève" form. Beyond the student's own
   * fields it optionally: enrolls the student into a niveau/année (creates an
   * Enrollment), links a parent (an existing one by `parentId`, or a new one
   * from `newParent`) as the PRIMARY tuteur, and auto-generates a matricule when
   * none is supplied. All in one transaction. Blocked on an archived année.
   */
  async create(scope, data) {
    const {
      academicYearId,
      levelId,
      parentId,
      newParent,
      relationship,
      matricule,
      ...studentData
    } = data;

    if (academicYearId) {
      await assertYearWritable(academicYearId, scope);
      await assertLevelYear(scope, levelId, academicYearId);
    }
    if (parentId) await assertParentExists(parentId, scope);

    return prisma.$transaction(async (tx) => {
      // 1. Resolve the parent: existing (parentId) or a freshly-created one.
      let resolvedParentId = parentId ?? null;
      if (!resolvedParentId && newParent && (newParent.firstName || newParent.lastName || newParent.phone)) {
        const parent = await tx.parent.create({
          data: {
            schoolId: scope,
            firstName: newParent.firstName ?? null,
            lastName: newParent.lastName ?? null,
            phone: newParent.phone ?? null,
            email: newParent.email ?? null,
            address: newParent.address ?? null,
          },
        });
        resolvedParentId = parent.id;
      }

      // 2. Matricule: keep the supplied one, else auto-generate (MAT-YYYY-NNNN).
      const finalMatricule = matricule?.trim() || (await nextSequence(tx, scope, 'MATRICULE'));

      // 3. Create the student.
      const student = await tx.student.create({
        data: {
          ...studentData,
          schoolId: scope,
          matricule: finalMatricule,
          parentId: resolvedParentId,
        },
        include: INCLUDE,
      });

      // 4. Primary tuteur link (mirrors Student.parentId; drives fiche/fratrie).
      if (resolvedParentId) {
        await tx.studentGuardian.upsert({
          where: { studentId_parentId: { studentId: student.id, parentId: resolvedParentId } },
          create: {
            studentId: student.id,
            parentId: resolvedParentId,
            relationship: relationship ?? 'tuteur',
            isPrimary: true,
          },
          update: {},
        });
      }

      // 5. Enroll into the niveau/année when provided (classId NULL — affectation later).
      if (academicYearId && levelId) {
        await tx.enrollment.create({
          data: {
            schoolId: scope,
            studentId: student.id,
            levelId,
            academicYearId,
            classId: null,
            status: ENROLLMENT_STATUS.ACTIVE,
          },
        });
      }

      return student;
    });
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { schoolId, ...rest } = data; // école fixed by scope
    if (rest.parentId) await assertParentExists(rest.parentId);
    return prisma.student.update({ where: { id }, data: rest, include: INCLUDE });
  },

  /**
   * Archive a student (soft, reversible) with a motif. The student is kept in the
   * DB but drops out of the default (active) lists. Enrollments are untouched.
   */
  async archive(scope, id, reason) {
    const student = await this.getById(scope, id);
    if (student.status === STUDENT_STATUS.ARCHIVED) {
      throw new BadRequestError("L'élève est déjà archivé");
    }
    return prisma.student.update({
      where: { id },
      data: {
        status: STUDENT_STATUS.ARCHIVED,
        archiveReason: reason ?? null,
        archivedAt: new Date(),
      },
      include: INCLUDE,
    });
  },

  /** Restore an archived student back to active. */
  async restore(scope, id) {
    await this.getById(scope, id);
    return prisma.student.update({
      where: { id },
      data: { status: STUDENT_STATUS.ACTIVE, archiveReason: null, archivedAt: null },
      include: INCLUDE,
    });
  },

  /**
   * Hard delete — removes the student permanently. Reserved for records created
   * by mistake: it is BLOCKED once the student has any real history, because the
   * delete cascades enrollments away and detaches (SetNull) the inscriptions
   * that carry the factures/reçus/paiements — erasing an enrolled, billed élève.
   * Archive (soft, reversible) is the correct path for a real student. The
   * `reason` is for the audit log.
   */
  async remove(scope, id, reason) {
    const student = await this.getById(scope, id);
    const [enrollments, inscriptions] = await Promise.all([
      prisma.enrollment.count({ where: { studentId: id } }),
      prisma.inscription.count({
        where: {
          studentId: id,
          status: { in: [INSCRIPTION_STATUS.VALIDATED, INSCRIPTION_STATUS.COMPLETED] },
        },
      }),
    ]);
    const blockers = [
      enrollments && `${enrollments} enrôlement(s)`,
      inscriptions && `${inscriptions} inscription(s) facturée(s)`,
    ].filter(Boolean);
    if (blockers.length > 0) {
      throw new ConflictError(
        `Impossible de supprimer définitivement l'élève : il a ${blockers.join(', ')}. ` +
          `Archivez-le plutôt pour conserver son historique (scolarité, factures, reçus).`
      );
    }
    // Audit line (the row is about to be physically removed).
    console.info(
      `[student:delete] ${student.firstName} ${student.lastName} (${id}) dans l'école ${scope} — motif: ${reason ?? '—'}`
    );
    await prisma.student.delete({ where: { id } });
  },
};

async function assertParentExists(parentId, scope) {
  const parent = await prisma.parent.findUnique({ where: { id: parentId } });
  if (!parent) throw new BadRequestError("Le parent référencé n'existe pas");
  if (scope && parent.schoolId && parent.schoolId !== scope) {
    throw new ForbiddenError("Le parent appartient à un autre établissement");
  }
}

/** The niveau + année must exist and belong to the école. */
async function assertLevelYear(scope, levelId, academicYearId) {
  if (!levelId) throw new BadRequestError('Le niveau est requis pour inscrire dans une année');
  const [level, year] = await Promise.all([
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
  if (!year || year.schoolId !== scope) {
    throw new BadRequestError("L'année scolaire n'appartient pas à cet établissement");
  }
}

/**
 * L'élève est-il dans l'une des classes autorisées ?
 *
 * Une requête, et seulement quand le périmètre est restreint : pour tout le
 * monde sauf l'enseignant, la fonction rend la main sans toucher la base.
 *
 * On interroge les INSCRIPTIONS et non la classe courante — un élève qui a
 * changé de classe en janvier reste consultable par celui qui l'a eu jusqu'en
 * décembre, et dont il a corrigé les copies.
 */
async function assertEleveDansPerimetre(perimetre, studentId) {
  if (perimetre?.toutes) return;
  const ids = perimetre?.classIds ?? [];
  if (ids.length) {
    const lien = await prisma.enrollment.findFirst({
      where: { studentId, classId: { in: ids } },
      select: { id: true },
    });
    if (lien) return;
  }
  throw new ForbiddenError(
    "Cet élève n'est inscrit dans aucune des classes qui vous sont affectées."
  );
}
