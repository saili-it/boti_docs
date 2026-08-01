import { prisma, BadRequestError, DISCOUNT_RECURRENCES } from '@boti/core';
import { discountService } from './tarification.service.js';

/**
 * The remises GRANTED to a dossier (InscriptionDiscount), as opposed to the
 * catalogue of remises the école offers (Discount, in tarification.service).
 *
 * A dossier may carry several — fratrie + personnel is the ordinary case — and
 * each one may:
 *   - target a single service (`serviceId`), or the whole eligible base;
 *   - apply to the inscription facture, to every month of the échéancier, or to
 *     both (`recurrence`).
 *
 * Values are always resolved server-side from the catalogue and snapshotted
 * here, so a tampered payload cannot invent a 90 % remise and editing the
 * catalogue later never rewrites a dossier's history.
 */
export const remiseService = {
  /** The remises granted to a dossier, oldest first (their display order). */
  async list(inscriptionId) {
    return prisma.inscriptionDiscount.findMany({
      where: { inscriptionId },
      orderBy: { createdAt: 'asc' },
      include: {
        discount: { select: { id: true, name: true, isActive: true } },
        service: { select: { id: true, name: true } },
      },
    });
  },

  /**
   * Replace the whole set of remises on a dossier — the multi-select on screen
   * is a set, so saving it is a set operation rather than a diff.
   *
   * Every catalogue entry is re-read and permission-checked; one bad entry fails
   * the call instead of silently granting the rest. Rows already carrying a
   * resolved `startPeriod` keep it, so re-saving the picker cannot slide a
   * recurring remise onto months it had not reached.
   *
   * @param {Array<{discountId?:string, serviceId?:string|null, recurrence?:string,
   *   value?:number, type?:string, label?:string, note?:string}>} entries
   */
  async set(scope, inscriptionId, entries, { canDiscountAdmin = false } = {}) {
    const rows = await this.resolve(scope, entries, { canDiscountAdmin });

    // Keep the period a recurring remise had already been anchored to. Matched on
    // the TARGET as well as the motif: the same remise may now be granted on
    // several services, and each of those rows carries its own anchor.
    const previous = await prisma.inscriptionDiscount.findMany({
      where: { inscriptionId },
      select: { discountId: true, serviceId: true, label: true, startPeriod: true },
    });
    const anchorOf = (r) =>
      previous.find(
        (p) =>
          (p.serviceId ?? null) === (r.serviceId ?? null) &&
          (r.discountId
            ? p.discountId === r.discountId
            : p.discountId === null && p.label === r.label)
      )?.startPeriod ?? null;

    await prisma.$transaction(async (tx) => {
      await tx.inscriptionDiscount.deleteMany({ where: { inscriptionId } });
      if (!rows.length) return;
      await tx.inscriptionDiscount.createMany({
        data: rows.map((r) => ({ ...r, inscriptionId, startPeriod: anchorOf(r) })),
      });
    });

    return this.list(inscriptionId);
  },

  /**
   * Validate + resolve client entries into rows ready to persist, WITHOUT
   * writing them. generateFacture uses this to price a facture from a picker
   * selection before the dossier has any remise stored.
   */
  async resolve(scope, entries, { canDiscountAdmin = false } = {}) {
    const out = [];
    // Granting the same catalogue remise twice ON THE SAME TARGET would double the
    // reduction. Keyed on (remise, service) rather than on the remise alone: the
    // picker is service by service, so "remise A sur le transport" and "remise A
    // sur le restaurant" are two legitimate grants of one motif.
    const seenCatalogue = new Set();

    for (const e of entries || []) {
      if (e.recurrence && !DISCOUNT_RECURRENCES.includes(e.recurrence)) {
        throw new BadRequestError(`Récurrence inconnue : ${e.recurrence}`);
      }
      if (e.serviceId) await assertServiceInScope(scope, e.serviceId);

      if (e.discountId) {
        const key = `${e.discountId}::${e.serviceId ?? ''}`;
        if (seenCatalogue.has(key)) continue;
        seenCatalogue.add(key);
        out.push(await fromCatalogue(scope, e, canDiscountAdmin));
      } else {
        const row = negotiated(e);
        if (row) out.push(row);
      }
    }
    return out;
  },

  /**
   * Persisted rows → the shape computeRemises expects. Prisma hands Decimal
   * back as an object, and the arithmetic needs numbers.
   *
   * `serviceLabel` names the targeted service on the negative line it becomes —
   * include the `service` relation (list() does) and the facture reads "Remise —
   * Fratrie (Transport)" instead of two indistinguishable "Remise — Fratrie".
   */
  toComputation(rows) {
    return (rows || []).map((r) => ({
      discountId: r.discountId ?? null,
      serviceId: r.serviceId ?? null,
      serviceLabel: r.service?.name ?? null,
      label: r.label,
      type: r.type,
      value: Number(r.value),
      tier: r.tier ?? 'standard',
      recurrence: r.recurrence ?? 'facture',
      startPeriod: r.startPeriod ?? null,
      endPeriod: r.endPeriod ?? null,
    }));
  },
};

/**
 * A catalogue remise, re-read from the database. The value/type/motif always come
 * from there and never from the client, so a tampered payload cannot invent a
 * 90 % remise.
 */
async function fromCatalogue(scope, entry, canDiscountAdmin) {
  const d = await discountService.resolveForApply(scope, entry.discountId, { canDiscountAdmin });
  return {
    discountId: d.discountId,
    label: d.label,
    type: d.type,
    value: d.value,
    tier: d.tier,
    note: entry.note ?? null,
    // The catalogue proposes both of these; the dossier may override them.
    // `serviceId` tests `!== undefined` so an explicit null widens a targeted
    // remise back to the whole base, while omitting the field keeps the
    // catalogue's target.
    recurrence: entry.recurrence ?? d.recurrence,
    serviceId: entry.serviceId !== undefined ? entry.serviceId : d.serviceId,
  };
}

/**
 * A remise négociée — a one-off amount typed by finance, with no catalogue row
 * behind it. Always standard tier: granting it at the admin tier would let
 * finance:write reduce the services reserved to an admin remise.
 *
 * @returns the row, or null when there is no amount to grant.
 */
function negotiated(entry) {
  const value = Number(entry.value) || 0;
  if (value <= 0) return null;
  if (entry.type === 'percent' && value > 100) {
    throw new BadRequestError('Un pourcentage ne peut pas dépasser 100 %');
  }
  return {
    discountId: null,
    serviceId: entry.serviceId ?? null,
    label: entry.label?.trim() || 'Remise négociée',
    type: entry.type === 'fixed' ? 'fixed' : 'percent',
    value,
    tier: 'standard',
    note: entry.note ?? null,
    recurrence: entry.recurrence ?? 'facture',
  };
}

async function assertServiceInScope(scope, serviceId) {
  const s = await prisma.service.findUnique({ where: { id: serviceId }, select: { schoolId: true } });
  if (!s || s.schoolId !== scope) {
    throw new BadRequestError("Le service ciblé par la remise n'existe pas");
  }
}
