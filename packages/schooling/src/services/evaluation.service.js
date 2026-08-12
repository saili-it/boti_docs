import {
  prisma, NotFoundError, ForbiddenError, BadRequestError, assertYearWritable,
  teachingRange, cycleOfLevel,
} from '@boti/core';
import { toDay, dayKey } from '@boti/core/seances';
import {
  refusDeDate, signaux, rangDe, etatApresModification, EVALUATION_KINDS,
  moyenneEpreuve, noteValide,
} from '@boti/core/evaluation';
import { filtreClassId, assertClasseDansPerimetre } from './perimetre.service.js';

/**
 * Le planning des évaluations.
 *
 * Le service charge le décor — calendrier, période, quota, voisines — et
 * DÉLÈGUE tout jugement à `@boti/core/evaluation`. L'écran importe le même
 * module, donc il avertit avant d'envoyer exactement de ce que le serveur
 * signalera.
 *
 * LE QUOTA NE SE RECOPIE PAS. Il se relit à `ProgrammationEvaluation` à chaque
 * fois : figé dans l'évaluation, modifier la programmation du niveau laisserait
 * des plannings qui comptent faux, et personne ne saurait lequel des deux dit
 * vrai.
 */

const INCLUDE = {
  class: { select: { id: true, displayName: true, levelId: true } },
  unite: { select: { id: true, labelFr: true, colorBg: true } },
  period: { select: { id: true, label: true, startDate: true, endDate: true } },
  teacher: { select: { id: true, firstName: true, lastName: true } },
};

/* --------------------------------------------------------------- le décor -- */

async function regleDe(scope) {
  const s = await prisma.school.findUnique({
    where: { id: scope },
    select: {
      teachingDays: true,
      maxEvaluationsPerDay: true,
      maxEvaluationsPerWeek: true,
    },
  });
  return {
    teachingDays: s?.teachingDays ?? [1, 2, 3, 4, 5, 6],
    maxParJour: s?.maxEvaluationsPerDay ?? null,
    maxParSemaine: s?.maxEvaluationsPerWeek ?? null,
  };
}

async function calendrierDe(scope, { academicYearId, levelId }) {
  const cycle = levelId ? await cycleOfLevel(levelId) : null;
  const [holidays, range] = await Promise.all([
    prisma.schoolHoliday.findMany({
      where: { schoolId: scope, ...(academicYearId ? { academicYearId } : {}) },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
    }),
    academicYearId && cycle ? teachingRange(academicYearId, cycle) : null,
  ]);
  return { holidays, range, cycle };
}

/**
 * Le quota de la programmation, pour ce (niveau, période, unité, type).
 *
 * `null` quand la programmation ne dit rien : on ne signale alors aucun
 * dépassement, plutôt que d'inventer un plafond que l'école n'a pas fixé.
 */
async function quotaDe({ academicYearId, levelId, periodId, uniteId, kind }) {
  if (!levelId || !periodId || !uniteId) return null;
  const pu = await prisma.programmationUnite.findFirst({
    where: { academicYearId, levelId, periodId, uniteId },
    select: { evaluations: { where: { kind }, select: { nombre: true } } },
  });
  const n = pu?.evaluations?.[0]?.nombre;
  return n == null ? null : Number(n);
}

/** La période qui contient cette date, pour le cycle de la classe. */
async function periodeDe(academicYearId, cycle, date) {
  if (!academicYearId || !cycle) return null;
  const jour = toDay(date);
  if (!jour) return null;
  return prisma.period.findFirst({
    where: {
      academicYearId,
      cycle,
      startDate: { lte: jour },
      endDate: { gte: jour },
    },
    orderBy: [{ order: 'asc' }, { id: 'asc' }],
  });
}

/** Les évaluations DE LA CLASSE autour de cette date — toutes matières. */
async function voisinesDe(scope, { classId, academicYearId, date }) {
  const jour = toDay(date);
  if (!jour || !classId) return [];
  // Une fenêtre de deux semaines : assez pour la journée et la semaine ISO,
  // sans charger le trimestre entier à chaque contrôle posé.
  const debut = new Date(jour.getTime() - 8 * 86400000);
  const fin = new Date(jour.getTime() + 8 * 86400000);
  return prisma.evaluation.findMany({
    where: { schoolId: scope, academicYearId, classId, date: { gte: debut, lte: fin } },
    select: { id: true, date: true, state: true, uniteLabel: true, title: true },
  });
}

async function charger(scope, id) {
  const row = await prisma.evaluation.findUnique({ where: { id }, include: INCLUDE });
  if (!row) throw new NotFoundError('Évaluation introuvable');
  if (row.schoolId !== scope) {
    throw new ForbiddenError("L'évaluation appartient à un autre établissement");
  }
  return row;
}

function nomDe(auteur) {
  return auteur?.label || 'Inconnu';
}

/**
 * Le décor complet d'une date : ce qui la refuse, et ce qui mérite d'être
 * signalé. Une seule fonction pour la déclaration ET pour la vérification à
 * blanc que l'écran fait pendant la saisie.
 */
async function jugement(scope, { academicYearId, classId, levelId, uniteId, kind, date, id }) {
  const [regle, calendrier] = await Promise.all([
    regleDe(scope),
    calendrierDe(scope, { academicYearId, levelId }),
  ]);
  const periode = await periodeDe(academicYearId, calendrier.cycle, date);

  const refus = refusDeDate(date, {
    periode,
    teachingDays: regle.teachingDays,
    holidays: calendrier.holidays,
    range: calendrier.range,
    cycle: calendrier.cycle,
  });

  const [voisines, quota] = await Promise.all([
    voisinesDe(scope, { classId, academicYearId, date }),
    quotaDe({ academicYearId, levelId, periodId: periode?.id, uniteId, kind }),
  ]);

  // Le compte des « déjà de ce type » exclut celle qu'on pose ou déplace.
  const dejaDeCeType = classId && periode
    ? await prisma.evaluation.count({
      where: {
        schoolId: scope, academicYearId, classId, uniteId, kind,
        periodId: periode.id,
        state: { not: 'refused' },
        ...(id ? { id: { not: id } } : {}),
      },
    })
    : 0;

  return {
    periode,
    refus,
    signaux: signaux({ id, date }, {
      autres: voisines,
      quota,
      dejaDeCeType,
      regle: { maxParJour: regle.maxParJour, maxParSemaine: regle.maxParSemaine },
    }),
    quota,
    dejaDeCeType,
  };
}

export const evaluationService = {
  /** La règle d'école, telle qu'elle se règle et se lit. */
  async getRegle(scope) {
    const r = await regleDe(scope);
    return { maxParJour: r.maxParJour, maxParSemaine: r.maxParSemaine };
  },

  async setRegle(scope, { maxParJour, maxParSemaine }) {
    const s = await prisma.school.update({
      where: { id: scope },
      data: {
        maxEvaluationsPerDay: maxParJour ?? null,
        maxEvaluationsPerWeek: maxParSemaine ?? null,
      },
      select: { maxEvaluationsPerDay: true, maxEvaluationsPerWeek: true },
    });
    return { maxParJour: s.maxEvaluationsPerDay, maxParSemaine: s.maxEvaluationsPerWeek };
  },

  /**
   * Le CALENDRIER d'une classe, ou la liste d'un enseignant.
   *
   * C'est la même requête, et c'est voulu : le valideur doit voir la semaine
   * de la classe — c'est le seul point de vue depuis lequel trois épreuves le
   * même mardi se voient.
   */
  async list(scope, {
    academicYearId, classId, levelId, cycle, uniteId, from, to, state, employeeId,
  }, perimetre) {
    if (classId) assertClasseDansPerimetre(perimetre, classId);
    const debut = from ? toDay(from) : null;
    const fin = to ? toDay(to) : null;

    const rows = await prisma.evaluation.findMany({
      where: {
        schoolId: scope,
        ...(academicYearId ? { academicYearId } : {}),
        ...(classId ? { classId } : {}),
        // Par NIVEAU ou par CYCLE : la file de validation se lit « les maths du
        // collège », rarement « la 1AC Blue ».
        ...(levelId || cycle
          ? { class: { ...(levelId ? { levelId } : {}), ...(cycle ? { level: { cycle } } : {}) } }
          : {}),
        ...(uniteId ? { uniteId } : {}),
        ...(employeeId ? { teacherId: employeeId } : {}),
        ...(state ? { state } : {}),
        ...(debut || fin
          ? { date: { ...(debut ? { gte: debut } : {}), ...(fin ? { lte: fin } : {}) } }
          : {}),
        ...filtreClassId(perimetre),
      },
      include: INCLUDE,
      // Départage par `id` : deux épreuves le même jour changeraient d'ordre
      // d'un rafraîchissement à l'autre, et le rang déduit avec elles.
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
    });

    // Le rang se calcule par (classe, unité, type, période) — jamais stocké.
    const parSerie = new Map();
    for (const e of rows) {
      const cle = `${e.classId}|${e.uniteId}|${e.kind}|${e.periodId}`;
      if (!parSerie.has(cle)) parSerie.set(cle, []);
      parSerie.get(cle).push(e);
    }

    // COMBIEN D'ÉPREUVES LA CLASSE SUBIT CE JOUR-LÀ.
    //
    // Une liste fait perdre ce qu'un calendrier montre : validées une par une,
    // trois épreuves d'un même mardi paraissent chacune raisonnable. Le compte
    // voyage donc avec la ligne, et il porte sur TOUTE la journée de la classe
    // — pas seulement sur les lignes que le filtre a laissées passer.
    const memeJour = await voisinesDuLot(scope, rows);

    return {
      evaluations: rows.map((e) => {
        const cle = `${e.classId}|${e.uniteId}|${e.kind}|${e.periodId}`;
        const jour = dayKey(e.date);
        return {
          ...e,
          date: jour,
          rang: rangDe(parSerie.get(cle), e.id),
          chargeDuJour: memeJour.get(`${e.classId}|${jour}`) ?? 1,
        };
      }),
    };
  },

  /**
   * Trancher plusieurs évaluations d'un coup.
   *
   * Ligne par ligne, en rendant ce qui a échoué : une décision groupée qui
   * s'arrête à la première erreur laisse la moitié du lot dans un état que
   * personne n'a choisi, et l'écran ne sait plus quoi afficher.
   */
  async deciderPlusieurs(scope, { ids, state, note }, auteur) {
    const faits = [];
    const echecs = [];
    for (const id of ids) {
      try {
        const r = await this.decider(scope, id, { state, note }, auteur);
        faits.push(r.evaluation.id);
      } catch (e) {
        echecs.push({ id, message: e?.message ?? 'Échec' });
      }
    }
    return { faits, echecs };
  },

  /** Éprouver une date SANS l'enregistrer — ce que l'écran fait pendant la saisie. */
  async verifier(scope, { academicYearId, classId, uniteId, kind, date, id }, perimetre) {
    assertClasseDansPerimetre(perimetre, classId);
    // La même règle qu'à la création : sans elle, l'écran annoncerait « rien à
    // signaler » sur une matière que l'enregistrement refusera.
    await assertSaMatiere(scope, perimetre, { classId, uniteId });
    const klass = await prisma.class.findUnique({
      where: { id: classId }, select: { levelId: true, schoolId: true },
    });
    if (!klass || klass.schoolId !== scope) throw new NotFoundError('Classe introuvable');
    const j = await jugement(scope, {
      academicYearId, classId, levelId: klass.levelId, uniteId, kind, date, id,
    });
    return {
      periode: j.periode,
      refus: j.refus,
      signaux: j.signaux,
      quota: j.quota,
      deja: j.dejaDeCeType,
    };
  },

  /**
   * Déclarer une évaluation. Elle part en `proposed` : rien n'est annoncé sans
   * qu'un regard sur la semaine de la classe l'ait approuvé.
   */
  async create(scope, data, perimetre, auteur) {
    assertClasseDansPerimetre(perimetre, data.classId);
    await assertSaMatiere(scope, perimetre, { classId: data.classId, uniteId: data.uniteId });
    await assertYearWritable(data.academicYearId, scope);

    const [klass, unite, matiere] = await Promise.all([
      prisma.class.findUnique({
        where: { id: data.classId },
        select: { id: true, displayName: true, levelId: true, schoolId: true },
      }),
      prisma.unite.findUnique({
        where: { id: data.uniteId },
        select: { id: true, labelFr: true, colorBg: true, schoolId: true },
      }),
      data.subjectId
        ? prisma.subject.findUnique({
          where: { id: data.subjectId },
          select: { id: true, labelFr: true, schoolId: true },
        })
        : null,
    ]);
    if (!klass || klass.schoolId !== scope) throw new NotFoundError('Classe introuvable');
    if (!unite || unite.schoolId !== scope) throw new NotFoundError('Unité introuvable');
    if (data.subjectId && (!matiere || matiere.schoolId !== scope)) {
      throw new NotFoundError('Matière introuvable');
    }

    const j = await jugement(scope, {
      academicYearId: data.academicYearId,
      classId: klass.id,
      levelId: klass.levelId,
      uniteId: unite.id,
      kind: data.kind,
      date: data.date,
    });
    // ICI on refuse : une épreuve un dimanche ou hors de sa période ne veut
    // rien dire. Les SIGNAUX, eux, passent — c'est au valideur d'en juger.
    if (j.refus.length) throw new BadRequestError(j.refus.map((r) => r.label).join(' · '));

    const enseignant = auteur?.employeeId
      ? await prisma.employee.findUnique({
        where: { id: auteur.employeeId },
        select: { id: true, firstName: true, lastName: true },
      })
      : null;

    const row = await prisma.evaluation.create({
      data: {
        schoolId: scope,
        academicYearId: data.academicYearId,
        classId: klass.id,
        classLabel: klass.displayName,
        uniteId: unite.id,
        uniteLabel: unite.labelFr,
        uniteColorBg: unite.colorBg ?? null,
        subjectId: matiere?.id ?? null,
        subjectLabel: matiere?.labelFr ?? null,
        periodId: j.periode?.id ?? null,
        kind: data.kind,
        date: toDay(data.date),
        startTime: data.startTime ?? null,
        duration: data.duration ?? null,
        title: data.title,
        description: data.description ?? null,
        state: 'proposed',
        // L'ENSEIGNANT DE L'ÉPREUVE — null quand le compte n'est rattaché à
        // aucun employé. On ne met PAS le nom de l'utilisateur à la place :
        // ce champ répond « qui fait passer ce contrôle », et l'administration
        // qui saisit pour autrui n'en est pas la réponse.
        teacherId: enseignant?.id ?? null,
        teacherLabel: enseignant
          ? `${enseignant.lastName} ${enseignant.firstName}`.trim()
          : null,
        // QUI A DÉCLARÉ — toujours renseigné, c'est la personne devant l'écran.
        createdById: auteur?.id ?? null,
        createdByLabel: nomDe(auteur),
      },
      include: INCLUDE,
    });
    return { evaluation: { ...row, date: dayKey(row.date) }, signaux: j.signaux };
  },

  /**
   * Modifier. Déplacer la date d'une évaluation VALIDÉE la renvoie en attente :
   * ce qui avait été approuvé, c'était une date.
   */
  async update(scope, id, data, perimetre, auteur) {
    const row = await charger(scope, id);
    if (row.classId) assertClasseDansPerimetre(perimetre, row.classId);
    await assertYearWritable(row.academicYearId, scope);

    // Seul l'auteur — ou quelqu'un qui voit toutes les classes — modifie une
    // évaluation : le professeur d'arabe n'a pas à déplacer celle de français.
    if (!perimetre.toutes && row.teacherId && row.teacherId !== perimetre.employeeId) {
      throw new ForbiddenError("Cette évaluation a été déclarée par un autre enseignant.");
    }

    const nouvelEtat = etatApresModification(row, data);
    const date = 'date' in data ? toDay(data.date) : row.date;

    let periodId = row.periodId;
    let signalees = [];
    if ('date' in data) {
      const j = await jugement(scope, {
        academicYearId: row.academicYearId,
        classId: row.classId,
        levelId: row.class?.levelId,
        uniteId: row.uniteId,
        kind: row.kind,
        date,
        id: row.id,
      });
      if (j.refus.length) throw new BadRequestError(j.refus.map((r) => r.label).join(' · '));
      periodId = j.periode?.id ?? null;
      signalees = j.signaux;
    }

    const maj = await prisma.evaluation.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.startTime !== undefined ? { startTime: data.startTime } : {}),
        ...(data.duration !== undefined ? { duration: data.duration } : {}),
        ...('date' in data ? { date, periodId } : {}),
        state: nouvelEtat,
        // Une évaluation qui repasse en attente perd sa décision : la garder
        // laisserait croire qu'un responsable a approuvé la NOUVELLE date.
        ...(nouvelEtat === 'proposed' && row.state === 'validated'
          ? { decidedById: null, decidedByLabel: null, decidedAt: null, decisionNote: null }
          : {}),
      },
      include: INCLUDE,
    });
    return {
      evaluation: { ...maj, date: dayKey(maj.date) },
      signaux: signalees,
      renvoyeeEnAttente: nouvelEtat === 'proposed' && row.state === 'validated',
    };
  },

  /**
   * Trancher : annoncer, ou refuser avec son motif.
   *
   * Le refus n'efface rien — « pourquoi mon contrôle n'a-t-il pas été
   * annoncé » se pose des semaines plus tard.
   */
  async decider(scope, id, { state, note }, auteur) {
    if (!['validated', 'refused'].includes(state)) {
      throw new BadRequestError('Décision inconnue');
    }
    const row = await charger(scope, id);
    await assertYearWritable(row.academicYearId, scope);

    const maj = await prisma.evaluation.update({
      where: { id },
      data: {
        state,
        decidedById: auteur?.id ?? null,
        decidedByLabel: nomDe(auteur),
        decidedAt: new Date(),
        decisionNote: note?.trim() || null,
      },
      include: INCLUDE,
    });
    return { evaluation: { ...maj, date: dayKey(maj.date) } };
  },

  async remove(scope, id, perimetre) {
    const row = await charger(scope, id);
    if (row.classId) assertClasseDansPerimetre(perimetre, row.classId);
    await assertYearWritable(row.academicYearId, scope);
    if (!perimetre.toutes && row.teacherId && row.teacherId !== perimetre.employeeId) {
      throw new ForbiddenError("Cette évaluation a été déclarée par un autre enseignant.");
    }
    await prisma.evaluation.delete({ where: { id } });
  },

  /**
   * LA GRILLE DE PROGRAMMATION : une classe, une période, matière par matière.
   *
   * ------------------------------------------------------------------------
   * LES COLONNES VIENNENT DU QUOTA, PAS DE CE QUI EST POSÉ.
   * ------------------------------------------------------------------------
   *
   * La programmation dit « 3 contrôles continus et 1 activité intégrée » : la
   * grille affiche donc CC 1, CC 2, CC 3, AI 1 — même vides. C'est tout
   * l'intérêt par rapport à une liste : ce qui MANQUE se voit, et une liste ne
   * montre jamais un manque.
   *
   * Chaque créneau reçoit l'épreuve de son rang, déduit de l'ordre des dates.
   * Une épreuve au-delà du quota — le cinquième contrôle sur quatre prévus —
   * n'a pas de colonne : elle est rendue à part plutôt que masquée, sinon on
   * aurait posé une épreuve qui n'apparaît nulle part.
   */
  async grille(scope, { classId, academicYearId, periodId }, perimetre) {
    assertClasseDansPerimetre(perimetre, classId);

    const klass = await prisma.class.findUnique({
      where: { id: classId },
      select: {
        id: true, displayName: true, schoolId: true,
        level: { select: { id: true, labelFr: true, cycle: true } },
      },
    });
    if (!klass || klass.schoolId !== scope) throw new NotFoundError('Classe introuvable');

    const periodes = await prisma.period.findMany({
      where: { academicYearId, cycle: klass.level?.cycle },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    if (!periodes.length) {
      return { class: klass, periodes: [], periodeId: null, lignes: [], raison: 'aucune-periode' };
    }
    // La période demandée, sinon celle d'aujourd'hui, sinon la première : on
    // ouvre l'écran sur le trimestre en cours, pas sur celui de septembre.
    const aujourd = new Date();
    const periode = periodes.find((x) => x.id === periodId)
      ?? periodes.find((x) => x.startDate <= aujourd && x.endDate >= aujourd)
      ?? periodes[0];

    /**
     * SES unités, quand il n'a pas le droit de tout voir.
     *
     * La classe était déjà filtrée ; les unités ne l'étaient pas. Le professeur
     * de français y voyait donc les lignes d'arabe, de maths et du reste — des
     * matières qu'il ne peut ni dater ni modifier, et dont les épreuves ne le
     * regardent pas.
     *
     * `null` veut dire « toutes » : c'est le cas de la vie scolaire et du
     * responsable pédagogique, qui viennent précisément voir l'ensemble.
     */
    const siennes = perimetre?.toutes || !perimetre?.employeeId
      ? null
      : new Set(
        (await prisma.teachingAssignment.findMany({
          where: { schoolId: scope, classId, employeeId: perimetre.employeeId },
          select: { uniteId: true },
        })).map((a) => a.uniteId)
      );

    // La programmation du niveau pour cette période : les unités et leurs quotas.
    const programmes = await prisma.programmationUnite.findMany({
      where: {
        schoolId: scope,
        academicYearId,
        levelId: klass.level?.id,
        periodId: periode.id,
        ...(siennes ? { uniteId: { in: [...siennes] } } : {}),
      },
      include: {
        unite: { select: { id: true, labelFr: true, labelAr: true, colorBg: true } },
        evaluations: { select: { kind: true, nombre: true, coef: true } },
        // LES MATIÈRES ACTIVES. Une matière qui pèse dans la moyenne — interne
        // ou Massar — doit bien être notée : elle obtient donc sa propre rangée
        // de créneaux, avec ses propres dates. Une matière désactivée garde sa
        // valeur mais ne pèse pas, et n'appelle donc aucune épreuve.
        matieres: {
          where: { OR: [{ coefInterneActive: true }, { coefMassarActive: true }] },
          include: { subject: { select: { id: true, labelFr: true, labelAr: true } } },
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });

    const posees = await prisma.evaluation.findMany({
      where: {
        schoolId: scope,
        academicYearId,
        classId,
        periodId: periode.id,
        ...(siennes ? { uniteId: { in: [...siennes] } } : {}),
      },
      include: INCLUDE,
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });

    // Rangées par (unité, type) et triées par DATE : le rang d'une épreuve est
    // sa position dans sa série, jamais un numéro qu'on lui aurait donné.
    // Indexées par (unité, MATIÈRE, type) : deux matières d'une même unité ont
    // chacune leur série, et donc chacune leur CC 1. Les confondre ferait
    // compter le contrôle de lecture comme le premier de l'expression écrite.
    const parSerie = new Map();
    for (const e of posees) {
      if (e.state === 'refused') continue;
      const cle = `${e.uniteId}|${e.subjectId ?? ''}|${e.kind}`;
      if (!parSerie.has(cle)) parSerie.set(cle, []);
      parSerie.get(cle).push(e);
    }

    // Les créneaux d'une SÉRIE — (unité, matière) — d'après le quota de l'unité.
    const creneauxDe = (pu, quotas, subjectId) => {
      const colonnes = [];
      const horsQuota = [];
      for (const k of EVALUATION_KINDS) {
        const q = quotas.get(k.code);
        const nombre = Number(q?.nombre ?? 0);
        if (!nombre) continue;
        const serie = parSerie.get(`${pu.uniteId}|${subjectId ?? ''}|${k.code}`) ?? [];
        for (let i = 0; i < nombre; i += 1) {
          const e = serie[i];
          colonnes.push({
            kind: k.code,
            kindLabel: k.label,
            rang: i + 1,
            coef: q?.coef ?? 1,
            evaluation: e ? { ...e, date: dayKey(e.date) } : null,
          });
        }
        for (const e of serie.slice(nombre)) {
          horsQuota.push({ ...e, date: dayKey(e.date), kindLabel: k.label });
        }
      }
      return { colonnes, horsQuota };
    };

    const lignes = programmes.map((pu) => {
      const quotas = new Map(pu.evaluations.map((q) => [q.kind, q]));
      const evaluees = pu.matieres ?? [];

      // UNE LIGNE PAR MATIÈRE ÉVALUÉE. Le quota de l'unité s'applique à
      // chacune : « 4 contrôles d'arabe » veut dire quatre par matière
      // contrôlée, pas quatre à se partager — sinon la lecture et l'expression
      // écrite se disputeraient les mêmes créneaux.
      const matieres = evaluees.map((m) => ({
        subject: m.subject,
        ...creneauxDe(pu, quotas, m.subjectId),
      }));

      // La ligne de l'unité elle-même : ses épreuves à elle, celles qui ne
      // visent aucune matière. Elle reste visible même quand des matières sont
      // évaluées — une école peut poser un examen d'unité ET des contrôles par
      // matière.
      const propre = creneauxDe(pu, quotas, null);

      return {
        unite: pu.unite,
        base: pu.base,
        matieres,
        // Compatibilité : les écrans qui lisent `colonnes` continuent de voir
        // les créneaux de l'unité.
        colonnes: propre.colonnes,
        horsQuota: [
          ...propre.horsQuota,
          ...matieres.flatMap((m) => m.horsQuota.map((e) => ({ ...e, subject: m.subject }))),
        ],
      };
    });

    return {
      class: klass,
      periodes,
      periodeId: periode.id,
      lignes,
      // Les refusées ne prennent aucun créneau, mais elles ne disparaissent pas
      // pour autant : « pourquoi mon contrôle n'a-t-il pas été annoncé » se
      // pose des semaines plus tard.
      refusees: posees.filter((e) => e.state === 'refused').map((e) => ({ ...e, date: dayKey(e.date) })),
      enAttente: posees.filter((e) => e.state === 'proposed').length,
    };
  },

  /* ============================================================= LES NOTES */

  /**
   * La feuille de notes d'une épreuve : la classe, et ce qui est déjà saisi.
   *
   * Rend TOUJOURS la liste des élèves, même vierge — c'est le même écran qui
   * sert à saisir et à relire, et deux formes de réponse obligeraient l'écran
   * à s'en occuper.
   */
  async feuilleNotes(scope, id, perimetre) {
    const evaluation = await charger(scope, id);
    assertSeanceOuEvaluation(perimetre, evaluation);

    const [eleves, notes, base] = await Promise.all([
      elevesDe(evaluation.classId),
      prisma.evaluationNote.findMany({ where: { evaluationId: id } }),
      baremeDe(scope, evaluation),
    ]);

    const parEleve = new Map(notes.map((n) => [n.studentId, n]));
    return {
      evaluation: { ...evaluation, date: dayKey(evaluation.date) },
      base,
      eleves: eleves.map((e) => ({ ...e, note: parEleve.get(e.id) ?? null })),
      resume: moyenneEpreuve(notes, { base }),
      // Combien restent à corriger : sans ce chiffre, une moyenne calculée sur
      // trois copies a l'air d'être celle de la classe.
      attendus: eleves.length,
    };
  },

  /**
   * Enregistrer les notes.
   *
   * Le lot ENTIER, comme la feuille d'appel : on corrige une pile de copies
   * puis on enregistre d'un geste. Une note effacée retire sa ligne — « pas
   * encore saisie » doit pouvoir se retrouver, sinon corriger une faute de
   * frappe obligerait à inventer un zéro.
   */
  async enregistrerNotes(scope, id, { notes = [] }, perimetre, auteur) {
    const evaluation = await charger(scope, id);
    assertSeanceOuEvaluation(perimetre, evaluation);
    await assertYearWritable(evaluation.academicYearId, scope);

    // Une épreuve REFUSÉE n'a pas eu lieu : elle n'a pas de notes à recevoir.
    if (evaluation.state === 'refused') {
      throw new BadRequestError(
        "Cette évaluation a été refusée : elle n'a pas eu lieu, et ne peut pas être notée."
      );
    }

    const base = await baremeDe(scope, evaluation);
    const eleves = await elevesDe(evaluation.classId);
    const connus = new Set(eleves.map((e) => e.id));
    const parEleve = new Map(eleves.map((e) => [e.id, e]));

    for (const n of notes) {
      if (!connus.has(n.studentId)) {
        throw new BadRequestError("Un élève noté n'est pas inscrit dans cette classe");
      }
      if (!n.absent && !noteValide(n.value, base)) {
        throw new BadRequestError(`Une note doit être comprise entre 0 et ${base}`);
      }
    }

    const nom = nomDe(auteur);
    await prisma.$transaction(async (tx) => {
      for (const n of notes) {
        const vide = !n.absent && (n.value == null || n.value === '')
          && !(n.appreciation ?? '').trim();
        if (vide) {
          // Rien à dire de cet élève : on retire la ligne plutôt que d'en
          // garder une vide, qui compterait comme « traité ».
          await tx.evaluationNote.deleteMany({
            where: { evaluationId: id, studentId: n.studentId },
          });
          continue;
        }
        const donnees = {
          // Un absent n'a PAS de note : la garder ferait réapparaître un
          // chiffre le jour où l'on décoche la case.
          value: n.absent || n.value == null || n.value === '' ? null : Number(n.value),
          absent: Boolean(n.absent),
          appreciation: n.appreciation?.trim() || null,
          savedById: auteur?.id ?? null,
          savedByLabel: nom,
        };
        await tx.evaluationNote.upsert({
          where: { evaluationId_studentId: { evaluationId: id, studentId: n.studentId } },
          create: {
            schoolId: scope,
            evaluationId: id,
            studentId: n.studentId,
            enrollmentId: parEleve.get(n.studentId)?.enrollmentId ?? null,
            ...donnees,
          },
          update: donnees,
        });
      }
    });

    const finales = await prisma.evaluationNote.findMany({ where: { evaluationId: id } });
    return { resume: moyenneEpreuve(finales, { base }), base, enregistrees: finales.length };
  },

  /** La file du valideur : ce qui attend une décision. */
  async enAttente(scope, { academicYearId } = {}) {
    const rows = await prisma.evaluation.findMany({
      where: { schoolId: scope, state: 'proposed', ...(academicYearId ? { academicYearId } : {}) },
      include: INCLUDE,
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });
    return { evaluations: rows.map((e) => ({ ...e, date: dayKey(e.date) })) };
  },
};

/**
 * Refuse une matière qu'on n'enseigne pas dans cette classe.
 *
 * LA CLASSE NE SUFFIT PAS, et c'est la même leçon que pour l'appel. Un
 * professeur affecté au français d'un CE1 a cette classe dans son périmètre ;
 * il pouvait donc y déclarer un contrôle d'ARABE, qui apparaîtrait au
 * calendrier sous le nom de personne et occuperait une journée que le
 * professeur d'arabe croyait libre.
 *
 * L'écran ne lui proposait déjà que ses propres matières — mais un filtre
 * d'écran que le serveur n'applique pas est une décoration, et c'est
 * exactement ce que ce dépôt corrige partout ailleurs.
 *
 * La permission de tout voir passe outre : le responsable pédagogique inscrit
 * un examen officiel sans enseigner quoi que ce soit.
 */
async function assertSaMatiere(scope, perimetre, { classId, uniteId }) {
  if (perimetre?.toutes) return;
  if (!perimetre?.employeeId) {
    throw new ForbiddenError(
      "Ce compte n'est rattaché à aucun employé : il n'enseigne aucune matière."
    );
  }
  const sienne = await prisma.teachingAssignment.findFirst({
    where: { schoolId: scope, classId, uniteId, employeeId: perimetre.employeeId },
    select: { id: true },
  });
  if (!sienne) {
    throw new ForbiddenError(
      "Vous n'enseignez pas cette matière dans cette classe : l'évaluation revient à l'enseignant qui l'assure."
    );
  }
}

/**
 * Pour chaque (classe, jour) présent dans le lot, combien d'épreuves la classe
 * subit ce jour-là — refusées exclues, puisqu'elles n'auront pas lieu.
 *
 * UNE requête pour tout le lot : une par ligne ferait cinquante allers-retours
 * pour afficher une file de cinquante.
 */
async function voisinesDuLot(scope, rows) {
  const out = new Map();
  if (!rows.length) return out;

  const classIds = [...new Set(rows.map((r) => r.classId).filter(Boolean))];
  const dates = rows.map((r) => r.date).filter(Boolean);
  if (!classIds.length || !dates.length) return out;

  const toutes = await prisma.evaluation.findMany({
    where: {
      schoolId: scope,
      classId: { in: classIds },
      date: { gte: new Date(Math.min(...dates)), lte: new Date(Math.max(...dates)) },
      state: { not: 'refused' },
    },
    select: { classId: true, date: true },
  });
  for (const e of toutes) {
    const cle = `${e.classId}|${dayKey(e.date)}`;
    out.set(cle, (out.get(cle) ?? 0) + 1);
  }
  return out;
}

/**
 * Le barème de l'unité, tel que la programmation le fixe.
 *
 * Sur 10 ou sur 20 selon l'école, et par unité : l'arabe peut se noter sur 10
 * quand les maths se notent sur 20. Faute de programmation, on retient 20 —
 * c'est le barème par défaut du secondaire, et refuser la saisie parce qu'une
 * ligne de paramétrage manque serait disproportionné.
 */
async function baremeDe(scope, evaluation) {
  if (!evaluation.periodId || !evaluation.uniteId) return 20;
  const klass = evaluation.class
    ?? await prisma.class.findUnique({
      where: { id: evaluation.classId ?? '' }, select: { levelId: true },
    });
  if (!klass?.levelId) return 20;
  const pu = await prisma.programmationUnite.findFirst({
    where: {
      schoolId: scope,
      academicYearId: evaluation.academicYearId,
      levelId: klass.levelId,
      periodId: evaluation.periodId,
      uniteId: evaluation.uniteId,
    },
    select: { base: true },
  });
  return Number(pu?.base ?? 20);
}

/** Les élèves de la classe, dans l'ordre du cahier d'appel. */
async function elevesDe(classId) {
  if (!classId) return [];
  const rows = await prisma.enrollment.findMany({
    where: {
      classId,
      status: 'active',
      student: { status: 'active' },
    },
    select: {
      id: true,
      student: { select: { id: true, firstName: true, lastName: true, masarCode: true } },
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
 * Qui peut toucher aux notes d'une épreuve.
 *
 * Les mêmes que pour l'épreuve elle-même : sa classe, sa matière, et sa propre
 * déclaration. Corriger les copies d'un collègue n'a pas plus de sens que
 * déplacer sa date.
 */
function assertSeanceOuEvaluation(perimetre, evaluation) {
  if (perimetre?.toutes) return;
  if (evaluation.classId) assertClasseDansPerimetre(perimetre, evaluation.classId);
  if (evaluation.teacherId && evaluation.teacherId !== perimetre?.employeeId) {
    throw new ForbiddenError(
      "Cette évaluation a été déclarée par un autre enseignant : ses notes lui reviennent."
    );
  }
}
