import {
  prisma, NotFoundError, ForbiddenError, BadRequestError,
  assertYearWritable, currentContract, requiresAvailability, conflits, resteAPoser,
} from '@boti/core';
import { assertClasseDansPerimetre } from './perimetre.service.js';

/**
 * L'emploi du temps : les cours d'une classe sur la semaine type.
 *
 * Ce service ne décide RIEN sur les conflits. Il charge le décor — les autres
 * cours, le canevas, les disponibilités, le plafond du contrat — et laisse
 * `packages/core/src/edt/` répondre, la même fonction que l'écran appelle pour
 * griser une case avant qu'on y dépose un bloc. Écrite deux fois, la règle
 * divergerait, et c'est l'écran qui laisserait passer ce que le serveur refuse.
 *
 * LES CONFLITS SONT RENDUS, PAS OPPOSÉS. Une école pose sa grille en plusieurs
 * passes et vit une heure avec deux cours superposés en attendant de trancher ;
 * refuser l'enregistrement l'obligerait à tout tenir en tête. Seule
 * l'incohérence matérielle — une fin avant le début, une unité hors maquette —
 * est refusée.
 */

const COURS_INCLUDE = {
  unite: { select: { id: true, labelFr: true, colorBg: true, colorText: true } },
  employee: { select: { id: true, firstName: true, lastName: true } },
  room: { select: { id: true, name: true } },
  class: { select: { id: true, displayName: true } },
};

async function assertClass(scope, classId, perimetre = { toutes: true, classIds: [], raison: 'permission' }) {
  const klass = await prisma.class.findUnique({
    where: { id: classId },
    include: { level: { select: { id: true, labelFr: true, cycle: true } } },
  });
  if (!klass) throw new NotFoundError('Classe introuvable');
  if (klass.schoolId !== scope) {
    throw new ForbiddenError('La classe appartient à un autre établissement');
  }
  assertClasseDansPerimetre(perimetre, klass.id);
  return klass;
}

/** Le canevas de l'école : quels jours, de quand à quand, à quel pas. */
async function canevasDe(scope) {
  const s = await prisma.school.findUnique({
    where: { id: scope },
    select: { teachingDays: true, dayStartTime: true, dayEndTime: true, slotMinutes: true },
  });
  return s ?? { teachingDays: [1, 2, 3, 4, 5, 6], dayStartTime: '08:00', dayEndTime: '18:00', slotMinutes: 30 };
}

/**
 * Tous les cours de l'année, une fois.
 *
 * Le moteur a besoin de la grille ENTIÈRE, pas seulement de celle de la classe :
 * un professeur pris ailleurs et une salle occupée par une autre classe sont
 * exactement les conflits qu'on cherche. Charger classe par classe les aurait
 * rendus invisibles.
 */
async function tousLesCours(scope, academicYearId) {
  return prisma.cours.findMany({
    where: { schoolId: scope, academicYearId },
    include: COURS_INCLUDE,
    orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
  });
}

/**
 * Ce que le contrat courant impose : un plafond journalier, et l'obligation de
 * déclarer ses disponibilités.
 *
 * AUCUN VACATAIRE N'EST DISPONIBLE À PLEIN TEMPS — il enseigne ailleurs. Une
 * liste de disponibilités vide veut donc dire « on ne sait pas encore » pour
 * lui, et « disponible » pour un permanent. C'est la règle que
 * `requiresAvailability` tenait déjà côté RH, pendant que le moteur de
 * l'emploi du temps laissait tout passer.
 */
async function contrainteContrat(scope, employeeId) {
  if (!employeeId) return { maxHeuresJour: null, disponibilitesRequises: false };
  const contracts = await prisma.employeeContract.findMany({
    where: { schoolId: scope, employeeId },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
  });
  const courant = currentContract(contracts);
  return {
    maxHeuresJour: courant?.maxHoursPerDay ?? null,
    disponibilitesRequises: requiresAvailability(courant),
  };
}

/** Les disponibilités déclarées, ou null quand on n'en sait rien. */
async function disposDe(scope, employeeId, academicYearId) {
  if (!employeeId) return null;
  const rows = await prisma.employeeAvailability.findMany({
    where: { schoolId: scope, employeeId, academicYearId },
    orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
  });
  return rows;
}

export const edtService = {
  /**
   * La grille d'une classe, avec tout ce que l'écran doit afficher autour.
   *
   * Un seul appel : le canevas, les cours, ce qu'il reste à poser, les unités
   * qu'on fait glisser et leurs enseignants. Un appel par bloc aurait fait
   * clignoter l'écran par morceaux et rendu possible un état où la palette ne
   * correspond plus à la grille.
   */
  async getClass(scope, { classId, academicYearId }, perimetre = { toutes: true, classIds: [], raison: 'permission' }) {
    const klass = await assertClass(scope, classId, perimetre);
    const canevas = await canevasDe(scope);

    const [cours, maquette, affectations] = await Promise.all([
      prisma.cours.findMany({
        where: { schoolId: scope, academicYearId, classId },
        include: COURS_INCLUDE,
        orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
      }),
      prisma.maquetteHoraire.findMany({
        where: { schoolId: scope, academicYearId, levelId: klass.levelId },
        include: {
          unite: { select: { id: true, labelFr: true, colorBg: true, colorText: true } },
          seances: { orderBy: { order: 'asc' } },
        },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
      }),
      prisma.teachingAssignment.findMany({
        where: { schoolId: scope, academicYearId, classId },
        include: { employee: { select: { id: true, firstName: true, lastName: true } } },
      }),
    ]);

    // L'enseignant de chaque unité vient de l'affectation : déposer une unité
    // sur la grille doit poser le cours AVEC son professeur, sans qu'on ait à
    // le redire. C'est tout l'intérêt d'avoir affecté avant.
    const profParUnite = new Map(affectations.map((a) => [a.uniteId, a.employee]));

    const reste = resteAPoser(maquette, cours).map((r) => ({
      ...r,
      employee: profParUnite.get(r.uniteId) ?? null,
    }));

    // Ce dont l'écran a besoin pour teinter ses cases PENDANT le glissement,
    // sans une requête par survol. Sans ça, le vert promettait ce que le serveur
    // refusait ensuite — le pire des deux mondes.
    const employeeIds = [...new Set([
      ...cours.map((c) => c.employeeId),
      ...affectations.map((a) => a.employeeId),
    ].filter(Boolean))];

    const enseignants = {};
    await Promise.all(employeeIds.map(async (id) => {
      const [dispos, contrainte] = await Promise.all([
        disposDe(scope, id, academicYearId),
        contrainteContrat(scope, id),
      ]);
      enseignants[id] = { disponibilites: dispos ?? [], ...contrainte };
    }));

    return {
      class: { id: klass.id, displayName: klass.displayName, level: klass.level },
      canevas,
      cours,
      reste,
      enseignants,
      // Les chiffres du bandeau : où en est cette grille.
      minutesDues: reste.reduce((s, r) => s + r.minutesDues, 0),
      minutesPosees: reste.reduce((s, r) => s + r.minutesPosees, 0),
      maquetteVide: maquette.length === 0,
    };
  },

  /** Les salles disponibles, pour la palette. */
  async rooms(scope) {
    return {
      rooms: await prisma.room.findMany({
        where: { schoolId: scope, isActive: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, type: true, capacity: true },
      }),
    };
  },

  /**
   * Éprouver un placement SANS l'enregistrer.
   *
   * L'écran s'en sert pour dire ce qui cloche avant qu'on lâche le bloc. La
   * même fonction que celle appelée à l'enregistrement — un aperçu qui
   * mentirait serait pire qu'aucun aperçu.
   */
  async verifier(scope, { academicYearId, ...cours }) {
    const [canevas, autres, dispos, contrainte] = await Promise.all([
      canevasDe(scope),
      tousLesCours(scope, academicYearId),
      disposDe(scope, cours.employeeId, academicYearId),
      contrainteContrat(scope, cours.employeeId),
    ]);
    return {
      conflits: conflits(cours, {
        autres,
        canevas,
        disponibilites: dispos,
        disponibilitesRequises: contrainte.disponibilitesRequises,
        maxHeuresJour: contrainte.maxHeuresJour,
      }),
    };
  },

  async getById(scope, id) {
    const row = await prisma.cours.findUnique({ where: { id }, include: COURS_INCLUDE });
    if (!row) throw new NotFoundError('Cours introuvable');
    if (row.schoolId !== scope) {
      throw new ForbiddenError('Le cours appartient à un autre établissement');
    }
    return row;
  },

  /**
   * Poser un cours.
   *
   * L'unité doit figurer à la maquette du niveau : poser de l'arabe dans une
   * classe qui n'en fait pas produirait une grille que personne ne pourrait
   * justifier, et qui fausserait le « reste à poser » des deux côtés.
   *
   * L'enseignant, lui, est repris de l'affectation quand on ne le précise pas.
   */
  async create(scope, { academicYearId, classId, uniteId, employeeId, roomId, weekday, startTime, endTime, note }) {
    const klass = await assertClass(scope, classId);
    await assertYearWritable(academicYearId, scope);

    const ligne = await prisma.maquetteHoraire.findUnique({
      where: { academicYearId_levelId_uniteId: { academicYearId, levelId: klass.levelId, uniteId } },
    });
    if (!ligne) {
      throw new BadRequestError(
        "Cette unité ne figure pas à la maquette du niveau. Ajoutez-la d'abord à la maquette horaire."
      );
    }

    let prof = employeeId;
    if (prof === undefined) {
      const aff = await prisma.teachingAssignment.findUnique({
        where: { classId_uniteId: { classId, uniteId } },
        select: { employeeId: true },
      });
      prof = aff?.employeeId ?? null;
    }

    const cours = await prisma.cours.create({
      data: {
        schoolId: scope, academicYearId, classId, uniteId,
        employeeId: prof ?? null, roomId: roomId ?? null,
        weekday, startTime, endTime, note: note ?? null,
      },
      include: COURS_INCLUDE,
    });

    // Les conflits accompagnent la réponse plutôt que de la refuser : l'écran
    // affiche le bloc ET ce qui cloche, et l'école tranche.
    const { conflits: cs } = await this.verifier(scope, { academicYearId, ...cours });
    return { cours, conflits: cs };
  },

  /** Déplacer, redimensionner, ou changer l'enseignant et la salle. */
  async update(scope, id, patch) {
    const actuel = await this.getById(scope, id);
    await assertYearWritable(actuel.academicYearId, scope);

    const cours = await prisma.cours.update({
      where: { id },
      data: patch,
      include: COURS_INCLUDE,
    });
    const { conflits: cs } = await this.verifier(scope, {
      academicYearId: actuel.academicYearId, ...cours,
    });
    return { cours, conflits: cs };
  },

  async remove(scope, id) {
    const row = await this.getById(scope, id);
    await assertYearWritable(row.academicYearId, scope);
    await prisma.cours.delete({ where: { id: row.id } });
  },

  /**
   * La grille d'un enseignant : toutes ses classes, sur la semaine.
   *
   * C'est la vue qu'il imprime, et celle qui montre le trou de 11 h à 14 h le
   * mardi. Elle se déduit des mêmes cours — aucune donnée en double.
   */
  async getTeacher(scope, { employeeId, academicYearId }) {
    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, firstName: true, lastName: true, schoolId: true },
    });
    if (!emp) throw new NotFoundError('Employé introuvable');
    if (emp.schoolId !== scope) {
      throw new ForbiddenError("L'employé appartient à un autre établissement");
    }

    const [canevas, cours, dispos, contrainte] = await Promise.all([
      canevasDe(scope),
      prisma.cours.findMany({
        where: { schoolId: scope, academicYearId, employeeId },
        include: COURS_INCLUDE,
        orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
      }),
      disposDe(scope, employeeId, academicYearId),
      contrainteContrat(scope, employeeId),
    ]);

    // Une liste vide se lit dans les deux sens selon le contrat : un permanent
    // est là toute la semaine, un vacataire n'a rien déclaré. L'écran ne peut
    // pas trancher seul, donc on le lui dit.
    return {
      employee: emp,
      canevas,
      cours,
      disponibilites: dispos ?? [],
      disponibilitesRequises: contrainte.disponibilitesRequises,
    };
  },

  /** La grille d'une salle — qui l'occupe, et quand elle est libre. */
  async getRoom(scope, { roomId, academicYearId }) {
    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundError('Salle introuvable');
    if (room.schoolId !== scope) {
      throw new ForbiddenError('La salle appartient à un autre établissement');
    }
    const [canevas, cours] = await Promise.all([
      canevasDe(scope),
      prisma.cours.findMany({
        where: { schoolId: scope, academicYearId, roomId },
        include: COURS_INCLUDE,
        orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
      }),
    ]);
    return { room, canevas, cours };
  },

  /* --------------------------------------------------------- le canevas -- */

  async getCanevas(scope) {
    return canevasDe(scope);
  },

  async setCanevas(scope, patch) {
    return prisma.school.update({
      where: { id: scope },
      data: patch,
      select: { teachingDays: true, dayStartTime: true, dayEndTime: true, slotMinutes: true },
    });
  },
};
