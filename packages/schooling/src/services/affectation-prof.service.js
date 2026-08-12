import {
  prisma, NotFoundError, ForbiddenError, BadRequestError, ConflictError,
  assertYearWritable, currentContract,
} from '@boti/core';
import { filtreClasse, assertClasseDansPerimetre } from './perimetre.service.js';

/**
 * L'affectation des professeurs aux classes.
 *
 * L'écran ne part PAS d'une liste vide où l'on ajoute des lignes : il part de
 * la MAQUETTE. « Le CE1 doit 8 h d'arabe » devient une ligne à pourvoir, et
 * l'affectation la remplit. C'est ce qui permet de dire « il manque un
 * professeur de français au CE1 RED » — une liste d'affectations, seule, ne
 * peut pas dire ce qui manque.
 *
 * LE VOLUME HORAIRE N'EST JAMAIS SAISI. Il vient de la maquette, et le service
 * d'un professeur est la somme des heures des unités qu'on lui a confiées. Le
 * stocker sur l'affectation, c'était accepter qu'un jour les deux se
 * contredisent sans que personne ne sache laquelle croire — même raisonnement
 * que pour le contrat courant, déduit des dates, ou le total de la maquette.
 */

const EMPLOYEE_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  posteLabel: true,
  poste: { select: { id: true, family: true } },
  contracts: { orderBy: [{ startDate: 'desc' }, { id: 'desc' }] },
  // Les matières de la PERSONNE : c'est sur elles que l'écran filtre la liste,
  // et non plus sur l'unique unité de son poste — un titulaire en enseigne
  // trois.
  unites: { include: { unite: { select: { id: true, labelFr: true, colorBg: true } } } },
};

async function assertClass(scope, classId) {
  const klass = await prisma.class.findUnique({
    where: { id: classId },
    include: {
      level: { select: { id: true, labelFr: true, cycle: true } },
      titulaire: { select: { id: true, firstName: true, lastName: true } },
    },
  });
  if (!klass) throw new NotFoundError('Classe introuvable');
  if (klass.schoolId !== scope) {
    throw new ForbiddenError('La classe appartient à un autre établissement');
  }
  return klass;
}

async function assertTeacher(scope, employeeId) {
  const emp = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { ...EMPLOYEE_SELECT, schoolId: true, status: true, type: true },
  });
  if (!emp) throw new NotFoundError('Employé introuvable');
  if (emp.schoolId !== scope) {
    throw new ForbiddenError("L'employé appartient à un autre établissement");
  }
  if (emp.status === 'archived') {
    throw new BadRequestError('Cet employé est archivé : restaurez-le avant de l\'affecter');
  }
  // Refus explicite plutôt qu'acceptation silencieuse : la famille du poste
  // décide qui peut recevoir une classe, et affecter un agent de sortie à
  // l'arabe produirait un service que personne ne comprendrait en le relisant.
  if (emp.type !== 'teacher') {
    throw new BadRequestError(
      'Seul un employé dont le poste est de nature « Enseignant » peut recevoir une classe'
    );
  }
  return emp;
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * La règle de l'école : combien de classes au plus par professeur.
 *
 * NULL = pas de règle, et c'est le défaut. Toutes les écoles n'en ont pas, et
 * inventer un plafond par défaut aurait fait clignoter des avertissements chez
 * celles qui n'ont rien demandé.
 */
async function maxClasses(scope) {
  const school = await prisma.school.findUnique({
    where: { id: scope },
    select: { maxClassesPerTeacher: true },
  });
  return school?.maxClassesPerTeacher ?? null;
}

export const affectationProfService = {
  /**
   * Une classe : ce que sa maquette exige, et qui l'assure.
   *
   * Une ligne par unité de la maquette du NIVEAU — pas par affectation
   * existante. C'est la différence entre « voici ce qui est affecté » et
   * « voici ce qui manque », et seule la seconde sert à quelque chose en
   * septembre.
   */
  async getClass(scope, { classId, academicYearId }, perimetre = { toutes: true, classIds: [], employeeId: null, raison: 'permission' }) {
    assertClasseDansPerimetre(perimetre, classId);
    const klass = await assertClass(scope, classId);

    const [maquette, assignments] = await Promise.all([
      prisma.maquetteHoraire.findMany({
        where: { schoolId: scope, academicYearId, levelId: klass.levelId },
        include: {
          unite: { select: { id: true, labelFr: true, labelAr: true, colorBg: true, colorText: true } },
          seances: { orderBy: { order: 'asc' } },
        },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
      }),
      prisma.teachingAssignment.findMany({
        where: { schoolId: scope, classId, academicYearId },
        include: { employee: { select: EMPLOYEE_SELECT } },
      }),
    ]);

    const byUnite = new Map(assignments.map((a) => [a.uniteId, a]));
    const lignes = maquette.map((m) => {
      const a = byUnite.get(m.uniteId);
      return {
        unite: m.unite,
        heures: m.heures,
        seances: m.seances.length,
        assignmentId: a?.id ?? null,
        employee: a ? shape(a.employee) : null,
      };
    });

    // Une affectation sur une unité que la maquette ne demande plus. Ça arrive :
    // on retire l'arabe du CE1 après avoir affecté quelqu'un. La taire ferait
    // disparaître un professeur de son propre service sans qu'il le sache.
    const uniteIds = new Set(maquette.map((m) => m.uniteId));
    const orphelines = assignments.filter((a) => !uniteIds.has(a.uniteId));

    return {
      class: {
        id: klass.id,
        displayName: klass.displayName,
        level: klass.level,
        titulaire: klass.titulaire,
      },
      lignes,
      orphelines: orphelines.map((a) => ({ id: a.id, uniteId: a.uniteId })),
      total: round2(lignes.reduce((s, l) => s + l.heures, 0)),
      couvertes: lignes.filter((l) => l.employee).length,
      // Le chiffre qu'on regarde : combien d'unités n'ont personne.
      manquantes: lignes.filter((l) => !l.employee).length,
      heuresNonCouvertes: round2(
        lignes.filter((l) => !l.employee).reduce((s, l) => s + l.heures, 0)
      ),
      maquetteVide: maquette.length === 0,
    };
  },

  /**
   * Les professeurs affectables, avec leur charge actuelle.
   *
   * Ceux dont le POSTE porte l'unité demandée sont marqués : « Professeur
   * d'arabe » pour de l'arabe. Marqués, pas filtrés — une école manque de
   * monde et confie régulièrement une unité à quelqu'un dont ce n'est pas la
   * spécialité. Filtrer aurait rendu ce cas impossible ; le signaler le rend
   * visible.
   */
  async candidates(scope, { academicYearId, uniteId }) {
    const employees = await prisma.employee.findMany({
      where: { schoolId: scope, status: 'active', type: 'teacher' },
      select: EMPLOYEE_SELECT,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
    });

    const [charges, plafond] = await Promise.all([
      this.chargeParEmploye(scope, academicYearId),
      maxClasses(scope),
    ]);

    return {
      maxClassesPerTeacher: plafond,
      candidates: employees.map((e) => {
        const c = charges.get(e.id) ?? { heures: 0, classes: 0 };
        const shaped = shape(e);
        return {
          ...shaped,
          heuresAffectees: c.heures,
          classesAffectees: c.classes,
          // Sa spécialité correspond-elle ? Sur les matières DÉCLARÉES, pas sur
          // l'unité de son poste : le poste ne les nomme pas toutes.
          specialiste: uniteId
            ? (shaped.unites ?? []).some((u) => u.id === uniteId)
            : null,
          // Dépasse-t-il déjà son contrat ? Signalé, jamais bloquant : une école
          // affecte d'abord et négocie ensuite.
          depassement: shaped.contractWeeklyHours != null
            && c.heures > shaped.contractWeeklyHours,
          // Et la règle de l'école sur le NOMBRE de classes. Un professeur peut
          // tenir ses heures et se retrouver éparpillé sur cinq classes : les
          // deux plafonds ne disent pas la même chose, et le second est celui
          // qui use une équipe.
          depassementClasses: plafond != null && c.classes > plafond,
          // Il l'atteindrait en prenant celle-ci — l'avertissement qui compte,
          // parce qu'il arrive AVANT la faute.
          atteintPlafond: plafond != null && c.classes >= plafond,
        };
      }),
    };
  },

  /** La charge de chaque professeur, déduite de la maquette de ses classes. */
  async chargeParEmploye(scope, academicYearId) {
    const rows = await prisma.teachingAssignment.findMany({
      where: { schoolId: scope, academicYearId },
      select: { employeeId: true, classId: true, uniteId: true, class: { select: { levelId: true } } },
    });
    if (!rows.length) return new Map();

    const maquette = await prisma.maquetteHoraire.findMany({
      where: { schoolId: scope, academicYearId },
      select: { levelId: true, uniteId: true, heures: true },
    });
    const heuresDe = new Map(maquette.map((m) => [`${m.levelId}|${m.uniteId}`, m.heures]));

    const out = new Map();
    for (const r of rows) {
      const acc = out.get(r.employeeId) ?? { heures: 0, classes: new Set() };
      acc.heures += heuresDe.get(`${r.class.levelId}|${r.uniteId}`) ?? 0;
      acc.classes.add(r.classId);
      out.set(r.employeeId, acc);
    }
    for (const [k, v] of out) out.set(k, { heures: round2(v.heures), classes: v.classes.size });
    return out;
  },

  /**
   * Affecter un professeur à une unité d'une classe.
   *
   * On REMPLACE si la case est déjà prise : changer de professeur est le geste
   * normal, et obliger à retirer puis réaffecter serait deux clics pour une
   * intention. La contrainte d'unicité l'exige de toute façon.
   */
  async assign(scope, { classId, uniteId, employeeId, academicYearId }) {
    const klass = await assertClass(scope, classId);
    await assertTeacher(scope, employeeId);
    await assertYearWritable(academicYearId, scope);

    // L'unité doit figurer à la maquette du niveau : affecter quelqu'un à une
    // unité que la classe ne suit pas produit un service qui ne se placera
    // jamais dans un emploi du temps.
    const ligne = await prisma.maquetteHoraire.findUnique({
      where: { academicYearId_levelId_uniteId: { academicYearId, levelId: klass.levelId, uniteId } },
    });
    if (!ligne) {
      throw new BadRequestError(
        "Cette unité ne figure pas à la maquette du niveau. Ajoutez-la d'abord à la maquette horaire."
      );
    }

    return prisma.teachingAssignment.upsert({
      where: { classId_uniteId: { classId, uniteId } },
      create: { schoolId: scope, academicYearId, classId, uniteId, employeeId },
      update: { employeeId },
      include: { employee: { select: EMPLOYEE_SELECT } },
    });
  },

  async unassign(scope, id) {
    const row = await prisma.teachingAssignment.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Affectation introuvable');
    if (row.schoolId !== scope) {
      throw new ForbiddenError("L'affectation appartient à un autre établissement");
    }
    await assertYearWritable(row.academicYearId, scope);
    await prisma.teachingAssignment.delete({ where: { id } });
  },

  /**
   * Désigner le professeur principal.
   *
   * Il doit enseigner à la classe : un titulaire qui n'y met jamais les pieds
   * ne peut ni signer un bulletin en connaissance de cause ni recevoir les
   * parents. `null` le retire.
   */
  async setTitulaire(scope, { classId, employeeId, academicYearId }) {
    const klass = await assertClass(scope, classId);
    await assertYearWritable(academicYearId ?? klass.academicYearId, scope);

    if (employeeId) {
      await assertTeacher(scope, employeeId);
      const enseigne = await prisma.teachingAssignment.count({
        where: { schoolId: scope, classId, employeeId },
      });
      if (!enseigne) {
        throw new ConflictError(
          "Le titulaire doit enseigner à cette classe. Affectez-lui d'abord une unité."
        );
      }
    }

    return prisma.class.update({
      where: { id: classId },
      data: { titulaireId: employeeId ?? null },
      include: { titulaire: { select: { id: true, firstName: true, lastName: true } } },
    });
  },

  /**
   * La base d'enseignants : qui enseigne, à quelles classes, quelles matières.
   *
   * Un écran à part de la liste du personnel, et c'est justifié : « quelles
   * classes ? », « quelles matières ? », « combien d'heures ? » n'ont aucun sens
   * pour une secrétaire ou un agent de sortie, et les afficher pour tout le
   * monde donnerait quatre colonnes vides sur cinq lignes.
   *
   * Les classes sont rendues NOMMÉES, pas comptées. « 4 classes » oblige à
   * ouvrir la fiche pour savoir lesquelles ; c'est l'écran qui décide de
   * replier au-delà d'un certain nombre, parce que lui seul sait la place dont
   * il dispose.
   */
  async listTeachers(scope, { academicYearId } = {}) {
    const employees = await prisma.employee.findMany({
      where: { schoolId: scope, status: 'active', type: 'teacher' },
      select: {
        ...EMPLOYEE_SELECT,
        email: true,
        phone: true,
        posteLabel: true,
        isActive: true,
        // La dernière connexion vit sur le COMPTE, pas sur la personne : un
        // employé peut en avoir plusieurs, et c'est la plus récente qui dit
        // s'il se sert du produit.
        users: { select: { id: true, email: true, isActive: true, lastLoginAt: true } },
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
    });
    if (!employees.length) return { teachers: [], count: 0 };

    const [assignments, maquette] = await Promise.all([
      prisma.teachingAssignment.findMany({
        where: { schoolId: scope, ...(academicYearId ? { academicYearId } : {}) },
        include: {
          class: { select: { id: true, displayName: true, levelId: true } },
          unite: { select: { id: true, labelFr: true, colorBg: true } },
        },
      }),
      prisma.maquetteHoraire.findMany({
        where: { schoolId: scope, ...(academicYearId ? { academicYearId } : {}) },
        select: { levelId: true, uniteId: true, heures: true },
      }),
    ]);
    const heuresDe = new Map(maquette.map((m) => [`${m.levelId}|${m.uniteId}`, m.heures]));

    const parEmploye = new Map();
    for (const a of assignments) {
      const acc = parEmploye.get(a.employeeId)
        ?? { classes: new Map(), unites: new Map(), heures: 0 };
      acc.classes.set(a.classId, a.class);
      acc.unites.set(a.uniteId, a.unite);
      acc.heures += heuresDe.get(`${a.class.levelId}|${a.uniteId}`) ?? 0;
      parEmploye.set(a.employeeId, acc);
    }

    const plafond = await maxClasses(scope);

    const teachers = employees.map((e) => {
      const acc = parEmploye.get(e.id) ?? { classes: new Map(), unites: new Map(), heures: 0 };
      const shaped = shape(e);
      const comptes = e.users ?? [];
      // La plus récente des connexions de ses comptes. `null` veut dire
      // « jamais », ce qui n'est pas la même chose qu'« aucun compte ».
      const derniere = comptes
        .map((u) => u.lastLoginAt)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;

      return {
        ...shaped,
        users: undefined,
        classes: [...acc.classes.values()],
        // Les matières ENSEIGNÉES viennent des affectations ; celles DÉCLARÉES
        // viennent de sa fiche. Les deux se rejoignent normalement, et l'écart
        // est justement ce qu'on veut voir.
        unitesEnseignees: [...acc.unites.values()],
        heuresAffectees: round2(acc.heures),
        comptes: comptes.length,
        derniereConnexion: derniere,
        jamaisConnecte: comptes.length > 0 && !derniere,
        depassementClasses: plafond != null && acc.classes.size > plafond,
      };
    });

    return { teachers, count: teachers.length, maxClassesPerTeacher: plafond };
  },

  /** Lire et écrire la règle — elle vit sur l'école, elle se règle ici. */
  async getRegle(scope) {
    return { maxClassesPerTeacher: await maxClasses(scope) };
  },

  async setRegle(scope, { maxClassesPerTeacher }) {
    const school = await prisma.school.update({
      where: { id: scope },
      data: { maxClassesPerTeacher: maxClassesPerTeacher ?? null },
      select: { maxClassesPerTeacher: true },
    });
    return school;
  },

  /**
   * Le service d'un professeur : ses classes, ses unités, son total.
   *
   * L'écran de l'employé le lit aussi. Les heures viennent de la maquette, donc
   * ce total ne peut pas diverger de la répartition officielle.
   */
  async getTeacher(scope, { employeeId, academicYearId }) {
    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        ...EMPLOYEE_SELECT,
        schoolId: true,
        users: { select: { id: true, email: true, isActive: true, lastLoginAt: true } },
      },
    });
    if (!emp) throw new NotFoundError('Employé introuvable');
    if (emp.schoolId !== scope) {
      throw new ForbiddenError("L'employé appartient à un autre établissement");
    }

    const rows = await prisma.teachingAssignment.findMany({
      where: { schoolId: scope, academicYearId, employeeId },
      include: {
        class: { select: { id: true, displayName: true, levelId: true } },
        unite: { select: { id: true, labelFr: true, colorBg: true } },
      },
      orderBy: [{ classId: 'asc' }, { id: 'asc' }],
    });

    const maquette = await prisma.maquetteHoraire.findMany({
      where: { schoolId: scope, academicYearId },
      select: { levelId: true, uniteId: true, heures: true },
    });
    const heuresDe = new Map(maquette.map((m) => [`${m.levelId}|${m.uniteId}`, m.heures]));

    const lignes = rows.map((r) => ({
      id: r.id,
      class: r.class,
      unite: r.unite,
      heures: heuresDe.get(`${r.class.levelId}|${r.uniteId}`) ?? 0,
    }));
    const total = round2(lignes.reduce((s, l) => s + l.heures, 0));
    const shaped = shape(emp);
    const plafond = await maxClasses(scope);
    const nbClasses = new Set(rows.map((r) => r.classId)).size;

    return {
      employee: shaped,
      lignes,
      total,
      classes: nbClasses,
      maxClassesPerTeacher: plafond,
      depassementClasses: plafond != null && nbClasses > plafond,
      // Signalé, jamais bloquant : une école affecte d'abord et négocie ensuite.
      depassement: shaped.contractWeeklyHours != null && total > shaped.contractWeeklyHours,
      restant: shaped.contractWeeklyHours != null
        ? round2(shaped.contractWeeklyHours - total)
        : null,
    };
  },

  /**
   * Toutes les classes d'un coup d'œil : combien d'unités sont pourvues.
   *
   * C'est le tableau qu'on ouvre en septembre. Classe par classe, une unité
   * oubliée reste invisible jusqu'à la première semaine de cours.
   */
  async overview(scope, { academicYearId }, perimetre = { toutes: true, classIds: [], employeeId: null, raison: 'permission' }) {
    const classes = await prisma.class.findMany({
      // Le périmètre, oublié ici : ce module précède la notion et n'y avait
      // jamais été branché. Un enseignant y lisait donc TOUTES les classes de
      // l'établissement — et l'écran des évaluations, qui tire sa liste d'ici,
      // lui en proposait une où il n'enseigne pas.
      where: { schoolId: scope, academicYearId, ...filtreClasse(perimetre) },
      include: {
        level: { select: { id: true, labelFr: true } },
        titulaire: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
    });
    if (!classes.length) return { classes: [] };

    const [maquette, assignments] = await Promise.all([
      prisma.maquetteHoraire.groupBy({
        by: ['levelId'],
        where: { schoolId: scope, academicYearId },
        _count: { _all: true },
      }),
      prisma.teachingAssignment.groupBy({
        by: ['classId'],
        where: { schoolId: scope, academicYearId },
        _count: { _all: true },
      }),
    ]);
    const attendues = new Map(maquette.map((m) => [m.levelId, m._count._all]));
    const pourvues = new Map(assignments.map((a) => [a.classId, a._count._all]));

    const [plafond, charges] = await Promise.all([
      maxClasses(scope),
      this.chargeParEmploye(scope, academicYearId),
    ]);
    const surcharges = plafond == null
      ? 0
      : [...charges.values()].filter((c) => c.classes > plafond).length;

    return {
      maxClassesPerTeacher: plafond,
      // Le chiffre qu'on regarde après avoir tout affecté : combien de
      // professeurs la règle déborde.
      professeursEnSurcharge: surcharges,
      classes: classes.map((c) => {
        const total = attendues.get(c.levelId) ?? 0;
        const faites = pourvues.get(c.id) ?? 0;
        return {
          id: c.id,
          displayName: c.displayName,
          level: c.level,
          titulaire: c.titulaire,
          attendues: total,
          pourvues: faites,
          manquantes: Math.max(0, total - faites),
          // Sans maquette, on ne sait pas ce qui manque — et le dire vaut mieux
          // que d'afficher « 0 manquante », qui se lirait comme « tout va bien ».
          sansMaquette: total === 0,
        };
      }),
    };
  },
};

/** Le contrat courant est DÉDUIT des dates ; le client n'a pas à refaire la règle. */
function shape(employee) {
  if (!employee) return null;
  const { contracts, unites, ...rest } = employee;
  const courant = currentContract(contracts ?? []);
  return {
    ...rest,
    contractKind: courant?.kind ?? null,
    contractWeeklyHours: courant?.weeklyHours ?? null,
    // Mises à plat : l'écran affiche des puces, pas une table de liaison.
    unites: (employee.unites ?? []).map((x) => x.unite),
  };
}
