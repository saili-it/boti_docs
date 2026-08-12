import {
  prisma, NotFoundError, ForbiddenError, BadRequestError, assertYearWritable,
  teachingRange, cycleOfLevel,
} from '@boti/core';
// `toDay`/`dayKey`/`summarize` viennent du module PUR ; `teachingRange` et
// `cycleOfLevel` touchent la base et restent dans l'entrée principale.
import { toDay, dayKey, isoDay, summarize } from '@boti/core/seances';
import {
  ABSENCE_CODES, refusDeFeuille, feuillesAttendues, cleFeuille, etatFeuille,
} from '@boti/core/appel';
import { autoriseClasse } from '@boti/core/perimetre';
import {
  filtreClassId, assertClasseDansPerimetre, assertSeanceDansPerimetre,
} from './perimetre.service.js';
import { ENROLLMENT_STATUS } from '../schemas/enrollment.schema.js';
import { STUDENT_STATUS } from '../schemas/student.schema.js';

/**
 * L'appel, séance par séance.
 *
 * Le service CHARGE le décor et DÉLÈGUE tout jugement à `@boti/core/appel` :
 * quelles feuilles sont dues, si celle-ci a un sens ce jour-là, ce qui manque.
 * L'écran importe le même module, donc il ne propose jamais une séance que le
 * serveur refusera.
 *
 * ------------------------------------------------------------------------
 * LE PÉRIMÈTRE EST LA PREMIÈRE CHOSE VÉRIFIÉE, PARTOUT.
 * ------------------------------------------------------------------------
 *
 * `attendance:write` est détenu par HUIT rôles. Sans périmètre, chacun d'eux
 * saisirait l'appel de n'importe quelle classe — et le professeur pourrait
 * corriger les absences relevées par un collègue. La feuille suit la classe :
 * on ne peut faire l'appel que là où l'on peut déjà voir les élèves.
 */

const COURS_INCLUDE = {
  class: { select: { id: true, displayName: true, levelId: true } },
  unite: { select: { id: true, labelFr: true, colorBg: true } },
  employee: { select: { id: true, firstName: true, lastName: true } },
};

/* -------------------------------------------------------------- le décor -- */

async function joursTravailles(scope) {
  const s = await prisma.school.findUnique({
    where: { id: scope },
    select: { teachingDays: true },
  });
  return s?.teachingDays ?? [1, 2, 3, 4, 5, 6];
}

async function conges(scope, academicYearId) {
  return prisma.schoolHoliday.findMany({
    where: { schoolId: scope, ...(academicYearId ? { academicYearId } : {}) },
    orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
  });
}

/**
 * Le calendrier applicable à un cours.
 *
 * Le cycle vient du NIVEAU de la classe, parce que les vacances et les bornes
 * d'enseignement en dépendent : le primaire et le collège ne ferment pas les
 * mêmes semaines, et un garde-fou qui l'ignorerait refuserait des appels
 * parfaitement valides.
 */
async function calendrierDe(scope, { academicYearId, levelId }) {
  const cycle = levelId ? await cycleOfLevel(levelId) : null;
  const [teachingDays, holidays, range] = await Promise.all([
    joursTravailles(scope),
    conges(scope, academicYearId),
    academicYearId && cycle ? teachingRange(academicYearId, cycle) : null,
  ]);
  return { teachingDays, holidays, range, cycle };
}

async function chargerCours(scope, coursId) {
  const cours = await prisma.cours.findUnique({
    where: { id: coursId },
    include: COURS_INCLUDE,
  });
  if (!cours) throw new NotFoundError('Séance introuvable');
  if (cours.schoolId !== scope) {
    throw new ForbiddenError('La séance appartient à un autre établissement');
  }
  return cours;
}

/**
 * Les élèves attendus à cette séance, le jour dit.
 *
 * Les INSCRIPTIONS ACTIVES de la classe : c'est la liste qu'on coche. Elle est
 * relue à chaque ouverture — mais l'effectif, lui, est FIGÉ dans la feuille au
 * moment de la saisie, sinon « 3 absents sur 22 » deviendrait « sur 20 » après
 * deux départs, et le taux d'assiduité de septembre changerait en janvier.
 */
async function elevesDe(classId) {
  const rows = await prisma.enrollment.findMany({
    // L'élève ARCHIVÉ sort de la liste, même si son inscription reste active :
    // archiver, c'est le départ en cours d'année, et on n'appelle pas le nom de
    // quelqu'un qui est parti en janvier. Sa colonne le suivrait jusqu'en juin,
    // absent tous les jours, et fausserait chaque taux d'assiduité de la classe.
    where: {
      classId,
      status: ENROLLMENT_STATUS.ACTIVE,
      student: { status: STUDENT_STATUS.ACTIVE },
    },
    select: {
      id: true,
      student: {
        select: { id: true, firstName: true, lastName: true, gender: true, masarCode: true },
      },
    },
    orderBy: [
      { student: { lastName: 'asc' } },
      { student: { firstName: 'asc' } },
      { id: 'asc' },
    ],
  });
  return rows.map((r) => ({ enrollmentId: r.id, ...r.student }));
}

/**
 * Le nom qu'on recopie dans la trace — le compte peut disparaître, la
 * responsabilité reste.
 *
 * Il vient du contexte de requête, calculé une fois par minute depuis l'état
 * vérifié. Le déduire du JETON, comme on le faisait, donnait « Inconnu » : il
 * ne porte que `sub`, `schoolId` et `role`.
 */
function nomDe(auteur) {
  return auteur?.label || 'Inconnu';
}

export const appelService = {
  /* ============================================================ la feuille */

  /**
   * La feuille d'une séance, faite ou à faire.
   *
   * Rend TOUJOURS la liste des élèves, même quand aucune feuille n'existe :
   * c'est le même écran qui sert à faire l'appel et à le relire, et deux
   * réponses de formes différentes obligeraient l'écran à s'en occuper.
   */
  async getFeuille(scope, { coursId, date }, perimetre) {
    const cours = await chargerCours(scope, coursId);
    assertSeanceDansPerimetre(perimetre, cours);

    const jour = toDay(date);
    if (!jour) throw new BadRequestError('Date illisible');

    const calendrier = await calendrierDe(scope, {
      academicYearId: cours.academicYearId,
      levelId: cours.class?.levelId,
    });

    // Les refus sont RENDUS, pas opposés : l'écran doit pouvoir expliquer
    // pourquoi la case est grise avant qu'on ait cliqué.
    const refus = refusDeFeuille(cours, jour, calendrier);

    const [feuille, eleves] = await Promise.all([
      prisma.rollCall.findUnique({
        where: { coursId_date: { coursId, date: jour } },
        include: { entries: true },
      }),
      elevesDe(cours.classId),
    ]);

    return {
      cours,
      date: dayKey(jour),
      refus,
      eleves,
      feuille,
      etat: feuille
        ? etatFeuille({ expectedCount: feuille.expectedCount, entries: feuille.entries })
        : etatFeuille({ expectedCount: eleves.length, entries: [] }),
    };
  },

  /**
   * Enregistrer l'appel.
   *
   * REJOUER LE MÊME APPEL MET À JOUR — il ne crée pas une seconde feuille.
   * Un professeur revient corriger dix minutes après, et deux feuilles
   * donneraient deux effectifs et deux vérités pour la même heure.
   *
   * Retirer un élève de la liste SUPPRIME sa ligne : les entrées sont le
   * reflet exact de ce qui a été coché, pas un journal cumulatif.
   */
  async enregistrer(scope, { coursId, date, entries = [], note }, perimetre, auteur) {
    const cours = await chargerCours(scope, coursId);
    assertSeanceDansPerimetre(perimetre, cours);
    await assertYearWritable(cours.academicYearId, scope);

    const jour = toDay(date);
    if (!jour) throw new BadRequestError('Date illisible');

    const calendrier = await calendrierDe(scope, {
      academicYearId: cours.academicYearId,
      levelId: cours.class?.levelId,
    });

    // ICI on refuse. Le jour qui ne correspond pas à la séance, ou l'école
    // fermée, sont des incohérences matérielles — pas des avertissements.
    const refus = refusDeFeuille(cours, jour, calendrier);
    if (refus.length) {
      throw new BadRequestError(refus.map((r) => r.label).join(' · '));
    }

    const eleves = await elevesDe(cours.classId);
    const parEleve = new Map(eleves.map((e) => [e.id, e]));

    const lignes = [];
    for (const e of entries) {
      const eleve = parEleve.get(e.studentId);
      if (!eleve) {
        throw new BadRequestError("Un élève signalé n'est pas inscrit dans cette classe");
      }
      if (!ABSENCE_CODES.includes(e.kind)) {
        throw new BadRequestError(`Motif inconnu : ${e.kind}`);
      }
      lignes.push({
        studentId: eleve.id,
        enrollmentId: eleve.enrollmentId,
        kind: e.kind,
        minutes: e.kind === 'retard' && e.minutes != null ? Number(e.minutes) : null,
        note: e.note?.trim() || null,
      });
    }

    const nom = nomDe(auteur);
    const teacherLabel = cours.employee
      ? `${cours.employee.lastName} ${cours.employee.firstName}`.trim()
      : null;

    return prisma.$transaction(async (tx) => {
      const existante = await tx.rollCall.findUnique({
        where: { coursId_date: { coursId, date: jour } },
        select: { id: true, expectedCount: true },
      });

      const commun = {
        schoolId: scope,
        academicYearId: cours.academicYearId,
        classId: cours.classId,
        classLabel: cours.class?.displayName ?? '—',
        uniteLabel: cours.unite?.labelFr ?? '—',
        uniteColorBg: cours.unite?.colorBg ?? null,
        teacherId: cours.employeeId,
        teacherLabel,
        weekday: cours.weekday,
        startTime: cours.startTime,
        endTime: cours.endTime,
        takenById: auteur?.id ?? null,
        takenByLabel: nom,
        takenAt: new Date(),
        note: note?.trim() || null,
      };

      const feuille = existante
        ? await tx.rollCall.update({
            where: { id: existante.id },
            // L'effectif n'est PAS remis à jour : il a été figé au premier
            // appel, et le recalculer réécrirait l'histoire.
            data: commun,
          })
        : await tx.rollCall.create({
            data: { ...commun, coursId, date: jour, expectedCount: eleves.length },
          });

      // Les justifications déjà accordées survivent à une nouvelle saisie :
      // le professeur corrige qui était là, pas les décisions du responsable
      // pédagogique.
      const avant = await tx.attendanceEntry.findMany({
        where: { rollCallId: feuille.id },
      });
      const dejaJustifiees = new Map(
        avant.filter((a) => a.justified).map((a) => [a.studentId, a])
      );

      await tx.attendanceEntry.deleteMany({ where: { rollCallId: feuille.id } });

      if (lignes.length) {
        await tx.attendanceEntry.createMany({
          data: lignes.map((l) => {
            const garde = dejaJustifiees.get(l.studentId);
            return {
              schoolId: scope,
              rollCallId: feuille.id,
              date: jour,
              ...l,
              justified: Boolean(garde),
              justifiedAt: garde?.justifiedAt ?? null,
              justifiedById: garde?.justifiedById ?? null,
              justifiedByLabel: garde?.justifiedByLabel ?? null,
              justificationNote: garde?.justificationNote ?? null,
            };
          }),
        });
      }

      const finales = await tx.attendanceEntry.findMany({ where: { rollCallId: feuille.id } });
      return {
        feuille: { ...feuille, entries: finales },
        etat: etatFeuille({ expectedCount: feuille.expectedCount, entries: finales }),
      };
    });
  },

  /**
   * Supprimer une feuille — le seul moyen de corriger une feuille mal datée,
   * puisque la date d'une feuille est immuable par construction.
   */
  async supprimerFeuille(scope, id, perimetre) {
    const feuille = await prisma.rollCall.findUnique({ where: { id } });
    if (!feuille) throw new NotFoundError('Feuille introuvable');
    if (feuille.schoolId !== scope) {
      throw new ForbiddenError('La feuille appartient à un autre établissement');
    }
    if (feuille.classId) assertClasseDansPerimetre(perimetre, feuille.classId);
    await assertYearWritable(feuille.academicYearId, scope);
    await prisma.rollCall.delete({ where: { id } });
  },

  /* ====================================================== mes séances du jour */

  /**
   * Les séances d'un jour, avec l'état de leur appel.
   *
   * C'est l'écran d'accueil du professeur : ce qu'il doit aujourd'hui, et ce
   * qui est déjà fait. Filtré par le périmètre, donc un professeur n'y voit
   * que ses classes ; on peut restreindre à un enseignant précis pour la vue
   * du responsable pédagogique.
   */
  async seancesDuJour(scope, { date, academicYearId, employeeId, classId }, perimetre) {
    const jour = toDay(date);
    if (!jour) throw new BadRequestError('Date illisible');
    const weekday = isoDay(jour);

    if (classId) assertClasseDansPerimetre(perimetre, classId);

    const cours = await prisma.cours.findMany({
      where: {
        schoolId: scope,
        academicYearId,
        weekday,
        ...(employeeId ? { employeeId } : {}),
        ...(classId ? { classId } : {}),
        ...filtreClassId(perimetre),
        ...filtreSeance(perimetre),
      },
      include: COURS_INCLUDE,
      orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
    });

    const feuilles = cours.length
      ? await prisma.rollCall.findMany({
          where: { coursId: { in: cours.map((c) => c.id) }, date: jour },
          include: { entries: { select: { kind: true, justified: true } } },
        })
      : [];
    const parCours = new Map(feuilles.map((f) => [f.coursId, f]));

    // Le calendrier est chargé UNE fois par cycle rencontré, pas une fois par
    // cours : six séances du même niveau interrogeraient six fois les mêmes
    // vacances.
    const parNiveau = new Map();
    for (const c of cours) {
      const lvl = c.class?.levelId;
      if (lvl && !parNiveau.has(lvl)) {
        parNiveau.set(lvl, await calendrierDe(scope, { academicYearId, levelId: lvl }));
      }
    }

    // Les bornes de l'année scolaire, telles que le calendrier les connaît.
    // L'écran peut alors proposer d'aller à la rentrée au lieu de laisser
    // chercher quelle date accepte un appel.
    const bornes = [...parNiveau.values()]
      .map((c) => c.range)
      .filter(Boolean)
      .reduce((acc, r) => ({
        debut: !acc.debut || r.start < acc.debut ? r.start : acc.debut,
        fin: !acc.fin || r.end > acc.fin ? r.end : acc.fin,
      }), { debut: null, fin: null });

    return {
      date: dayKey(jour),
      weekday,
      bornes: {
        debut: bornes.debut ? dayKey(bornes.debut) : null,
        fin: bornes.fin ? dayKey(bornes.fin) : null,
      },
      seances: cours.map((c) => {
        const feuille = parCours.get(c.id) ?? null;
        const calendrier = parNiveau.get(c.class?.levelId) ?? {};
        return {
          cours: c,
          faite: Boolean(feuille),
          refus: refusDeFeuille(c, jour, calendrier),
          feuilleId: feuille?.id ?? null,
          etat: feuille
            ? etatFeuille({ expectedCount: feuille.expectedCount, entries: feuille.entries })
            : null,
        };
      }),
    };
  },

  /* ========================================================= ce qui manque */

  /**
   * Les feuilles manquantes sur une plage.
   *
   * LE TABLEAU QUI INSTALLE L'HABITUDE. Sans un endroit qui dise « il manque
   * l'appel de la séance de 10 h », la saisie par séance est abandonnée en
   * deux semaines — c'est le risque principal de ce module, et il n'est pas
   * technique.
   *
   * Calculé, jamais stocké : une feuille attendue n'existe pas, c'est un
   * manque, et le stocker demanderait de le maintenir à chaque changement
   * d'emploi du temps.
   */
  async manquantes(scope, { from, to, academicYearId, employeeId }, perimetre) {
    const debut = toDay(from);
    const fin = toDay(to);
    if (!debut || !fin) throw new BadRequestError('Plage illisible');
    if (fin < debut) throw new BadRequestError('La fin précède le début');

    const cours = await prisma.cours.findMany({
      where: {
        schoolId: scope,
        academicYearId,
        ...(employeeId ? { employeeId } : {}),
        ...filtreClassId(perimetre),
        ...filtreSeance(perimetre),
      },
      include: COURS_INCLUDE,
    });
    if (!cours.length) return { manquantes: [], attendues: 0, faites: 0 };

    const faites = await prisma.rollCall.findMany({
      where: {
        schoolId: scope,
        date: { gte: debut, lte: fin },
        coursId: { in: cours.map((c) => c.id) },
      },
      select: { coursId: true, date: true },
    });
    const clesFaites = new Set(faites.map((f) => cleFeuille(f.coursId, f.date)));

    // Un calendrier par cycle : les niveaux d'un même cycle partagent vacances
    // et bornes, et le mélanger fermerait l'école un jour de trop pour les uns.
    const parCycle = new Map();
    for (const c of cours) {
      const lvl = c.class?.levelId;
      if (!lvl) continue;
      const cyc = await cycleOfLevel(lvl);
      if (!parCycle.has(cyc)) {
        parCycle.set(cyc, {
          calendrier: await calendrierDe(scope, { academicYearId, levelId: lvl }),
          cours: [],
        });
      }
      parCycle.get(cyc).cours.push(c);
    }

    const parId = new Map(cours.map((c) => [c.id, c]));
    const out = [];
    let attendues = 0;
    for (const { calendrier, cours: lot } of parCycle.values()) {
      const toutes = feuillesAttendues(debut, fin, {
        cours: lot, faites: clesFaites, ...calendrier,
      });
      attendues += toutes.length;
      for (const f of toutes) {
        if (f.faite) continue;
        const c = parId.get(f.coursId);
        out.push({
          ...f,
          date: dayKey(f.date),
          classLabel: c?.class?.displayName ?? '—',
          uniteLabel: c?.unite?.labelFr ?? '—',
          uniteColorBg: c?.unite?.colorBg ?? null,
          enseignant: c?.employee
            ? `${c.employee.lastName} ${c.employee.firstName}`.trim()
            : null,
        });
      }
    }

    out.sort((a, b) => String(a.date).localeCompare(String(b.date))
      || String(a.startTime).localeCompare(String(b.startTime))
      || String(a.coursId).localeCompare(String(b.coursId)));

    return { manquantes: out, attendues, faites: attendues - out.length };
  },

  /* ================================================================ le suivi */

  /**
   * Le relevé d'un élève sur une plage.
   *
   * Les compteurs viennent de `summarize` (`@boti/core/seances`), le MÊME que
   * celui du bulletin : deux façons de compter donneraient deux totaux, et
   * c'est celui de l'écran qu'on croirait.
   */
  async suiviEleve(scope, { studentId, from, to }, perimetre) {
    const debut = from ? toDay(from) : null;
    const fin = to ? toDay(to) : null;

    // Le périmètre s'applique par la CLASSE de la feuille : on ne lit les
    // absences que d'élèves qu'on a déjà le droit de voir.
    const lignes = await prisma.attendanceEntry.findMany({
      where: {
        schoolId: scope,
        studentId,
        ...(debut || fin
          ? { date: { ...(debut ? { gte: debut } : {}), ...(fin ? { lte: fin } : {}) } }
          : {}),
        ...(perimetre.toutes
          ? {}
          : { rollCall: { classId: { in: perimetre.classIds } } }),
      },
      include: {
        rollCall: {
          select: {
            id: true, classLabel: true, uniteLabel: true, uniteColorBg: true,
            startTime: true, endTime: true, teacherLabel: true,
          },
        },
        requests: { orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }] },
      },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
    });

    return {
      lignes: lignes.map((l) => ({ ...l, date: dayKey(l.date) })),
      resume: summarize(lignes),
    };
  },

  /** Les absences d'une plage, pour le tableau de suivi. */
  async lignes(scope, {
    from, to, classId, justified, academicYearId, take = 50, cursor,
  }, perimetre) {
    if (classId) assertClasseDansPerimetre(perimetre, classId);
    const debut = from ? toDay(from) : null;
    const fin = to ? toDay(to) : null;

    const where = {
      schoolId: scope,
      ...(debut || fin
        ? { date: { ...(debut ? { gte: debut } : {}), ...(fin ? { lte: fin } : {}) } }
        : {}),
      ...(justified != null ? { justified } : {}),
      rollCall: {
        ...(academicYearId ? { academicYearId } : {}),
        ...(classId ? { classId } : {}),
        ...(perimetre.toutes ? {} : { classId: { in: perimetre.classIds } }),
      },
    };

    const rows = await prisma.attendanceEntry.findMany({
      where,
      include: {
        student: { select: { id: true, firstName: true, lastName: true, masarCode: true } },
        rollCall: {
          select: {
            id: true, classId: true, classLabel: true, uniteLabel: true,
            uniteColorBg: true, startTime: true, endTime: true, teacherLabel: true,
          },
        },
        requests: {
          where: { state: 'pending' },
          orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
          take: 1,
        },
      },
      // Départage par `id` : sans lui, deux absences du même jour peuvent
      // changer d'ordre entre deux pages et l'une se répéter pendant qu'une
      // autre disparaît.
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: Math.min(Number(take) || 50, 200),
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });

    return {
      lignes: rows.map((r) => ({ ...r, date: dayKey(r.date) })),
      next: rows.length ? rows.at(-1).id : null,
    };
  },

  /* ========================================================= les justificatifs */

  /**
   * Justifier (ou dé-justifier) directement — le mot papier apporté au
   * bureau, que la vie scolaire enregistre sans passer par une demande.
   */
  async justifier(scope, entryId, { justified, note }, perimetre, auteur) {
    const ligne = await prisma.attendanceEntry.findUnique({
      where: { id: entryId },
      include: { rollCall: { select: { classId: true, academicYearId: true } } },
    });
    if (!ligne) throw new NotFoundError('Absence introuvable');
    if (ligne.schoolId !== scope) {
      throw new ForbiddenError("L'absence appartient à un autre établissement");
    }
    if (ligne.rollCall?.classId && !autoriseClasse(perimetre, ligne.rollCall.classId)) {
      throw new ForbiddenError("Cette absence n'est pas dans les classes qui vous sont affectées.");
    }
    await assertYearWritable(ligne.rollCall.academicYearId, scope);

    return prisma.attendanceEntry.update({
      where: { id: entryId },
      data: {
        justified: Boolean(justified),
        justifiedAt: justified ? new Date() : null,
        justifiedById: justified ? auteur?.id ?? null : null,
        justifiedByLabel: justified ? nomDe(auteur) : null,
        justificationNote: justified ? note?.trim() || null : null,
      },
    });
  },

  /** Déposer une demande — par la vie scolaire aujourd'hui, par le parent demain. */
  async demander(scope, entryId, { reason }, perimetre, auteur) {
    const ligne = await prisma.attendanceEntry.findUnique({
      where: { id: entryId },
      include: { rollCall: { select: { classId: true } } },
    });
    if (!ligne) throw new NotFoundError('Absence introuvable');
    if (ligne.schoolId !== scope) {
      throw new ForbiddenError("L'absence appartient à un autre établissement");
    }
    if (ligne.rollCall?.classId && !autoriseClasse(perimetre, ligne.rollCall.classId)) {
      throw new ForbiddenError("Cette absence n'est pas dans les classes qui vous sont affectées.");
    }

    return prisma.justificationRequest.create({
      data: {
        schoolId: scope,
        entryId,
        state: 'pending',
        reason: reason.trim(),
        submittedById: auteur?.id ?? null,
        submittedByLabel: nomDe(auteur),
      },
    });
  },

  /**
   * Décider : accepter ou refuser.
   *
   * Accepter bascule l'absence en justifiée ; refuser NE la bascule PAS et
   * garde la trace du refus. La demande n'est jamais supprimée — « pourquoi
   * cette absence n'a-t-elle pas été excusée » doit rester répondable en juin.
   */
  async decider(scope, requestId, { state, note }, auteur) {
    if (!['accepted', 'refused'].includes(state)) {
      throw new BadRequestError('Décision inconnue');
    }
    const demande = await prisma.justificationRequest.findUnique({
      where: { id: requestId },
      include: { entry: { include: { rollCall: { select: { academicYearId: true } } } } },
    });
    if (!demande) throw new NotFoundError('Demande introuvable');
    if (demande.schoolId !== scope) {
      throw new ForbiddenError('La demande appartient à un autre établissement');
    }
    if (demande.state !== 'pending') {
      throw new BadRequestError('Cette demande a déjà été tranchée');
    }
    await assertYearWritable(demande.entry.rollCall.academicYearId, scope);

    const nom = nomDe(auteur);
    return prisma.$transaction(async (tx) => {
      const maj = await tx.justificationRequest.update({
        where: { id: requestId },
        data: {
          state,
          decidedById: auteur?.id ?? null,
          decidedByLabel: nom,
          decidedAt: new Date(),
          decisionNote: note?.trim() || null,
        },
      });
      if (state === 'accepted') {
        await tx.attendanceEntry.update({
          where: { id: demande.entryId },
          data: {
            justified: true,
            justifiedAt: new Date(),
            justifiedById: auteur?.id ?? null,
            justifiedByLabel: nom,
            justificationNote: demande.reason,
          },
        });
      }
      return maj;
    });
  },

  /** Les demandes en attente — la file du responsable pédagogique. */
  async demandes(scope, { state = 'pending', take = 50, cursor } = {}) {
    const rows = await prisma.justificationRequest.findMany({
      where: { schoolId: scope, ...(state ? { state } : {}) },
      include: {
        entry: {
          include: {
            student: { select: { id: true, firstName: true, lastName: true } },
            rollCall: {
              select: {
                classLabel: true, uniteLabel: true, startTime: true, endTime: true,
              },
            },
          },
        },
      },
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Number(take) || 50, 200),
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    return {
      demandes: rows.map((r) => ({
        ...r,
        entry: { ...r.entry, date: dayKey(r.entry.date) },
      })),
      next: rows.length ? rows.at(-1).id : null,
    };
  },
};

/**
 * Ne garder que SES séances.
 *
 * L'appel appartient au professeur de cette heure. Un périmètre de classe
 * laisserait le professeur de français voir — et réécrire — les cinq heures
 * d'arabe de la même journée.
 *
 * Les séances SANS enseignant restent visibles de tous ceux qui ont la classe :
 * personne ne les doit en propre, et les cacher les rendrait introuvables alors
 * que ce sont justement celles à rattraper.
 */
function filtreSeance(perimetre) {
  if (perimetre?.toutes || !perimetre?.employeeId) return {};
  return { OR: [{ employeeId: perimetre.employeeId }, { employeeId: null }] };
}
