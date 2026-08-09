import {
  prisma, NotFoundError, ForbiddenError, BadRequestError, assertYearWritable,
} from '@boti/core';

/**
 * La maquette horaire : combien d'heures chaque niveau doit à chaque unité,
 * par semaine.
 *
 * Deux partis pris gouvernent ce fichier.
 *
 * 1. ON REND TOUTES LES UNITÉS, même celles à zéro. Une maquette se REMPLIT,
 *    elle ne se construit pas ligne par ligne : le responsable pédagogique a
 *    sous les yeux la grille officielle et recopie une colonne de chiffres.
 *    Obliger à « ajouter une unité » avant de saisir son volume aurait ajouté
 *    un geste par ligne pour rien.
 *
 * 2. ZÉRO NE SE STOCKE PAS. Une ligne en base veut dire « ce niveau enseigne
 *    cette unité » ; zéro veut dire l'inverse, et le garder remplirait la table
 *    de lignes qui ne disent rien. La lecture rebouche les trous avec 0, donc
 *    l'écran ne voit pas la différence — mais une requête « quelles unités le
 *    CE1 enseigne-t-il ? » reste juste.
 */

async function assertLevel(levelId) {
  const level = await prisma.level.findUnique({ where: { id: levelId } });
  if (!level) throw new NotFoundError('Niveau introuvable');
  return level;
}

async function assertYear(scope, academicYearId) {
  const year = await prisma.academicYear.findUnique({
    where: { id: academicYearId },
    select: { id: true, schoolId: true, label: true },
  });
  if (!year) throw new NotFoundError('Année scolaire introuvable');
  if (year.schoolId !== scope) {
    throw new ForbiddenError("L'année appartient à un autre établissement");
  }
  return year;
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Les séances d'une ligne, renumérotées de 0 à n-1.
 *
 * Le rang est REFAIT à chaque enregistrement plutôt que repris du client :
 * supprimer la troisième séance de six laisserait sinon un trou, et deux
 * séances au même rang violeraient la contrainte d'unicité sans que
 * l'utilisateur comprenne pourquoi.
 */
function seancesDe(ligne) {
  return (ligne.seances ?? []).map((x, i) => ({
    order: i,
    minutes: Math.round(Number(x.minutes) || 0),
    label: x.label ?? null,
  }));
}

export const maquetteService = {
  /**
   * La grille d'un niveau : toutes les unités actives, avec leurs heures.
   *
   * Le TOTAL est calculé, jamais stocké — il se déduit des lignes, et une
   * valeur figée se mettrait à mentir dès la première correction. Même
   * raisonnement que pour le taux d'assiduité.
   */
  async get(scope, { academicYearId, levelId }) {
    const [year, level] = await Promise.all([
      assertYear(scope, academicYearId),
      assertLevel(levelId),
    ]);

    const [unites, rows] = await Promise.all([
      prisma.unite.findMany({
        where: { schoolId: scope, isActive: true },
        // Le `id` départage : deux unités de même rang sortiraient sinon dans
        // un ordre arbitraire, différent d'une lecture à l'autre.
        orderBy: [{ order: 'asc' }, { labelFr: 'asc' }, { id: 'asc' }],
        select: { id: true, labelFr: true, labelAr: true, colorBg: true, colorText: true },
      }),
      prisma.maquetteHoraire.findMany({
        where: { schoolId: scope, academicYearId, levelId },
        include: { seances: { orderBy: [{ order: 'asc' }, { id: 'asc' }] } },
      }),
    ]);

    const byUnite = new Map(rows.map((r) => [r.uniteId, r]));
    const lignes = unites.map((u) => {
      const r = byUnite.get(u.id);
      const seances = (r?.seances ?? []).map((x) => ({
        order: x.order, minutes: x.minutes, label: x.label ?? null,
      }));
      const heures = r?.heures ?? 0;
      // L'écart est CALCULÉ, jamais stocké : il se déduit des deux colonnes, et
      // une valeur figée mentirait dès la première correction.
      const minutesPlacees = seances.reduce((sum, x) => sum + x.minutes, 0);
      return {
        unite: u,
        heures,
        note: r?.note ?? null,
        id: r?.id ?? null,
        seances,
        minutesPlacees,
        // Positif = il manque des séances ; négatif = on en a mis trop.
        ecartMinutes: Math.round(heures * 60) - minutesPlacees,
      };
    });

    return {
      year,
      level,
      lignes,
      total: round2(lignes.reduce((s, l) => s + l.heures, 0)),
      // Combien de lignes ne tombent pas juste. JAMAIS bloquant — une école
      // saisit sa grille en plusieurs fois, et refuser l'enregistrement
      // l'empêcherait de sauvegarder un travail à moitié fait. C'est un
      // avertissement, et c'est ce chiffre que l'écran affiche.
      incoherentes: lignes.filter((l) => l.heures > 0 && l.ecartMinutes !== 0).length,
      seancesTotal: lignes.reduce((s, l) => s + l.seances.length, 0),
      // Combien d'unités sont réellement enseignées — le chiffre qu'on regarde
      // pour savoir si la grille a été remplie ou juste ouverte.
      enseignees: lignes.filter((l) => l.heures > 0).length,
    };
  },

  /**
   * Enregistrer la grille d'un niveau, D'UN SEUL GESTE.
   *
   * Une maquette est UNE décision : « voilà la répartition de l'année ». La
   * saisir unité par unité laisserait une grille à moitié enregistrée si l'une
   * des requêtes échouait, et une grille à moitié enregistrée se lit comme une
   * grille voulue — personne ne verrait qu'il manque trois lignes.
   *
   * Zéro SUPPRIME la ligne : voir l'en-tête du fichier.
   */
  async save(scope, { academicYearId, levelId, lignes }) {
    await assertYear(scope, academicYearId);
    await assertLevel(levelId);
    await assertYearWritable(academicYearId, scope);

    const uniteIds = lignes.map((l) => l.uniteId);
    if (new Set(uniteIds).size !== uniteIds.length) {
      throw new BadRequestError('La même unité apparaît deux fois dans la grille');
    }

    const connues = await prisma.unite.findMany({
      where: { id: { in: uniteIds }, schoolId: scope },
      select: { id: true },
    });
    if (connues.length !== uniteIds.length) {
      throw new BadRequestError("Une des unités est introuvable dans cet établissement");
    }

    const aGarder = lignes.filter((l) => Number(l.heures) > 0);
    const aRetirer = lignes.filter((l) => !(Number(l.heures) > 0)).map((l) => l.uniteId);

    await prisma.$transaction([
      ...(aRetirer.length
        ? [prisma.maquetteHoraire.deleteMany({
            where: { schoolId: scope, academicYearId, levelId, uniteId: { in: aRetirer } },
          })]
        : []),
      ...aGarder.map((l) =>
        prisma.maquetteHoraire.upsert({
          where: {
            academicYearId_levelId_uniteId: { academicYearId, levelId, uniteId: l.uniteId },
          },
          create: {
            schoolId: scope,
            academicYearId,
            levelId,
            uniteId: l.uniteId,
            heures: round2(l.heures),
            note: l.note ?? null,
            seances: { create: seancesDe(l) },
          },
          update: {
            heures: round2(l.heures),
            note: l.note ?? null,
            // REMPLACÉES, pas fusionnées : passer de six séances à quatre est
            // UNE décision, et une fusion laisserait les deux dernières
            // orphelines sans que personne ne les voie.
            seances: { deleteMany: {}, create: seancesDe(l) },
          },
        })),
    ]);

    return this.get(scope, { academicYearId, levelId });
  },

  /**
   * Recopier la grille d'un niveau sur un autre.
   *
   * Le CE2 reprend presque toujours le CE1, à une heure près. Ressaisir sept
   * lignes identiques est exactement la corvée qui fait qu'on ne remplit pas
   * la maquette du tout.
   *
   * REFUSE si la cible est déjà remplie : écraser le travail de quelqu'un en
   * silence est pire que de refuser. À l'école de vider d'abord.
   */
  async copyLevel(scope, { academicYearId, fromLevelId, toLevelId }) {
    if (fromLevelId === toLevelId) {
      throw new BadRequestError('Le niveau source et le niveau cible sont identiques');
    }
    await assertYear(scope, academicYearId);
    await assertLevel(fromLevelId);
    await assertLevel(toLevelId);
    await assertYearWritable(academicYearId, scope);

    const [source, cible] = await Promise.all([
      prisma.maquetteHoraire.findMany({
        where: { schoolId: scope, academicYearId, levelId: fromLevelId },
        include: { seances: { orderBy: { order: 'asc' } } },
      }),
      prisma.maquetteHoraire.count({
        where: { schoolId: scope, academicYearId, levelId: toLevelId },
      }),
    ]);
    if (!source.length) throw new BadRequestError('Le niveau source a une grille vide');
    if (cible > 0) {
      throw new BadRequestError(
        `Le niveau cible a déjà ${cible} ligne(s). Videz sa grille avant de recopier.`
      );
    }

    // `createMany` ne sait pas créer les enfants : une création par ligne,
    // dans une transaction. Recopier la grille sans ses séances aurait donné
    // une maquette qui a l'air complète et qu'aucun générateur ne peut lire.
    await prisma.$transaction(
      source.map((r) =>
        prisma.maquetteHoraire.create({
          data: {
            schoolId: scope,
            academicYearId,
            levelId: toLevelId,
            uniteId: r.uniteId,
            heures: r.heures,
            order: r.order,
            note: r.note,
            seances: {
              create: r.seances.map((x) => ({
                order: x.order, minutes: x.minutes, label: x.label,
              })),
            },
          },
        })),
    );

    return this.get(scope, { academicYearId, levelId: toLevelId });
  },

  /**
   * Toute l'école d'un coup d'œil : chaque niveau et son total hebdomadaire.
   *
   * C'est LE tableau qu'on regarde en septembre — celui qui montre le niveau
   * dont la grille est restée vide. Une maquette par niveau, consultée niveau
   * par niveau, laisserait précisément ce trou invisible.
   */
  async overview(scope, { academicYearId }) {
    await assertYear(scope, academicYearId);

    const [levels, rows] = await Promise.all([
      prisma.level.findMany({
        where: { isActive: true },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
        select: { id: true, labelFr: true, cycle: true },
      }),
      prisma.maquetteHoraire.groupBy({
        by: ['levelId'],
        where: { schoolId: scope, academicYearId },
        _sum: { heures: true },
        _count: { _all: true },
      }),
    ]);

    const byLevel = new Map(rows.map((r) => [r.levelId, r]));
    return {
      levels: levels.map((l) => {
        const r = byLevel.get(l.id);
        return {
          ...l,
          total: round2(r?._sum.heures ?? 0),
          unites: r?._count._all ?? 0,
          // Ce que l'écran colore en rouge : une grille jamais remplie.
          vide: !r || r._count._all === 0,
        };
      }),
    };
  },
};
