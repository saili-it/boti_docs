import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  assertYearWritable,
  round2,
  computeRemises,
  remiseLine,
  TUITION_DISCOUNT_POLICY,
} from '@boti/core';
import {
  INSCRIPTION_STATUS,
  INSCRIPTION_TYPE,
  ADMISSION_RESULT,
  DIRECTION_DECISION,
} from '../schemas/inscription.schema.js';
import { PREINSCRIPTION_STATUS } from '../schemas/preinscription.schema.js';
import { FACTURE_STATUS, remiseService, echeancierService } from '@boti/finance';
import { nextSequence } from './sequence.service.js';
import { testAttemptService } from './test-attempt.service.js';

const INCLUDE = {
  // The remises granted to this dossier (label/value/type/tier + recurrence), so
  // the UI can list and price them without a second round-trip.
  discounts: {
    orderBy: { createdAt: 'asc' },
    include: {
      discount: { select: { id: true, name: true, isActive: true } },
      service: { select: { id: true, name: true } },
    },
  },
  level: { select: { id: true, labelFr: true, cycle: true } },
  academicYear: { select: { id: true, label: true, startDate: true, endDate: true } },
  student: { select: { id: true, firstName: true, lastName: true } },
  enrollment: { select: { id: true, classId: true } },
  services: { include: { service: { select: { id: true, name: true } } } },
  prospect: {
    select: { id: true, firstName: true, lastName: true, phone: true, email: true, source: true, note: true },
  },
  testAttempts: {
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      token: true,
      status: true,
      score: true,
      maxScore: true,
      scorePercent: true,
      submittedAt: true,
      createdAt: true,
    },
  },
  facture: {
    include: {
      lines: true,
      payments: { orderBy: { paidAt: 'asc' } },
      receipt: true,
    },
  },
};

/**
 * Inscriptions are admission dossiers for NEW students. Lifecycle:
 *   pending_validation -> validated (a Facture/"commande" is generated from the
 *   chosen services) -> [parent pays installments + facture signed] -> completed
 *   (the Student is created + enrolled). | rejected.
 * Scoped to the active établissement (`scope`).
 */
export const inscriptionService = {
  async list(scope, { status, type, levelId, academicYearId } = {}) {
    return prisma.inscription.findMany({
      where: {
        schoolId: scope,
        ...(status ? { status } : {}),
        ...(type ? { type } : {}),
        ...(levelId ? { levelId } : {}),
        ...(academicYearId ? { academicYearId } : {}),
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: INCLUDE,
    });
  },

  async getById(scope, id) {
    const ins = await prisma.inscription.findUnique({ where: { id }, include: INCLUDE });
    if (!ins) throw new NotFoundError('Inscription introuvable');
    if (ins.schoolId !== scope) {
      throw new ForbiddenError('Inscription appartient à un autre établissement');
    }
    // Tuition moved to the finance-owned LevelTuition (per école). Keep exposing
    // it as level.monthlyTuition so the dossier API shape is unchanged (the
    // detail page's pre-validation estimate reads it).
    if (ins.level) {
      const t = await prisma.levelTuition.findUnique({
        where: { schoolId_levelId: { schoolId: scope, levelId: ins.level.id } },
        select: { amount: true },
      });
      ins.level.monthlyTuition = t?.amount ?? 0;
    }
    return ins;
  },

  async create(scope, data) {
    const { levelId, academicYearId, preinscriptionId, prospectId, serviceIds, discounts, ...rest } = data;
    await assertLevelAndYear(scope, levelId, academicYearId);
    await assertYearWritable(academicYearId, scope);
    if (preinscriptionId) await assertPreinscriptionInScope(scope, preinscriptionId);

    // When linked to a prospect (parent from step 1), snapshot its coordinates
    // into the contact* fields so existing displays keep working even if the
    // prospect is later edited/removed.
    if (prospectId) {
      const prospect = await assertProspectInScope(scope, prospectId);
      rest.contactName = rest.contactName || `${prospect.firstName} ${prospect.lastName}`.trim();
      rest.contactPhone = rest.contactPhone || prospect.phone;
      rest.contactEmail = rest.contactEmail || prospect.email;
    }

    // Resolve the services to attach: obligatoire services for the niveau (auto)
    // + the chosen optionnels. Validated against the niveau's grille.
    const lines = await resolveServiceSelection(scope, levelId, serviceIds ?? []);

    const created = await prisma.inscription.create({
      data: {
        ...rest,
        levelId,
        academicYearId,
        schoolId: scope,
        preinscriptionId: preinscriptionId ?? null,
        prospectId: prospectId ?? null,
        status: INSCRIPTION_STATUS.PENDING,
        services: {
          create: lines.map((l) => ({ serviceId: l.serviceId, obligatoire: l.obligatoire })),
        },
      },
      include: INCLUDE,
    });

    // Remises agreed at reception. Resolved from the catalogue server-side; a
    // remise réservée à l'admin is refused here, since reception does not hold
    // finance:discountAdmin (the finance screen re-checks at facture time too).
    if (discounts?.length) {
      await remiseService.set(scope, created.id, discounts, { canDiscountAdmin: false });
    }

    // If this inscription came from a préinscription lead, that lead is now
    // converted (it went all the way through the real inscription workflow).
    if (preinscriptionId) {
      await prisma.preinscription.update({
        where: { id: preinscriptionId },
        data: { status: PREINSCRIPTION_STATUS.CONVERTED },
      });
    }

    // Auto-assign the niveau's admission test (if one is configured). The applicant
    // takes it via the public tokenised link. Advisory — never blocks anything.
    if (created.type !== INSCRIPTION_TYPE.REINSCRIPTION) {
      await testAttemptService.createForInscription(scope, created.id, levelId);
    }

    // Re-fetch so the freshly created attempt is included in the response.
    return prisma.inscription.findUnique({ where: { id: created.id }, include: INCLUDE });
  },

  async update(scope, id, data) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError('Seule une inscription en attente peut être modifiée');
    }
    const { serviceIds, discounts, ...rest } = data;
    if (rest.levelId || rest.academicYearId) {
      await assertLevelAndYear(
        scope,
        rest.levelId ?? ins.levelId,
        rest.academicYearId ?? ins.academicYearId
      );
    }

    // The remise set, before the transaction: it re-reads the catalogue and may
    // legitimately refuse (inactive, admin-only), which should fail the request
    // rather than roll back a half-applied dossier edit.
    if (discounts) {
      await remiseService.set(scope, id, discounts, { canDiscountAdmin: false });
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Replace the service selection if provided (re-resolving obligatoires for
      // the possibly-changed niveau).
      if (serviceIds) {
        const levelId = rest.levelId ?? ins.levelId;
        const lines = await resolveServiceSelection(scope, levelId, serviceIds, tx);
        await tx.inscriptionService.deleteMany({ where: { inscriptionId: id } });
        await tx.inscriptionService.createMany({
          data: lines.map((l) => ({ inscriptionId: id, serviceId: l.serviceId, obligatoire: l.obligatoire })),
        });
      }
      return tx.inscription.update({ where: { id }, data: rest, include: INCLUDE });
    });

    // Re-price the échéancier: changing the remises (or the monthly services
    // they apply to) moves every month carrying no money yet.
    if (discounts || serviceIds) await echeancierService.applyDiscounts(scope, id);
    return updated;
  },

  /**
   * VALIDATE — the gate. Does NOT create the student. Instead it generates the
   * Facture ("commande") from the inscription's chosen services (priced from the
   * niveau grille) PLUS the mandatory scolarité (1st + last month by default, or
   * just the 1st when `tuitionMonths` is 1 — a "facilité"), then moves the
   * dossier to "validated". The student is created later, once the facture is
   * fully paid and signed (see signing.service.sign).
   *
   * @param {1|2} tuitionMonths  how many months of scolarité to bill (default 2:
   *   1er + dernier mois). 1 keeps only the 1er mois.
   */
  async validate(scope, id, { tuitionMonths = 2 } = {}) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError(`Inscription est déjà ${ins.status}`);
    }
    if (ins.facture) throw new ConflictError('Une facture existe déjà pour cette inscription');
    await assertYearWritable(ins.academicYearId, scope);

    // Price each selected service from the niveau grille (snapshot into lines).
    const selected = ins.services ?? [];
    const tarifs = await prisma.grilleTarif.findMany({
      where: { schoolId: scope, levelId: ins.levelId },
      include: { service: { select: { id: true, name: true, discountPolicy: true } } },
    });
    const byService = new Map(tarifs.map((t) => [t.serviceId, t]));

    const lines = selected.map((s) => {
      const t = byService.get(s.serviceId);
      return {
        serviceId: s.serviceId,
        label: t?.service?.name ?? s.service?.name ?? 'Service',
        amount: t?.price ?? 0,
        obligatoire: s.obligatoire,
        // Which remises may reduce this line (see computeRemises below).
        discountPolicy: t?.service?.discountPolicy ?? 'standard',
      };
    });

    // Mandatory scolarité: 1er (+ dernier) month at the niveau's monthly tuition.
    // The 1er mois follows the student's entry date (entryDate). Not a Service,
    // so it carries no policy of its own — it behaves as standard.
    // monthlyScope marks them as échéancier months collected up front, which is
    // what a "monthly" remise is allowed to reduce (see touches() in @boti/core).
    lines.push(
      ...(await buildTuitionLines(scope, ins.levelId, ins.academicYearId, tuitionMonths, ins.entryDate)).map(
        (l) => ({ ...l, discountPolicy: TUITION_DISCOUNT_POLICY, monthlyScope: true })
      )
    );

    const servicesTotal = lines.reduce((sum, l) => sum + (l.amount || 0), 0);

    // Each remise granted to the dossier becomes its own NEGATIVE line, for
    // traçabilité. They were snapshotted when granted, so a remise since
    // deactivated or deleted from the catalogue still bills the amount agreed
    // with the parent instead of silently vanishing at validation.
    //
    // Every one is computed on the ORIGINAL base and only reaches the lines its
    // tier is allowed to touch, so a service marked "aucune remise" is never
    // reduced. A remise granted "monthly" reaches only the 1er/dernier mois —
    // months of the échéancier billed up front — and comes back on every other
    // month from the échéancier itself.
    const granted = remiseService.toComputation(await remiseService.list(id));
    const { remises } = computeRemises(lines, granted);
    for (const r of remises) lines.push({ ...remiseLine(r), obligatoire: false });
    const totalAmount = round2(servicesTotal - remises.reduce((s, r) => s + r.amount, 0));

    return prisma.$transaction(async (tx) => {
      const number = await nextSequence(tx, scope, 'FACTURE');
      await tx.facture.create({
        data: {
          schoolId: scope,
          inscriptionId: id,
          number,
          totalAmount,
          paidAmount: 0,
          status: FACTURE_STATUS.UNPAID,
          // discountPolicy is a routing hint for the calculation above, not a
          // FactureLine column — drop it before persisting.
          lines: { create: lines.map(({ discountPolicy, monthlyScope, ...l }) => l) },
        },
      });

      // Assign a matricule now that the dossier is a confirmed student. Only if
      // it doesn't already have one (idempotent + respects any legacy value).
      const matricule = ins.matricule || (await nextSequence(tx, scope, 'MATRICULE'));

      const updated = await tx.inscription.update({
        where: { id },
        // What was billed is snapshotted on the InscriptionDiscount rows, so
        // editing the catalogue later never rewrites this dossier's history.
        data: { status: INSCRIPTION_STATUS.VALIDATED, matricule },
        include: INCLUDE,
      });

      if (ins.preinscriptionId) {
        await tx.preinscription.update({
          where: { id: ins.preinscriptionId },
          data: { status: PREINSCRIPTION_STATUS.CONVERTED },
        });
      }
      return updated;
    });
  },

  async reject(scope, id) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError(`Inscription est déjà ${ins.status}`);
    }
    return prisma.inscription.update({
      where: { id },
      data: { status: INSCRIPTION_STATUS.REJECTED },
      include: INCLUDE,
    });
  },

  /**
   * Set the admission result (manual, after the score is shown). "admis" clears
   * any prior direction decision/rejection; "non_admis" leaves it to the
   * direction (setDirectionDecision). Advisory — does not change `status`.
   */
  async setAdmission(scope, id, admissionResult) {
    const ins = await this.getById(scope, id);
    if (ins.status === INSCRIPTION_STATUS.COMPLETED || ins.status === INSCRIPTION_STATUS.REJECTED) {
      throw new ConflictError(`Inscription est déjà ${ins.status}`);
    }
    const data = { admissionResult };
    if (admissionResult === ADMISSION_RESULT.ADMIS) {
      // A clean admis wipes any earlier direction verdict.
      data.directionDecision = null;
      data.rejectionReason = null;
    }
    return prisma.inscription.update({ where: { id }, data, include: INCLUDE });
  },

  /**
   * The direction's decision on a NON-ADMIS applicant:
   *   - accepted → treated like admis (may proceed to finance),
   *   - rejected → dossier is rejected with a motif,
   *   - retest   → a fresh test attempt/link is generated (old kept for history).
   */
  async setDirectionDecision(scope, id, { decision, rejectionReason }) {
    const ins = await this.getById(scope, id);
    if (ins.status === INSCRIPTION_STATUS.COMPLETED || ins.status === INSCRIPTION_STATUS.REJECTED) {
      throw new ConflictError(`Inscription est déjà ${ins.status}`);
    }
    if (ins.admissionResult !== ADMISSION_RESULT.NON_ADMIS) {
      throw new ConflictError(
        "La décision de direction ne s'applique qu'à un dossier « non admis »"
      );
    }

    if (decision === DIRECTION_DECISION.REJECTED) {
      return prisma.inscription.update({
        where: { id },
        data: {
          directionDecision: DIRECTION_DECISION.REJECTED,
          rejectionReason: rejectionReason ?? null,
          status: INSCRIPTION_STATUS.REJECTED,
        },
        include: INCLUDE,
      });
    }

    if (decision === DIRECTION_DECISION.RETEST) {
      // New attempt (new link); the old submitted attempt stays for traçabilité.
      await testAttemptService.createForInscription(scope, id, ins.levelId);
      return prisma.inscription.update({
        where: { id },
        data: { directionDecision: DIRECTION_DECISION.RETEST },
        include: INCLUDE,
      });
    }

    // accepted — proceed like admis (finance can validate).
    return prisma.inscription.update({
      where: { id },
      data: { directionDecision: DIRECTION_DECISION.ACCEPTED, rejectionReason: null },
      include: INCLUDE,
    });
  },

  async remove(scope, id, reason) {
    const ins = await this.getById(scope, id);
    if (ins.status === INSCRIPTION_STATUS.COMPLETED) {
      throw new ConflictError(
        "Une inscription complétée ne peut pas être supprimée ; gérez plutôt l'élève/l'inscription"
      );
    }
    console.info(
      `[inscription:delete] ${ins.firstName} ${ins.lastName} (${id}) dans l'école ${scope} — motif: ${reason ?? '—'}`
    );
    // Facture + lines + payments cascade via FK; the dossier is removed wholesale.
    await prisma.inscription.delete({ where: { id } });
  },
};

/**
 * Resolve a service selection for a niveau: every obligatoire service for the
 * niveau (from the grille) is included automatically; the chosen optionnels are
 * added if they belong to the niveau's grille. Returns [{ serviceId, obligatoire }].
 *
 * EXPORTÉE parce que la réinscription de fin d'année en a besoin aussi : une
 * décision « passe » doit partir à la finance avec le panier de son niveau
 * CIBLE. Elle ne le faisait pas, et les dossiers arrivaient vides. Une seconde
 * copie de cette résolution aurait fini par diverger de la grille tarifaire.
 */
export async function resolveServiceSelection(scope, levelId, chosenIds, client = prisma) {
  const tarifs = await client.grilleTarif.findMany({
    where: { schoolId: scope, levelId },
    select: { serviceId: true, obligatoire: true },
  });
  const chosen = new Set(chosenIds);
  const result = [];
  for (const t of tarifs) {
    if (t.obligatoire || chosen.has(t.serviceId)) {
      result.push({ serviceId: t.serviceId, obligatoire: t.obligatoire });
    }
  }
  return result;
}

async function assertLevelAndYear(scope, levelId, academicYearId) {
  const [level, year] = await Promise.all([
    prisma.level.findUnique({ where: { id: levelId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);
  if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
  if (!year) throw new BadRequestError("L'année scolaire référencée n'existe pas");
  if (year.schoolId !== scope) {
    throw new BadRequestError("L'année scolaire n'appartient pas à cet établissement");
  }
}

// Short FR month labels (index 0 = janvier).
const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
function monthLabel(date) {
  const d = new Date(date);
  return `${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * The mandatory scolarité lines for a validated inscription: the 1er mois and
 * (unless tuitionMonths === 1) the dernier mois, each priced at the niveau's
 * monthlyTuition. The 1er mois is labelled with the student's entry month
 * (entryDate) — a student entering in October pays October as their 1st month —
 * falling back to the academic year's start month when no entry date is set. The
 * dernier mois is labelled from the academic year's end.
 * Returns [] when the niveau has no monthly tuition configured (nothing to bill).
 */
async function buildTuitionLines(scope, levelId, academicYearId, tuitionMonths, entryDate) {
  const [levelTuition, year] = await Promise.all([
    prisma.levelTuition.findUnique({
      where: { schoolId_levelId: { schoolId: scope, levelId } },
      select: { amount: true },
    }),
    prisma.academicYear.findUnique({ where: { id: academicYearId }, select: { startDate: true, endDate: true } }),
  ]);
  const tuition = levelTuition?.amount ?? 0;
  if (tuition <= 0) return [];

  // 1er mois = entry month (when set), else the academic year's start month.
  const firstDate = entryDate ?? year?.startDate ?? null;
  const firstLabel = firstDate ? `Scolarité — 1er mois (${monthLabel(firstDate)})` : 'Scolarité — 1er mois';
  const lines = [{ serviceId: null, label: firstLabel, amount: tuition, obligatoire: true }];

  if (tuitionMonths >= 2) {
    const lastLabel = year?.endDate
      ? `Scolarité — dernier mois (${monthLabel(year.endDate)})`
      : 'Scolarité — dernier mois';
    lines.push({ serviceId: null, label: lastLabel, amount: tuition, obligatoire: true });
  }
  return lines;
}

async function assertPreinscriptionInScope(scope, preinscriptionId) {
  const pre = await prisma.preinscription.findUnique({ where: { id: preinscriptionId } });
  if (!pre) throw new BadRequestError("La préinscription référencée n'existe pas");
  if (pre.schoolId !== scope) {
    throw new ForbiddenError('Préinscription appartient à un autre établissement');
  }
}

async function assertProspectInScope(scope, prospectId) {
  const prospect = await prisma.prospect.findUnique({ where: { id: prospectId } });
  if (!prospect) throw new BadRequestError("Le prospect référencé n'existe pas");
  if (prospect.schoolId !== scope) {
    throw new ForbiddenError('Prospect appartient à un autre établissement');
  }
  return prospect;
}
