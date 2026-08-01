/**
 * Who pays for a dossier — the household, not the child.
 *
 * Finance collects from a PARENT: one family with two children at the école is
 * one person at the desk, one conversation, one balance. The dossiers stay
 * separate (each child has its own facture, échéancier and signature), but the
 * encaissements screen groups them so the clerk sees the household.
 *
 * The parent is the linked Prospect when there is one (the lead captured at
 * step 1 of the inscription) and the contact snapshot otherwise. This mirrors
 * party() in billing.service.js — both answer the same question, and the
 * payments journal would disagree with this screen if they drifted apart.
 */

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * A stable key to group dossiers of the same household by.
 *
 * The prospect id when the dossier is linked to one; otherwise the contact
 * phone (normalised — the same number gets typed "06 12 34" and "0612-34"),
 * then the contact name. A dossier carrying none of the three keys on its own
 * id, so it forms a group of one rather than piling up with every other
 * anonymous dossier under a shared empty key.
 */
export function parentKey(ins) {
  if (ins.prospect?.id) return `p:${ins.prospect.id}`;
  const phone = (ins.contactPhone ?? '').replace(/[\s.\-()]/g, '');
  if (phone) return `t:${phone}`;
  const name = (ins.contactName ?? '').trim().toLowerCase();
  if (name) return `n:${name}`;
  return `i:${ins.id}`;
}

/** The parent's identity as this screen displays it. */
export function parentOf(ins) {
  const p = ins.prospect;
  return {
    key: parentKey(ins),
    prospectId: p?.id ?? null,
    name: (p ? `${p.lastName ?? ''} ${p.firstName ?? ''}`.trim() : ins.contactName) || 'Parent inconnu',
    phone: p?.phone ?? ins.contactPhone ?? null,
    email: p?.email ?? ins.contactEmail ?? null,
    // The secretary's note lives on the prospect and concerns the family.
    note: p?.note ?? null,
  };
}

/**
 * One entry per household: its dossiers plus what the family owes in total.
 *
 * `unbilled` counts the children still waiting for a facture — they contribute
 * nothing to the totals, so without it a family whose second child is not billed
 * yet would read as fully settled.
 */
export function groupByParent(inscriptions) {
  const groups = new Map();

  for (const ins of inscriptions || []) {
    const parent = parentOf(ins);
    let g = groups.get(parent.key);
    if (!g) {
      g = { ...parent, dossiers: [], total: 0, paid: 0, reste: 0, unbilled: 0 };
      groups.set(parent.key, g);
    }
    g.dossiers.push(ins);

    const f = ins.facture;
    if (!f) {
      g.unbilled += 1;
      continue;
    }
    const total = Number(f.totalAmount) || 0;
    const paid = Number(f.paidAmount) || 0;
    g.total += total;
    g.paid += paid;
    g.reste += Math.max(0, total - paid);
  }

  return [...groups.values()]
    .map((g) => ({
      ...g,
      total: round2(g.total),
      paid: round2(g.paid),
      reste: round2(g.reste),
      // A family is only listed once, so the name is the natural sort key.
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** The distinct dossier statuses in a household, in workflow order. */
const STATUS_ORDER = ['pending_validation', 'validated', 'completed', 'rejected'];
export function groupStatuses(group) {
  const seen = [...new Set((group.dossiers || []).map((d) => d.status))];
  return seen.sort((a, b) => STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b));
}
