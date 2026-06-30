import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '@boti/core';
import { INSCRIPTION_STATUS, INSCRIPTION_TYPE } from '../schemas/inscription.schema.js';
import { PREINSCRIPTION_STATUS } from '../schemas/preinscription.schema.js';
import { FACTURE_STATUS } from '../schemas/billing.schema.js';
import { nextSequence } from './sequence.service.js';

const INCLUDE = {
  level: { select: { id: true, labelFr: true, cycle: true } },
  academicYear: { select: { id: true, label: true } },
  student: { select: { id: true, firstName: true, lastName: true } },
  enrollment: { select: { id: true, classId: true } },
  services: { include: { service: { select: { id: true, name: true } } } },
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
    return ins;
  },

  async create(scope, data) {
    const { levelId, academicYearId, preinscriptionId, serviceIds, ...rest } = data;
    await assertLevelAndYear(scope, levelId, academicYearId);
    if (preinscriptionId) await assertPreinscriptionInScope(scope, preinscriptionId);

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
        status: INSCRIPTION_STATUS.PENDING,
        services: {
          create: lines.map((l) => ({ serviceId: l.serviceId, obligatoire: l.obligatoire })),
        },
      },
      include: INCLUDE,
    });
    return created;
  },

  async update(scope, id, data) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError('Seule une inscription en attente peut être modifiée');
    }
    const { serviceIds, ...rest } = data;
    if (rest.levelId || rest.academicYearId) {
      await assertLevelAndYear(
        scope,
        rest.levelId ?? ins.levelId,
        rest.academicYearId ?? ins.academicYearId
      );
    }

    return prisma.$transaction(async (tx) => {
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
  },

  /**
   * VALIDATE — the gate. Does NOT create the student. Instead it generates the
   * Facture ("commande") from the inscription's chosen services (priced from the
   * niveau grille) and moves the dossier to "validated". The student is created
   * later, once the facture is fully paid and signed (see billing.service.sign).
   */
  async validate(scope, id) {
    const ins = await this.getById(scope, id);
    if (ins.status !== INSCRIPTION_STATUS.PENDING) {
      throw new ConflictError(`Inscription est déjà ${ins.status}`);
    }
    if (ins.facture) throw new ConflictError('Une facture existe déjà pour cette inscription');

    // Price each selected service from the niveau grille (snapshot into lines).
    const selected = ins.services ?? [];
    const tarifs = await prisma.grilleTarif.findMany({
      where: { schoolId: scope, levelId: ins.levelId },
      include: { service: { select: { id: true, name: true } } },
    });
    const byService = new Map(tarifs.map((t) => [t.serviceId, t]));

    const lines = selected.map((s) => {
      const t = byService.get(s.serviceId);
      return {
        serviceId: s.serviceId,
        label: t?.service?.name ?? s.service?.name ?? 'Service',
        amount: t?.price ?? 0,
        obligatoire: s.obligatoire,
      };
    });
    const totalAmount = lines.reduce((sum, l) => sum + (l.amount || 0), 0);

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
          lines: { create: lines },
        },
      });

      const updated = await tx.inscription.update({
        where: { id },
        data: { status: INSCRIPTION_STATUS.VALIDATED },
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
 */
async function resolveServiceSelection(scope, levelId, chosenIds, client = prisma) {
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

async function assertPreinscriptionInScope(scope, preinscriptionId) {
  const pre = await prisma.preinscription.findUnique({ where: { id: preinscriptionId } });
  if (!pre) throw new BadRequestError("La préinscription référencée n'existe pas");
  if (pre.schoolId !== scope) {
    throw new ForbiddenError('Préinscription appartient à un autre établissement');
  }
}
