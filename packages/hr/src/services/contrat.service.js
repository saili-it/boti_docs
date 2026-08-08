import {
  prisma,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
  toDay,
  currentContract,
  requiresAvailability,
  weeklyAvailableHours,
  overlaps,
} from '@boti/core';

/**
 * Les contrats d'un employé et ses disponibilités.
 *
 * Ce service ne décide RIEN sur « peut-il travailler à telle heure ». Il charge
 * et il range ; c'est `packages/core/src/hr/` qui répond, la même fonction que
 * l'écran appellera pour griser un créneau. Écrire la règle ici, en plus de
 * là-bas, garantirait qu'elles divergent tôt ou tard.
 */

async function assertEmployee(scope, employeeId) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, schoolId: true, firstName: true, lastName: true },
  });
  if (!employee) throw new NotFoundError('Employé introuvable');
  if (employee.schoolId !== scope) {
    throw new ForbiddenError("L'employé appartient à un autre établissement");
  }
  return employee;
}

async function assertYear(scope, academicYearId) {
  const year = await prisma.academicYear.findUnique({
    where: { id: academicYearId },
    select: { id: true, schoolId: true },
  });
  if (!year) throw new NotFoundError('Année scolaire introuvable');
  if (year.schoolId !== scope) {
    throw new ForbiddenError("L'année appartient à un autre établissement");
  }
  return year;
}

export const contratService = {
  /* ------------------------------------------------------------ contrats */

  async list(scope, employeeId) {
    await assertEmployee(scope, employeeId);
    const contracts = await prisma.employeeContract.findMany({
      where: { schoolId: scope, employeeId },
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
    });
    // Le contrat courant est DÉSIGNÉ, pas stocké : le client n'a pas à
    // reproduire la règle des dates pour afficher un badge « vacataire ».
    const current = currentContract(contracts);
    return { contracts, currentId: current?.id ?? null, count: contracts.length };
  },

  async getById(scope, id) {
    const contract = await prisma.employeeContract.findUnique({ where: { id } });
    if (!contract) throw new NotFoundError('Contrat introuvable');
    if (contract.schoolId !== scope) {
      throw new ForbiddenError('Le contrat appartient à un autre établissement');
    }
    return contract;
  },

  /**
   * Deux contrats ne peuvent pas se chevaucher pour la même personne.
   *
   * `currentContract` sait déjà départager si ça arrive — il faut bien que le
   * module pur reste déterministe face à des données importées. Mais l'accepter
   * à la saisie donnerait deux volumes horaires à la même personne sans que
   * personne ne le voie, et c'est l'emploi du temps qui s'en apercevrait le
   * jour où il ne boucle plus.
   */
  async create(scope, employeeId, data) {
    await assertEmployee(scope, employeeId);
    await this.assertNoOverlap(scope, employeeId, data, null);

    return prisma.employeeContract.create({
      data: {
        schoolId: scope,
        employeeId,
        kind: data.kind ?? 'cdi',
        startDate: toDay(data.startDate),
        endDate: data.endDate ? toDay(data.endDate) : null,
        weeklyHours: data.weeklyHours ?? null,
        maxHoursPerDay: data.maxHoursPerDay ?? null,
        note: data.note ?? null,
      },
    });
  },

  async update(scope, id, patch) {
    const contract = await this.getById(scope, id);
    const merged = {
      startDate: patch.startDate ?? contract.startDate,
      endDate: patch.endDate === undefined ? contract.endDate : patch.endDate,
    };
    if (merged.endDate && toDay(merged.endDate) < toDay(merged.startDate)) {
      throw new BadRequestError('La fin ne peut pas précéder le début');
    }
    await this.assertNoOverlap(scope, contract.employeeId, merged, contract.id);

    return prisma.employeeContract.update({
      where: { id },
      data: {
        ...patch,
        ...(patch.startDate ? { startDate: toDay(patch.startDate) } : {}),
        ...(patch.endDate !== undefined
          ? { endDate: patch.endDate ? toDay(patch.endDate) : null }
          : {}),
      },
    });
  },

  async remove(scope, id) {
    const contract = await this.getById(scope, id);
    await prisma.employeeContract.delete({ where: { id: contract.id } });
  },

  /** Un contrat sans fin court jusqu'à l'infini — d'où la borne très lointaine. */
  async assertNoOverlap(scope, employeeId, { startDate, endDate }, exceptId) {
    const start = toDay(startDate);
    const end = endDate ? toDay(endDate) : new Date(Date.UTC(9999, 0, 1));
    const others = await prisma.employeeContract.findMany({
      where: { schoolId: scope, employeeId, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true, startDate: true, endDate: true },
    });
    const clash = others.find((c) => {
      const cEnd = c.endDate ?? new Date(Date.UTC(9999, 0, 1));
      return c.startDate <= end && start <= cEnd;
    });
    if (clash) {
      throw new ConflictError(
        'Un autre contrat couvre déjà cette période. Terminez-le avant d\'en ouvrir un nouveau.'
      );
    }
  },

  /* ------------------------------------------------------ disponibilités */

  async listAvailability(scope, employeeId, { academicYearId } = {}) {
    await assertEmployee(scope, employeeId);
    const year = academicYearId
      ? await assertYear(scope, academicYearId)
      : await prisma.academicYear.findFirst({ where: { schoolId: scope, isCurrent: true } });

    const slots = year
      ? await prisma.employeeAvailability.findMany({
          where: { schoolId: scope, employeeId, academicYearId: year.id },
          orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
        })
      : [];

    const contracts = await prisma.employeeContract.findMany({
      where: { schoolId: scope, employeeId },
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
    });
    const contract = currentContract(contracts);

    return {
      slots,
      academicYearId: year?.id ?? null,
      weeklyHours: weeklyAvailableHours(slots),
      // Ce que l'écran doit dire à l'utilisateur AVANT qu'il ne cherche
      // pourquoi l'emploi du temps refuse son professeur.
      required: requiresAvailability(contract),
      complete: !requiresAvailability(contract) || slots.length > 0,
      contractWeeklyHours: contract?.weeklyHours ?? null,
    };
  },

  /**
   * Enregistrer la semaine entière, d'un seul geste.
   *
   * Les plages sont REMPLACÉES, pas fusionnées : le responsable pédagogique
   * regarde l'emploi du temps que le vacataire a apporté et décide de la
   * semaine d'un coup. Deux opérations séparées laisseraient une semaine à
   * moitié saisie si la seconde échouait — et une semaine à moitié saisie se
   * lit comme un jeu de restrictions, pas comme une erreur.
   */
  async saveAvailability(scope, employeeId, { academicYearId, slots }) {
    await assertEmployee(scope, employeeId);
    await assertYear(scope, academicYearId);

    // Deux plages qui se chevauchent le même jour ne veulent rien dire, et
    // additionnées elles gonfleraient le volume hebdomadaire déclaré.
    for (let i = 0; i < slots.length; i += 1) {
      for (let j = i + 1; j < slots.length; j += 1) {
        const a = slots[i];
        const b = slots[j];
        if (a.weekday === b.weekday && overlaps(a.startTime, a.endTime, b.startTime, b.endTime)) {
          throw new BadRequestError(
            `Deux plages se chevauchent le même jour (${a.startTime}-${a.endTime} et ${b.startTime}-${b.endTime})`
          );
        }
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.employeeAvailability.deleteMany({
        where: { schoolId: scope, employeeId, academicYearId },
      });
      if (slots.length) {
        await tx.employeeAvailability.createMany({
          data: slots.map((s) => ({
            schoolId: scope,
            employeeId,
            academicYearId,
            weekday: s.weekday,
            startTime: s.startTime,
            endTime: s.endTime,
            note: s.note ?? null,
          })),
        });
      }
    });

    return this.listAvailability(scope, employeeId, { academicYearId });
  },
};
