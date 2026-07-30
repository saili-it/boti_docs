import {
  prisma,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
  isLineDiscountable,
} from '@boti/core';

/* ------------------------------------------------------------------ helpers */
function makeCrud(model, label) {
  return {
    async list(scope) {
      return prisma[model].findMany({ where: { schoolId: scope }, orderBy: { name: 'asc' } });
    },
    async getById(scope, id) {
      const row = await prisma[model].findUnique({ where: { id } });
      if (!row) throw new NotFoundError(`${label} introuvable`);
      if (row.schoolId !== scope) throw new ForbiddenError(`${label} appartient à un autre établissement`);
      return row;
    },
    async create(scope, data) {
      try {
        return await prisma[model].create({ data: { ...data, schoolId: scope } });
      } catch (e) {
        throw mapDup(e, label);
      }
    },
    async update(scope, id, data) {
      await this.getById(scope, id);
      const { schoolId, ...rest } = data;
      try {
        return await prisma[model].update({ where: { id }, data: rest });
      } catch (e) {
        throw mapDup(e, label);
      }
    },
    async remove(scope, id) {
      await this.getById(scope, id);
      await prisma[model].delete({ where: { id } });
    },
  };
}
function mapDup(e, label) {
  if (e?.code === 'P2002') return new ConflictError(`Un(e) ${label.toLowerCase()} avec ce nom existe déjà`);
  return e;
}

/* ----------------------------------------------------- Tab 1: Services ----- */
const serviceCrud = makeCrud('service', 'Service');

export const serviceService = {
  ...serviceCrud,

  /** List services with a count of their tarif (niveau) lines. */
  async list(scope) {
    return prisma.service.findMany({
      where: { schoolId: scope },
      orderBy: { name: 'asc' },
      include: { _count: { select: { tarifs: true } } },
    });
  },

  /** A service WITH its per-niveau tarif lines (for the combined editor). */
  async getWithTarifs(scope, id) {
    const svc = await serviceCrud.getById(scope, id);
    const tarifs = await prisma.grilleTarif.findMany({ where: { schoolId: scope, serviceId: id } });
    return { ...svc, tarifs };
  },

  /**
   * Create a service AND its niveau price lines in one step. `tarifs` is a list
   * of { levelId, price, obligatoire } — the niveaux this service applies to.
   */
  async createWithTarifs(scope, { tarifs = [], ...data }) {
    const svc = await serviceCrud.create(scope, data);
    await syncTarifs(scope, svc.id, tarifs);
    return this.getWithTarifs(scope, svc.id);
  },

  /** Update a service and REPLACE its tarif lines with the given set. */
  async updateWithTarifs(scope, id, { tarifs, ...data }) {
    await serviceCrud.update(scope, id, data);
    if (tarifs) await syncTarifs(scope, id, tarifs);
    return this.getWithTarifs(scope, id);
  },

  /**
   * Delete a service — ONLY when no dossier uses it. inscription_services
   * cascades, so a blind delete would silently drop the service from every
   * PENDING inscription's basket (their generated facture would then be wrong),
   * and wipe its grille tarifaire. Any usage blocks it; deactivate
   * (isActive:false) to retire a service while keeping dossiers intact.
   */
  async remove(scope, id) {
    await serviceCrud.getById(scope, id);
    const [inBaskets, billed] = await Promise.all([
      prisma.inscriptionService.count({ where: { serviceId: id } }),
      prisma.factureLine.count({ where: { serviceId: id } }),
    ]);
    const blockers = [
      inBaskets && `${inBaskets} dossier(s) d'inscription`,
      billed && `${billed} ligne(s) de facture`,
    ].filter(Boolean);
    if (blockers.length > 0) {
      throw new ConflictError(
        `Impossible de supprimer le service : il est utilisé par ${blockers.join(', ')}. ` +
          `Désactivez-le plutôt pour le retirer sans corrompre ces dossiers.`
      );
    }
    await serviceCrud.remove(scope, id);
  },
};

/** Upsert the given tarif lines for a service; remove lines no longer present. */
async function syncTarifs(scope, serviceId, tarifs) {
  const keep = new Set(tarifs.map((t) => t.levelId));
  const existing = await prisma.grilleTarif.findMany({ where: { schoolId: scope, serviceId } });
  // delete lines for niveaux that were unchecked
  const toDelete = existing.filter((e) => !keep.has(e.levelId)).map((e) => e.id);
  if (toDelete.length) await prisma.grilleTarif.deleteMany({ where: { id: { in: toDelete } } });
  // upsert each provided line
  for (const t of tarifs) {
    await prisma.grilleTarif.upsert({
      where: { serviceId_levelId: { serviceId, levelId: t.levelId } },
      update: { price: t.price ?? 0, obligatoire: t.obligatoire ?? true },
      create: {
        schoolId: scope,
        serviceId,
        levelId: t.levelId,
        price: t.price ?? 0,
        obligatoire: t.obligatoire ?? true,
      },
    });
  }
}

/* ------------------------------------------------ Tab 4: Discount reasons -- */
export const discountReasonService = makeCrud('discountReason', 'Motif');

/* ------------------------------------------------------ Tab 3: Discounts --- */
const DISCOUNT_INCLUDE = {
  reason: { select: { id: true, name: true } },
  // The targeted service, so the list can show "Transport" rather than an id.
  defaultService: { select: { id: true, name: true } },
};

export const discountService = {
  async list(scope) {
    return prisma.discount.findMany({
      where: { schoolId: scope },
      orderBy: { name: 'asc' },
      include: DISCOUNT_INCLUDE,
    });
  },
  async getById(scope, id) {
    const d = await prisma.discount.findUnique({ where: { id }, include: DISCOUNT_INCLUDE });
    if (!d) throw new NotFoundError('Remise introuvable');
    if (d.schoolId !== scope) throw new ForbiddenError("La remise appartient à un autre établissement");
    return d;
  },
  async create(scope, data) {
    if (data.reasonId) await assertReason(scope, data.reasonId);
    if (data.defaultServiceId) await assertService(scope, data.defaultServiceId);
    assertPercentInRange(data.type, data.value);
    await assertTargetDiscountable(data, null);
    return prisma.discount.create({ data: { ...data, schoolId: scope }, include: DISCOUNT_INCLUDE });
  },
  async update(scope, id, data) {
    const current = await this.getById(scope, id);
    const { schoolId, ...rest } = data;
    if (rest.reasonId) await assertReason(scope, rest.reasonId);
    if (rest.defaultServiceId) await assertService(scope, rest.defaultServiceId);
    // Validate the MERGED row: patching value alone on a percent remise, or
    // flipping a 500 DH remise to "percent", must both be caught.
    assertPercentInRange(rest.type ?? current.type, rest.value ?? Number(current.value));
    await assertTargetDiscountable(rest, current);
    return prisma.discount.update({ where: { id }, data: rest, include: DISCOUNT_INCLUDE });
  },
  async remove(scope, id) {
    await this.getById(scope, id);
    // A remise already granted to a dossier stays referenced by that dossier.
    // Deleting it would silently SetNull the link and lose the "combien de fois"
    // count, so refuse and point the user at the isActive toggle instead.
    const used = await prisma.inscriptionDiscount.count({ where: { discountId: id } });
    if (used > 0) {
      throw new ConflictError(
        `Remise utilisée par ${used} dossier(s) — désactivez-la au lieu de la supprimer`
      );
    }
    await prisma.discount.delete({ where: { id } });
  },

  /**
   * Resolve a catalogue remise for APPLICATION to a facture. Returns the fields
   * to snapshot onto the inscription — the value/type/motif always come from the
   * database, never from the client, so a tampered payload can't invent a 90 %
   * remise. Inactive remises are refused: they are retired policy.
   *
   * `canDiscountAdmin` is the caller's finance:discountAdmin permission. An
   * "admin" remise is refused without it — the picker hides those remises, so
   * reaching here means a hand-crafted request.
   */
  async resolveForApply(scope, id, { canDiscountAdmin = false } = {}) {
    const d = await this.getById(scope, id);
    if (d.isActive === false) throw new BadRequestError(`La remise « ${d.name} » est inactive`);
    if (d.tier === 'admin' && !canDiscountAdmin) {
      throw new ForbiddenError(`La remise « ${d.name} » est réservée à l'administrateur`);
    }
    return {
      discountId: d.id,
      // Prisma Decimal → Number: the callers do arithmetic on this.
      value: Number(d.value),
      type: d.type,
      // Snapshot the motif's name (falling back to the remise's own name) so the
      // facture line keeps its label even if the motif is renamed or deleted.
      label: d.reason?.name ?? d.name,
      tier: d.tier ?? 'standard',
      // Both proposed by the catalogue; the caller may override either per dossier.
      recurrence: d.defaultRecurrence ?? 'facture',
      serviceId: d.defaultServiceId ?? null,
    };
  },
};
/**
 * A percentage over 100 would wipe the whole facture. computeRemise clamps it,
 * which would silently hide the typo instead of surfacing it — refuse at write.
 */
function assertPercentInRange(type, value) {
  if (type === 'percent' && Number(value) > 100) {
    throw new BadRequestError('Un pourcentage ne peut pas dépasser 100 %');
  }
}

async function assertReason(scope, reasonId) {
  const r = await prisma.discountReason.findUnique({ where: { id: reasonId } });
  if (!r || r.schoolId !== scope) throw new BadRequestError("Le motif référencé n'existe pas");
}

async function assertService(scope, serviceId) {
  const s = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!s || s.schoolId !== scope) throw new BadRequestError("Le service ciblé n'existe pas");
}

/**
 * A remise aimed at a service it can never reduce would compute to 0 for ever,
 * looking configured while doing nothing. Both ways that happens are refused at
 * write time, where the message can still name the cause:
 *   - the service refuses this tier ("aucune remise", or "admin" for a standard
 *     remise);
 *   - the remise recurs monthly but the service is not billed monthly, so it
 *     never appears on an échéance.
 * Validates the MERGED row so patching either field alone is still caught.
 */
async function assertTargetDiscountable(patch, current) {
  const serviceId =
    patch.defaultServiceId !== undefined ? patch.defaultServiceId : current?.defaultServiceId;
  if (!serviceId) return;

  const tier = patch.tier ?? current?.tier ?? 'standard';
  const recurrence = patch.defaultRecurrence ?? current?.defaultRecurrence ?? 'facture';
  const s = await prisma.service.findUnique({
    where: { id: serviceId },
    select: { name: true, discountPolicy: true, frequency: true },
  });
  if (!s) throw new BadRequestError("Le service ciblé n'existe pas");

  if (!isLineDiscountable(s.discountPolicy, tier)) {
    throw new BadRequestError(
      s.discountPolicy === 'none'
        ? `« ${s.name} » n'accepte aucune remise — la remise ne réduirait jamais rien`
        : `« ${s.name} » n'accepte qu'une remise admin — passez la remise en « Administrateur uniquement »`
    );
  }
  if (recurrence === 'monthly' && s.frequency !== 'mensuel') {
    throw new BadRequestError(
      `« ${s.name} » n'est pas facturé mensuellement — une remise « chaque mois » ne l'atteindrait jamais`
    );
  }
}

/* -------------------------------------------- Tab 2: Grille tarifaire ------ */
// The Grille tarifaire is the MONTHLY TUITION (frais mensuel d'étude) per
// (école, niveau), stored on LevelTuition. (Service prices live on GrilleTarif,
// edited in the Services tab.)
export const tuitionService = {
  /** Monthly tuition of the école for every active niveau. */
  async list(scope) {
    const [levels, tuitions] = await Promise.all([
      prisma.level.findMany({
        where: { isActive: true },
        orderBy: { order: 'asc' },
        select: { id: true, labelFr: true, cycle: true },
      }),
      prisma.levelTuition.findMany({
        where: { schoolId: scope },
        select: { levelId: true, amount: true },
      }),
    ]);
    const byLevel = new Map(tuitions.map((t) => [t.levelId, t.amount]));
    return levels.map((l) => ({
      levelId: l.id,
      labelFr: l.labelFr,
      cycle: l.cycle,
      monthlyTuition: byLevel.get(l.id) ?? 0,
    }));
  },

  /** Set the école's monthly tuition for one niveau. */
  async save(scope, { levelId, monthlyTuition }) {
    const level = await prisma.level.findUnique({ where: { id: levelId } });
    if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
    const amount = Math.max(0, Number(monthlyTuition) || 0);
    const tuition = await prisma.levelTuition.upsert({
      where: { schoolId_levelId: { schoolId: scope, levelId } },
      create: { schoolId: scope, levelId, amount },
      update: { amount },
    });
    return { id: level.id, labelFr: level.labelFr, monthlyTuition: tuition.amount };
  },
};

export const grilleTarifService = {
  /** The grid: per niveau, the price lines (service × price + obligatoire). */
  async grid(scope, { levelId } = {}) {
    const [levels, services, tarifs] = await Promise.all([
      prisma.level.findMany({
        where: { isActive: true },
        orderBy: { order: 'asc' },
        select: { id: true, labelFr: true, cycle: true },
      }),
      prisma.service.findMany({ where: { schoolId: scope, isActive: true }, orderBy: { name: 'asc' } }),
      prisma.grilleTarif.findMany({ where: { schoolId: scope, ...(levelId ? { levelId } : {}) } }),
    ]);
    const byKey = Object.fromEntries(tarifs.map((t) => [`${t.levelId}:${t.serviceId}`, t]));
    const targetLevels = levelId ? levels.filter((l) => l.id === levelId) : levels;

    return {
      services,
      rows: targetLevels.map((lvl) => ({
        level: lvl,
        lines: services.map((s) => {
          const t = byKey[`${lvl.id}:${s.id}`];
          return {
            serviceId: s.id,
            serviceName: s.name,
            price: t?.price ?? 0,
            obligatoire: t?.obligatoire ?? true,
            // Which remise tier may reduce this line — the dossier's estimate
            // needs it to compute the same base as the backend.
            discountPolicy: s.discountPolicy ?? 'standard',
            set: Boolean(t),
          };
        }),
      })),
    };
  },

  /** Save (upsert) one price line for (niveau, service). */
  async saveLine(scope, { levelId, serviceId, price, obligatoire }) {
    const [level, service] = await Promise.all([
      prisma.level.findUnique({ where: { id: levelId } }),
      prisma.service.findUnique({ where: { id: serviceId } }),
    ]);
    if (!level) throw new BadRequestError("Le niveau référencé n'existe pas");
    if (!service || service.schoolId !== scope) {
      throw new BadRequestError("Le service référencé n'existe pas");
    }
    return prisma.grilleTarif.upsert({
      where: { serviceId_levelId: { serviceId, levelId } },
      update: { price, obligatoire },
      create: { schoolId: scope, serviceId, levelId, price, obligatoire },
    });
  },

  /** Remove a price line (service no longer charged for that niveau). */
  async removeLine(scope, { levelId, serviceId }) {
    const t = await prisma.grilleTarif.findUnique({
      where: { serviceId_levelId: { serviceId, levelId } },
    });
    if (t && t.schoolId === scope) {
      await prisma.grilleTarif.delete({ where: { id: t.id } });
    }
  },
};
