import {
  prisma, NotFoundError, ForbiddenError, BadRequestError, ConflictError, assertYearWritable,
} from '@boti/core';

/**
 * La programmation pédagogique : comment un niveau est noté, période par
 * période.
 *
 * Le principe qui gouverne ce fichier : LES TYPES D'ÉVALUATION VIENNENT DU
 * NIVEAU. `Level.evaluationKinds` dit lesquels s'appliquent, et la
 * programmation ne fait que porter leurs nombres et coefficients. Un niveau qui
 * ajoute « Examen Régional » voit sa colonne apparaître sans migration ; un
 * niveau qui le retire cesse de l'afficher. Une liste en dur ici aurait
 * contredit le paramétrage des niveaux à la première divergence.
 */

const UNITE_INCLUDE = {
  unite: {
    select: { id: true, labelFr: true, labelAr: true, labelMassar: true, isRtl: true, colorBg: true, colorText: true },
  },
  evaluations: true,
  matieres: {
    include: {
      subject: { select: { id: true, ref: true, labelFr: true, labelAr: true } },
    },
    orderBy: [{ order: 'asc' }, { id: 'asc' }],
  },
};

async function assertLevel(levelId) {
  const level = await prisma.level.findUnique({ where: { id: levelId } });
  if (!level) throw new NotFoundError('Niveau introuvable');
  return level;
}

async function assertPeriod(scope, periodId, level) {
  const period = await prisma.period.findUnique({
    where: { id: periodId },
    include: { academicYear: { select: { id: true, schoolId: true } } },
  });
  if (!period) throw new NotFoundError('Période introuvable');
  if (period.academicYear.schoolId !== scope) {
    throw new ForbiddenError('La période appartient à un autre établissement');
  }
  // Les périodes sont PAR CYCLE. Programmer un CE1 sur une période du collège
  // donnerait un bulletin daté d'un calendrier que cette classe ne suit pas.
  if (level && period.cycle !== level.cycle) {
    throw new BadRequestError(
      `La période « ${period.label} » appartient au cycle ${period.cycle}, pas à ${level.cycle}`
    );
  }
  return period;
}

/** Ne renvoyer que les types que le NIVEAU déclare, dans l'ordre du catalogue. */
function alignEvaluations(row, kinds) {
  const byKind = new Map((row.evaluations ?? []).map((e) => [e.kind, e]));
  return kinds.map((kind) => {
    const found = byKind.get(kind);
    return { kind, nombre: found?.nombre ?? 0, coef: found?.coef ?? 1 };
  });
}

export const programmationService = {
  /**
   * Tout l'écran en UN appel : les périodes du cycle, les types du niveau, les
   * unités programmées avec leur détail, et celles qu'on peut encore ajouter.
   *
   * Un appel par bloc aurait fait clignoter l'écran par morceaux et rendu
   * possible un état où les colonnes affichées ne correspondent plus aux
   * lignes chargées.
   */
  async get(scope, { levelId, periodId, academicYearId }) {
    const level = await assertLevel(levelId);

    const periods = await prisma.period.findMany({
      where: { academicYearId, cycle: level.cycle },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
    if (!periods.length) {
      // Sans période, il n'y a rien à programmer — et le dire vaut mieux que
      // rendre une liste vide qui passerait pour « rien de saisi ».
      return {
        level, periods: [], periodId: null, evaluationKinds: level.evaluationKinds ?? [],
        unites: [], available: [], reason: 'aucune-periode',
      };
    }

    const period = periodId
      ? await assertPeriod(scope, periodId, level)
      : periods[0];

    const rows = await prisma.programmationUnite.findMany({
      where: { schoolId: scope, levelId, periodId: period.id },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      include: UNITE_INCLUDE,
    });

    const kinds = level.evaluationKinds ?? [];
    const unites = rows.map((r) => ({ ...r, evaluations: alignEvaluations(r, kinds) }));

    // Ce qu'on peut encore affecter : les unités actives non déjà programmées.
    const dejaLa = new Set(rows.map((r) => r.uniteId));
    const available = (await prisma.unite.findMany({
      where: { schoolId: scope, isActive: true },
      orderBy: [{ order: 'asc' }, { labelFr: 'asc' }, { id: 'asc' }],
      select: { id: true, labelFr: true },
    })).filter((u) => !dejaLa.has(u.id));

    return {
      level,
      periods,
      periodId: period.id,
      evaluationKinds: kinds,
      unites,
      available,
      reason: kinds.length ? null : 'aucun-type-evaluation',
    };
  },

  /**
   * Affecter une unité à la programmation d'un niveau et d'une période.
   *
   * Les MATIÈRES de l'unité sont créées d'office, désactivées. Les créer à la
   * demande obligerait à deviner lesquelles existaient déjà, et une matière
   * ajoutée au référentiel après coup n'apparaîtrait jamais ici ; les créer
   * désactivées laisse le choix explicite plutôt que de faire peser dans la
   * moyenne des matières que personne n'a validées.
   */
  async attach(scope, { levelId, periodId, uniteId, academicYearId }) {
    const level = await assertLevel(levelId);
    await assertPeriod(scope, periodId, level);
    await assertYearWritable(academicYearId, scope);

    const unite = await prisma.unite.findUnique({ where: { id: uniteId } });
    if (!unite) throw new NotFoundError('Unité introuvable');
    if (unite.schoolId !== scope) {
      throw new ForbiddenError("L'unité appartient à un autre établissement");
    }

    const exists = await prisma.programmationUnite.findUnique({
      where: { levelId_periodId_uniteId: { levelId, periodId, uniteId } },
    });
    if (exists) throw new ConflictError(`« ${unite.labelFr} » est déjà programmée pour cette période`);

    const [dernier, subjects] = await Promise.all([
      prisma.programmationUnite.findFirst({
        where: { schoolId: scope, levelId, periodId },
        orderBy: { order: 'desc' },
        select: { order: true },
      }),
      prisma.subject.findMany({
        where: { schoolId: scope, uniteId, isActive: true },
        orderBy: [{ order: 'asc' }, { ref: 'asc' }],
        select: { id: true },
      }),
    ]);

    return prisma.$transaction(async (tx) => {
      const created = await tx.programmationUnite.create({
        data: {
          schoolId: scope,
          academicYearId,
          levelId,
          periodId,
          uniteId,
          order: (dernier?.order ?? -1) + 1,
          // Une ligne par type déclaré par le niveau, à zéro : l'écran affiche
          // la colonne, et l'école saisit. Pas de ligne = « type non déclaré ».
          evaluations: {
            create: (level.evaluationKinds ?? []).map((kind) => ({ kind, nombre: 0, coef: 1 })),
          },
          matieres: {
            create: subjects.map((s, i) => ({ schoolId: scope, subjectId: s.id, order: i })),
          },
        },
        include: UNITE_INCLUDE,
      });
      return created;
    });
  },

  async getUnite(scope, id) {
    const row = await prisma.programmationUnite.findUnique({ where: { id }, include: UNITE_INCLUDE });
    if (!row) throw new NotFoundError('Programmation introuvable');
    if (row.schoolId !== scope) {
      throw new ForbiddenError('La programmation appartient à un autre établissement');
    }
    return row;
  },

  /**
   * Enregistrer une ligne d'unité : barème, coefficients, et ses évaluations.
   *
   * Les évaluations sont écrites par UPSERT sur (unité, type) et non remplacées
   * en bloc : remplacer perdrait un type que le niveau vient de retirer mais que
   * l'école pourrait remettre, et surtout ferait perdre les valeurs d'un type
   * simplement absent du formulaire au moment de l'envoi.
   */
  async saveUnite(scope, id, { base, coefInterne, coefMassar, evaluations }) {
    const row = await this.getUnite(scope, id);
    await assertYearWritable(row.academicYearId, scope);

    const declares = new Set((await assertLevel(row.levelId)).evaluationKinds ?? []);
    for (const e of evaluations ?? []) {
      if (!declares.has(e.kind)) {
        throw new BadRequestError(
          `Le type « ${e.kind} » n'est pas déclaré pour ce niveau. Ajoutez-le d'abord sur l'écran des niveaux.`
        );
      }
    }

    await prisma.$transaction([
      prisma.programmationUnite.update({
        where: { id },
        data: {
          ...(base !== undefined ? { base } : {}),
          ...(coefInterne !== undefined ? { coefInterne } : {}),
          ...(coefMassar !== undefined ? { coefMassar } : {}),
        },
      }),
      ...(evaluations ?? []).map((e) =>
        prisma.programmationEvaluation.upsert({
          where: { programmationUniteId_kind: { programmationUniteId: id, kind: e.kind } },
          create: { programmationUniteId: id, kind: e.kind, nombre: e.nombre, coef: e.coef },
          update: { nombre: e.nombre, coef: e.coef },
        })),
    ]);

    return this.getUnite(scope, id);
  },

  async detach(scope, id) {
    const row = await this.getUnite(scope, id);
    await assertYearWritable(row.academicYearId, scope);
    // Les évaluations et le détail des matières partent en cascade : ils n'ont
    // aucun sens sans l'unité programmée.
    await prisma.programmationUnite.delete({ where: { id: row.id } });
  },

  /** Une matière du détail : ses deux interrupteurs et ses deux coefficients. */
  async saveMatiere(scope, id, patch) {
    const row = await prisma.programmationMatiere.findUnique({
      where: { id },
      include: { programmationUnite: { select: { academicYearId: true } } },
    });
    if (!row) throw new NotFoundError('Matière programmée introuvable');
    if (row.schoolId !== scope) {
      throw new ForbiddenError('La matière appartient à un autre établissement');
    }
    await assertYearWritable(row.programmationUnite.academicYearId, scope);

    return prisma.programmationMatiere.update({ where: { id }, data: patch });
  },

  /**
   * Réordonner les matières d'une unité : la liste COMPLÈTE, dans le nouvel
   * ordre.
   *
   * Même raison que pour les niveaux : « monte d'un cran » perd le second de
   * deux clics rapides, alors que rejouer un ordre complet donne le même
   * résultat. Les rangs sont réécrits de 0 à n-1, sans trou ni ex æquo.
   */
  async reorderMatieres(scope, uniteProgId, ids) {
    const row = await this.getUnite(scope, uniteProgId);
    await assertYearWritable(row.academicYearId, scope);

    const known = new Set(row.matieres.map((m) => m.id));
    if (ids.length !== known.size || ids.some((id) => !known.has(id))) {
      throw new BadRequestError("La liste ne correspond pas aux matières de cette unité");
    }
    await prisma.$transaction(
      ids.map((id, index) => prisma.programmationMatiere.update({ where: { id }, data: { order: index } }))
    );
    return this.getUnite(scope, uniteProgId);
  },

  /**
   * Recopier la programmation d'une période sur une autre.
   *
   * Le deuxième semestre reprend presque toujours le premier, et le ressaisir
   * unité par unité est exactement le genre de corvée qui fait qu'on ne le
   * saisit pas du tout.
   *
   * REFUSE si la cible contient déjà quelque chose : écraser silencieusement le
   * travail de quelqu'un est pire que de refuser. À l'école de vider d'abord.
   */
  async copyPeriod(scope, { levelId, fromPeriodId, toPeriodId, academicYearId }) {
    if (fromPeriodId === toPeriodId) {
      throw new BadRequestError('La période source et la période cible sont identiques');
    }
    const level = await assertLevel(levelId);
    await assertPeriod(scope, fromPeriodId, level);
    await assertPeriod(scope, toPeriodId, level);
    await assertYearWritable(academicYearId, scope);

    const [source, cible] = await Promise.all([
      prisma.programmationUnite.findMany({
        where: { schoolId: scope, levelId, periodId: fromPeriodId },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
        include: { evaluations: true, matieres: true },
      }),
      prisma.programmationUnite.count({ where: { schoolId: scope, levelId, periodId: toPeriodId } }),
    ]);
    if (!source.length) throw new BadRequestError('La période source est vide');
    if (cible > 0) {
      throw new ConflictError(
        `La période cible contient déjà ${cible} unité(s). Videz-la avant de recopier.`
      );
    }

    await prisma.$transaction(
      source.map((u) =>
        prisma.programmationUnite.create({
          data: {
            schoolId: scope,
            academicYearId,
            levelId,
            periodId: toPeriodId,
            uniteId: u.uniteId,
            base: u.base,
            coefInterne: u.coefInterne,
            coefMassar: u.coefMassar,
            order: u.order,
            evaluations: {
              create: u.evaluations.map((e) => ({ kind: e.kind, nombre: e.nombre, coef: e.coef })),
            },
            matieres: {
              create: u.matieres.map((m) => ({
                schoolId: scope,
                subjectId: m.subjectId,
                coefInterneActive: m.coefInterneActive,
                coefInterne: m.coefInterne,
                coefMassarActive: m.coefMassarActive,
                coefMassar: m.coefMassar,
                order: m.order,
              })),
            },
          },
        })),
    );

    return this.get(scope, { levelId, periodId: toPeriodId, academicYearId });
  },
};
