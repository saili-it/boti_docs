/**
 * WHO a financial document concerns — the élève it is about, and the parent who
 * actually hands over the money.
 *
 * The parent is the linked Prospect when there is one (the lead captured at step
 * 1 of the inscription) and the contact snapshot otherwise. This is the same
 * question `parentOf()` answers on the frontend (frontend/src/features/finance/
 * parent.js) and the same rule `groupByParent` groups by — the payments journal
 * and the encaissements screen would disagree about who paid if they drifted.
 *
 * Extracted from billingService.listPayments, where it started life inline: the
 * receipts list, the recouvrement worklist and the financial reports all need
 * exactly this resolution, and three copies would drift the way the remise
 * arithmetic did before @boti/core's money module existed.
 */

/** The columns `party()` reads. Spread into any `inscription` select/include. */
export const INSCRIPTION_PARTY_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  contactName: true,
  contactPhone: true,
  prospect: { select: { id: true, firstName: true, lastName: true, phone: true } },
};

/**
 * @param {object|null} ins an Inscription selected with INSCRIPTION_PARTY_SELECT
 * @returns {{inscriptionId, student, parentId, parentName, parentPhone}}
 */
export function party(ins) {
  const pr = ins?.prospect;
  return {
    inscriptionId: ins?.id ?? null,
    student: ins ? `${ins.lastName} ${ins.firstName}`.trim() : null,
    parentId: pr?.id ?? null,
    parentName: pr ? `${pr.lastName} ${pr.firstName}`.trim() : ins?.contactName || null,
    parentPhone: pr?.phone ?? ins?.contactPhone ?? null,
  };
}

/**
 * The OR-filter that searches a dossier by élève or by parent, used by every
 * finance list that offers a search box. Returns undefined when there is
 * nothing to search for, so it can be spread conditionally.
 */
export function inscriptionSearchFilter(q) {
  const search = q?.trim();
  if (!search) return undefined;
  const like = { contains: search, mode: 'insensitive' };
  return {
    OR: [
      { firstName: like },
      { lastName: like },
      { contactName: like },
      { contactPhone: like },
      { prospect: { firstName: like } },
      { prospect: { lastName: like } },
      { prospect: { phone: like } },
    ],
  };
}

/** Make a `to` date inclusive of its whole day, then build the paidAt filter. */
export function paidAtRange(from, to) {
  const paidAt = {};
  if (from) paidAt.gte = from;
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    paidAt.lte = end;
  }
  return Object.keys(paidAt).length ? { paidAt } : {};
}
