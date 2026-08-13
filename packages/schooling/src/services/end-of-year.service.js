import {
  prisma,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
} from '@boti/core';
import { stillOwed } from '@boti/finance';
import { refusDeDepart, derogationEffective } from '@boti/core/depart';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';
import { STUDENT_STATUS } from '../schemas/student.schema.js';
import { resolveServiceSelection } from './inscription.service.js';

export const EOY_DECISION = {
  PENDING: 'pending',
  PASSED: 'passed',
  REPEAT: 'repeat',
  DEPARTED: 'departed',
};

/**
 * Gestion de fin d'année. The decision board lists every student of the closing
 * année (fromYear) with their current decision:
 *   pending  — not decided
 *   passed   — réinscription au niveau suivant
 *   repeat   — réinscription au même niveau
 *   departed — quitte l'école (after exit docs handed over, archived)
 */
export const endOfYearService = {
  /** The board for (fromYear, toYear): each student + suggested next niveau + decision. */
  async board(scope, { fromYearId, toYearId, fromLevelId }) {
    await assertYear(scope, fromYearId);
    if (toYearId) await assertYear(scope, toYearId);

    const enrollments = await prisma.enrollment.findMany({
      where: {
        academicYearId: fromYearId,
        student: { schoolId: scope, status: STUDENT_STATUS.ACTIVE },
        ...(fromLevelId ? { levelId: fromLevelId } : {}),
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, masarCode: true } },
        level: { select: { id: true, labelFr: true, order: true } },
      },
      orderBy: [{ level: { order: 'asc' } }, { student: { lastName: 'asc' } }],
    });

    const levels = await prisma.level.findMany({ orderBy: { order: 'asc' } });
    const nextOf = buildNextLevelMap(levels);

    const studentIds = enrollments.map((e) => e.student.id);
    const decisions = await prisma.endOfYearDecision.findMany({
      where: { schoolId: scope, fromYearId, studentId: { in: studentIds } },
    });
    const decByStudent = new Map(decisions.map((d) => [d.studentId, d]));

    // Ce que chaque élève doit encore sur l'année qui se termine. C'est ce qui
    // décide d'un départ, et on l'affiche AVANT le clic : découvrir l'impayé
    // dans le message d'erreur, c'est l'apprendre trop tard.
    const soldes = await soldesDeLAnnee(scope, studentIds, fromYearId);

    // Les niveaux qui ont une grille tarifaire. Un niveau cible SANS grille
    // produira une réinscription au panier vide, donc une facture à 0 DH — et
    // une facture à zéro est une facture valide, donc rien ne le signalerait
    // plus loin dans la chaîne. L'écran le dit ici, au moment de décider.
    const avecTarif = await prisma.grilleTarif.findMany({
      where: { schoolId: scope, obligatoire: true },
      select: { levelId: true },
      distinct: ['levelId'],
    });
    const niveauxTarifes = new Set(avecTarif.map((g) => g.levelId));

    const rows = enrollments.map((e) => {
      const dec = decByStudent.get(e.student.id);
      const solde = soldes.get(e.student.id) ?? { solde: 0, echeancesDues: 0, dossierId: null };
      return {
        studentId: e.student.id,
        firstName: e.student.firstName,
        lastName: e.student.lastName,
        masarCode: e.student.masarCode,
        currentLevel: e.level ? { id: e.level.id, labelFr: e.level.labelFr } : null,
        suggestedLevelId: e.levelId ? nextOf.get(e.levelId) ?? e.levelId : null,
        decision: dec?.decision ?? EOY_DECISION.PENDING,
        decisionId: dec?.id ?? null,
        motif: dec?.motif ?? null,
        solde: solde.solde,
        echeancesDues: solde.echeancesDues,
        // Le dossier à ouvrir pour encaisser : la ligne devient un raccourci
        // vers la caisse, au lieu d'un constat qu'il faut aller instruire
        // ailleurs en cherchant la famille à la main.
        dossierId: solde.dossierId,
        // La dérogation déjà accordée, s'il y en a une : un départ autorisé
        // malgré un impayé doit rester visible sur le tableau, pas seulement
        // dans une colonne de base de données.
        derogation: dec?.derogationAt
          ? {
            motif: dec.derogationMotif,
            montant: Number(dec.derogationMontant ?? 0),
            par: dec.derogationByLabel,
            le: dec.derogationAt,
          }
          : null,
      };
    });

    // Counts per decision for the summary header.
    const summary = { total: rows.length, pending: 0, passed: 0, repeat: 0, departed: 0 };
    for (const r of rows) summary[r.decision] = (summary[r.decision] ?? 0) + 1;
    // Combien d'élèves ne sont pas soldés : le chiffre qui dit si la campagne de
    // départs va coincer, avant d'ouvrir le premier dossier.
    summary.nonSoldes = rows.filter((r) => r.solde > 0.005).length;
    summary.resteDu = Math.round(rows.reduce((n, r) => n + Math.max(0, r.solde), 0) * 100) / 100;

    return { rows, summary, niveauxTarifes: [...niveauxTarifes] };
  },

  /**
   * PASSE / REDOUBLE — record the decision and create the réinscription (pending
   * validation) into toYear at the chosen levelId. Upserts the decision.
   */
  async decide(scope, { studentId, fromYearId, toYearId, decision, levelId }, userId) {
    if (![EOY_DECISION.PASSED, EOY_DECISION.REPEAT].includes(decision)) {
      throw new BadRequestError('Décision invalide pour cette action');
    }
    await assertYear(scope, fromYearId);
    await assertYear(scope, toYearId);
    const student = await assertStudent(scope, studentId);
    const level = await prisma.level.findUnique({ where: { id: levelId } });
    if (!level) throw new BadRequestError('Le niveau cible est requis');

    // Block if already departed or already has a réinscription for toYear.
    const existing = await prisma.endOfYearDecision.findUnique({
      where: { studentId_fromYearId: { studentId, fromYearId } },
    });
    if (existing?.decision === EOY_DECISION.DEPARTED) {
      throw new ConflictError("L'élève est marqué comme départ ; annulez d'abord le départ");
    }
    const dup = await prisma.inscription.findFirst({
      where: { academicYearId: toYearId, studentId },
      select: { id: true },
    });

    return prisma.$transaction(async (tx) => {
      // Reuse the existing réinscription if one exists, else create it.
      let inscriptionId = dup?.id ?? null;
      if (!inscriptionId) {
        const ins = await tx.inscription.create({
          data: {
            schoolId: scope,
            academicYearId: toYearId,
            levelId,
            type: INSCRIPTION_TYPE.REINSCRIPTION,
            studentId,
            firstName: student.firstName,
            lastName: student.lastName,
            dateOfBirth: student.dateOfBirth,
            gender: student.gender,
            masarCode: student.masarCode,
            status: INSCRIPTION_STATUS.PENDING,
          },
        });
        inscriptionId = ins.id;

        // LE PANIER DU NIVEAU CIBLE, et pas celui d'origine : un élève qui
        // passe du CP au CE1 sera facturé sur la grille du CE1.
        //
        // Sans ces lignes, le dossier arrivait à la finance vide et la facture
        // générée valait 0 DH — sans que rien ne le signale, puisqu'une facture
        // à zéro est une facture valide. C'était le trou entre « la décision est
        // prise » et « la famille est facturée ».
        //
        // On n'attache QUE les obligatoires : les optionnels (cantine,
        // transport) sont un choix de la famille, que la finance ajoutera au
        // moment de valider. Les inventer ici les facturerait à qui n'en veut pas.
        const lignes = await resolveServiceSelection(scope, levelId, [], tx);
        if (lignes.length) {
          await tx.inscriptionService.createMany({
            data: lignes.map((l) => ({
              inscriptionId,
              serviceId: l.serviceId,
              obligatoire: l.obligatoire,
            })),
          });
        }
      }

      return tx.endOfYearDecision.upsert({
        where: { studentId_fromYearId: { studentId, fromYearId } },
        update: { decision, toYearId, inscriptionId, motif: null, decidedAt: new Date() },
        create: {
          schoolId: scope, studentId, fromYearId, toYearId,
          decision, inscriptionId, decidedAt: new Date(),
        },
      });
    });
  },

  /**
   * Start (or fetch) the DÉPART workflow for a student: marks the decision
   * 'departed' and seeds the exit-documents checklist from the école's "sortie"
   * document types. Does NOT archive yet — that happens after docs are handed over.
   */
  async startDepart(scope, { studentId, fromYearId, motif }) {
    await assertYear(scope, fromYearId);
    await assertStudent(scope, studentId);

    const exitTypes = await prisma.documentType.findMany({
      where: { schoolId: scope, category: 'sortie', isActive: true },
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      select: { id: true },
    });

    return prisma.$transaction(async (tx) => {
      const decision = await tx.endOfYearDecision.upsert({
        where: { studentId_fromYearId: { studentId, fromYearId } },
        update: { decision: EOY_DECISION.DEPARTED, motif: motif ?? null, toYearId: null, inscriptionId: null, decidedAt: new Date() },
        create: { schoolId: scope, studentId, fromYearId, decision: EOY_DECISION.DEPARTED, motif: motif ?? null, decidedAt: new Date() },
      });
      // Seed checklist rows (idempotent).
      for (const t of exitTypes) {
        await tx.studentExitDocument.upsert({
          where: { decisionId_documentTypeId: { decisionId: decision.id, documentTypeId: t.id } },
          update: {},
          create: { decisionId: decision.id, documentTypeId: t.id },
        });
      }
      return decision;
    });
  },

  /** The exit-document checklist for a départ decision. */
  async departChecklist(scope, decisionId) {
    const decision = await this.getDecision(scope, decisionId);
    const [types, docs] = await Promise.all([
      prisma.documentType.findMany({
        where: { schoolId: scope, category: 'sortie', isActive: true },
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      }),
      prisma.studentExitDocument.findMany({ where: { decisionId } }),
    ]);
    const byType = new Map(docs.map((d) => [d.documentTypeId, d]));
    return types.map((t) => {
      const d = byType.get(t.id);
      return { documentTypeId: t.id, name: t.name, handedOver: d?.handedOver ?? false, id: d?.id ?? null };
    });
  },

  /** Toggle one exit document as handed-over. */
  async setExitDoc(scope, decisionId, documentTypeId, handedOver) {
    const decision = await this.getDecision(scope, decisionId);
    const type = await prisma.documentType.findUnique({ where: { id: documentTypeId } });
    if (!type || type.schoolId !== scope) throw new BadRequestError("Type de document introuvable");
    return prisma.studentExitDocument.upsert({
      where: { decisionId_documentTypeId: { decisionId: decision.id, documentTypeId } },
      update: { handedOver, handedAt: handedOver ? new Date() : null },
      create: { decisionId: decision.id, documentTypeId, handedOver, handedAt: handedOver ? new Date() : null },
    });
  },

  /**
   * L'état d'un départ : ce qui le retient encore, et ce qui le débloquerait.
   *
   * Sert à l'écran (pour griser le bouton et dire pourquoi) ET à la
   * confirmation (pour refuser). Les deux passent par la MÊME fonction pure,
   * `refusDeDepart` — c'est tout l'objet de `@boti/core/depart`.
   */
  async etatDepart(scope, decisionId, { canDeroger = false } = {}) {
    const decision = await this.getDecision(scope, decisionId);

    const [requiredTypes, handed, soldes] = await Promise.all([
      prisma.documentType.findMany({
        where: { schoolId: scope, category: 'sortie', isActive: true, required: true },
        select: { id: true, name: true },
      }),
      prisma.studentExitDocument.findMany({
        where: { decisionId, handedOver: true },
        select: { documentTypeId: true },
      }),
      soldesDeLAnnee(scope, [decision.studentId], decision.fromYearId),
    ]);

    const remis = new Set(handed.map((h) => h.documentTypeId));
    const documentsManquants = requiredTypes.filter((t) => !remis.has(t.id)).map((t) => t.name);
    const { solde, echeancesDues, dossierId } = soldes.get(decision.studentId)
      ?? { solde: 0, echeancesDues: 0, dossierId: null };

    const etat = { decision: decision.decision, solde, echeancesDues, documentsManquants };
    return {
      etat,
      // Vers quoi envoyer pour régler : le dossier qui porte la dette.
      dossierId,
      // Le refus SANS dérogation invoquée : c'est ce que l'écran affiche à
      // l'ouverture, avant que quiconque ait coché quoi que ce soit.
      refus: refusDeDepart(etat),
      canDeroger,
      derogationExistante: decision.derogationAt
        ? {
          motif: decision.derogationMotif,
          montant: Number(decision.derogationMontant ?? 0),
          par: decision.derogationByLabel,
          le: decision.derogationAt,
        }
        : null,
    };
  },

  /**
   * Finalize the départ: archive the student (motif "Départ …").
   *
   * DEUX verrous, de natures différentes (voir `@boti/core/depart`) :
   *   les documents de sortie obligatoires — que rien ne lève ;
   *   le solde de l'année qui se termine — qu'une dérogation finance peut lever.
   *
   * Laisser partir un élève qui doit de l'argent, c'est abandonner une créance.
   * D'où le droit exigé (`finance:avoir`, celui de l'avoir — même geste, même
   * gravité), le motif obligatoire, et la trace gravée sur la décision.
   */
  async confirmDepart(scope, decisionId, { derogation = null } = {}, auteur = {}) {
    const { canDeroger = false, userId = null, userLabel = null } = auteur;
    const decision = await this.getDecision(scope, decisionId);

    const { etat } = await this.etatDepart(scope, decisionId, { canDeroger });

    const demande = {
      demandee: Boolean(derogation),
      autorisee: canDeroger,
      motif: derogation?.motif ?? '',
    };
    const refus = refusDeDepart(etat, demande);
    if (refus) throw new ConflictError(refus.label);

    // On ne grave une dérogation que si elle a SERVI : cocher la case sur un
    // dossier soldé n'abandonne aucune créance, et l'écrire ferait croire à un
    // geste qui n'a pas eu lieu.
    const grave = derogationEffective(etat, demande);

    await prisma.$transaction(async (tx) => {
      if (grave) {
        await tx.endOfYearDecision.update({
          where: { id: decisionId },
          data: {
            derogationMotif: demande.motif.trim(),
            // Figé maintenant : ce solde vaudra zéro dès qu'un avoir sera passé,
            // et la trace dirait « autorisé pour 0 DH ».
            derogationMontant: etat.solde,
            derogationById: userId,
            derogationByLabel: userLabel,
            derogationAt: new Date(),
          },
        });
      }
      await tx.student.update({
        where: { id: decision.studentId },
        data: {
          status: STUDENT_STATUS.ARCHIVED,
          archiveReason: decision.motif ? `Départ — ${decision.motif}` : 'Départ fin d’année',
          archivedAt: new Date(),
        },
      });
    });

    return { archived: true, derogation: grave ? { montant: etat.solde } : null };
  },

  /** Reset a decision back to pending (un-decide). Removes the réinscription if any. */
  async reset(scope, decisionId) {
    const decision = await this.getDecision(scope, decisionId);
    return prisma.$transaction(async (tx) => {
      // If it produced a still-pending réinscription, drop it.
      if (decision.inscriptionId) {
        const ins = await tx.inscription.findUnique({ where: { id: decision.inscriptionId } });
        if (ins && ins.status === INSCRIPTION_STATUS.PENDING) {
          await tx.inscription.delete({ where: { id: ins.id } });
        }
      }
      return tx.endOfYearDecision.update({
        where: { id: decisionId },
        data: {
          decision: EOY_DECISION.PENDING,
          toYearId: null,
          inscriptionId: null,
          motif: null,
          decidedAt: null,
          // La dérogation s'efface AVEC la décision qu'elle autorisait.
          // La garder ferait porter à un dossier remis à zéro la trace d'un
          // abandon de créance qui n'a plus d'objet — et pire, un départ
          // re-décidé plus tard hériterait d'une autorisation que personne
          // n'aurait accordée cette fois-là.
          derogationMotif: null,
          derogationMontant: null,
          derogationById: null,
          derogationByLabel: null,
          derogationAt: null,
        },
      });
    });
  },

  async getDecision(scope, id) {
    const d = await prisma.endOfYearDecision.findUnique({ where: { id } });
    if (!d) throw new NotFoundError('Décision introuvable');
    if (d.schoolId !== scope) throw new ForbiddenError('Décision appartient à un autre établissement');
    return d;
  },
};

/* ----------------------------------------------------------------- helpers -- */

/**
 * Ce que chaque élève doit ENCORE, sur une année donnée.
 *
 * Deux sources, et une seule serait fausse :
 *   la FACTURE   — frais d'inscription, 1er et dernier mois, services annuels ;
 *   les ÉCHÉANCES — la scolarité mensuelle et les services facturés au mois.
 *
 * Les échéances au statut `facture` sont EXCLUES : ces mois-là sont portés par
 * la facture (l'arrangement « 1er + dernier mois »), et les additionner
 * facturerait deux fois le même argent. Le modèle le dit — « shown for
 * completeness, never re-charged ».
 *
 * Le calcul lui-même est celui de la finance (`stillOwed`), pas une copie : il
 * déduit le payé, les avoirs ET les règlements remis mais pas encore constatés
 * en banque. L'école a tranché qu'un chèque remis suffit à laisser partir.
 *
 * `dossierId` désigne LE dossier qui porte la dette — celui vers lequel
 * l'écran envoie pour encaisser. Sans lui, « Régler la situation » déposerait
 * sur une liste de familles à parcourir à la main, au moment précis où l'on
 * sait déjà de qui il s'agit. Quand plusieurs dossiers doivent (rare : un
 * redoublement re-facturé en cours d'année), on renvoie le plus lourd, celui
 * qu'on ouvrira de toute façon en premier.
 *
 * @returns {Map<string, { solde: number, echeancesDues: number, dossierId: string|null }>}
 */
async function soldesDeLAnnee(scope, studentIds, yearId) {
  const vide = new Map(
    studentIds.map((id) => [id, { solde: 0, echeancesDues: 0, dossierId: null, _pire: 0 }])
  );
  if (!studentIds.length) return vide;

  const inscriptions = await prisma.inscription.findMany({
    where: { schoolId: scope, academicYearId: yearId, studentId: { in: studentIds } },
    select: {
      id: true,
      studentId: true,
      facture: { select: { totalAmount: true, paidAmount: true, creditAmount: true, pendingAmount: true } },
      echeances: {
        where: { status: { not: 'facture' } },
        select: { amount: true, paidAmount: true, creditAmount: true, pendingAmount: true },
      },
    },
  });

  for (const ins of inscriptions) {
    if (!ins.studentId) continue;
    const acc = vide.get(ins.studentId)
      ?? { solde: 0, echeancesDues: 0, dossierId: null, _pire: 0 };
    const avant = acc.solde;

    if (ins.facture) {
      const du = stillOwed(ins.facture);
      if (du > 0) acc.solde += du;
    }
    for (const e of ins.echeances) {
      const du = stillOwed(e);
      // Un trop-perçu sur un mois ne vient PAS effacer la dette d'un autre :
      // ce sont deux créances distinctes, et les compenser masquerait à la fois
      // le retard et l'avance. Seul ce qui est dû s'additionne.
      if (du > 0) {
        acc.solde += du;
        acc.echeancesDues += 1;
      }
    }

    // Le dossier qui pèse le plus lourd : c'est celui qu'on ouvrira.
    const duDeCeDossier = acc.solde - avant;
    if (duDeCeDossier > acc._pire) {
      acc._pire = duDeCeDossier;
      acc.dossierId = ins.id;
    }
    vide.set(ins.studentId, acc);
  }

  for (const [id, v] of vide) {
    vide.set(id, {
      solde: Math.round(v.solde * 100) / 100,
      echeancesDues: v.echeancesDues,
      dossierId: v.dossierId,
    });
  }
  return vide;
}

function buildNextLevelMap(levels) {
  const sorted = [...levels].sort((a, b) => a.order - b.order);
  const byOrder = new Map();
  for (let i = 0; i < sorted.length - 1; i++) byOrder.set(sorted[i].id, sorted[i + 1].id);
  const map = new Map();
  for (const l of levels) map.set(l.id, l.nextLevelId ?? byOrder.get(l.id) ?? null);
  return map;
}

async function assertYear(scope, yearId) {
  const y = await prisma.academicYear.findUnique({ where: { id: yearId } });
  if (!y) throw new NotFoundError('Année scolaire introuvable');
  if (y.schoolId !== scope) throw new ForbiddenError("L'année scolaire appartient à un autre établissement");
  return y;
}

async function assertStudent(scope, studentId) {
  const s = await prisma.student.findUnique({ where: { id: studentId } });
  if (!s) throw new NotFoundError('Élève introuvable');
  if (s.schoolId !== scope) throw new ForbiddenError("L'élève appartient à un autre établissement");
  return s;
}
