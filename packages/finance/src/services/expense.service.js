import {
  prisma,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} from '@boti/core';
import { isExpenseCategory } from '../constants/expense-categories.js';

/* ---------------------------------------------------- Rubriques (labels) --- */
// Free-text expense types the école defines under a fixed catégorie.
export const expenseRubriqueService = {
  /**
   * Rubriques for the école, optionally filtered to one catégorie and/or to
   * active-only (`active: true` hides deactivated rubriques server-side).
   */
  async list(scope, { category, active } = {}) {
    if (category && !isExpenseCategory(category)) throw new BadRequestError('Catégorie inconnue');
    return prisma.expenseRubrique.findMany({
      where: {
        schoolId: scope,
        ...(category ? { category } : {}),
        ...(active ? { isActive: true } : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  },

  async getById(scope, id) {
    const row = await prisma.expenseRubrique.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Rubrique introuvable');
    if (row.schoolId !== scope) throw new ForbiddenError('La rubrique appartient à un autre établissement');
    return row;
  },

  async create(scope, data) {
    if (!isExpenseCategory(data.category)) throw new BadRequestError('Catégorie inconnue');
    try {
      return await prisma.expenseRubrique.create({ data: { ...data, schoolId: scope } });
    } catch (e) {
      throw mapDup(e);
    }
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { schoolId, ...rest } = data;
    if (rest.category && !isExpenseCategory(rest.category)) throw new BadRequestError('Catégorie inconnue');
    try {
      return await prisma.expenseRubrique.update({ where: { id }, data: rest });
    } catch (e) {
      throw mapDup(e);
    }
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    // Expense.rubriqueId is SetNull on delete; the snapshot label is preserved.
    await prisma.expenseRubrique.delete({ where: { id } });
  },
};

function mapDup(e) {
  if (e?.code === 'P2002') return new ConflictError('Une rubrique avec ce nom existe déjà dans cette catégorie');
  return e;
}

/* -------------------------------------------------- Expenses (transactions) */
export const expenseService = {
  /**
   * List recorded expenses, most recent first. Optional filters: category,
   * rubriqueId, and a [from, to] date window on spentAt.
   */
  async list(scope, { category, rubriqueId, from, to } = {}) {
    if (category && !isExpenseCategory(category)) throw new BadRequestError('Catégorie inconnue');
    const spentAt = dateRange(from, to);
    return prisma.expense.findMany({
      where: {
        schoolId: scope,
        ...(category ? { category } : {}),
        ...(rubriqueId ? { rubriqueId } : {}),
        ...(spentAt ? { spentAt } : {}),
      },
      orderBy: { spentAt: 'desc' },
      include: { rubrique: { select: { id: true, name: true } } },
    });
  },

  async getById(scope, id) {
    const row = await prisma.expense.findUnique({
      where: { id },
      include: { rubrique: { select: { id: true, name: true } } },
    });
    if (!row) throw new NotFoundError('Dépense introuvable');
    if (row.schoolId !== scope) throw new ForbiddenError('La dépense appartient à un autre établissement');
    return row;
  },

  async create(scope, data) {
    const { rubriqueId, rubriqueLabel } = await resolveRubrique(scope, data.category, data.rubriqueId);
    return prisma.expense.create({
      data: {
        schoolId: scope,
        category: data.category,
        rubriqueId,
        rubriqueLabel,
        amount: Math.max(0, Number(data.amount) || 0),
        spentAt: data.spentAt ? new Date(data.spentAt) : undefined,
        method: data.method ?? 'cash',
        reference: data.reference ?? null,
        note: data.note ?? null,
      },
      include: { rubrique: { select: { id: true, name: true } } },
    });
  },

  async update(scope, id, data) {
    const current = await this.getById(scope, id);
    const category = data.category ?? current.category;
    const categoryChanged = data.category !== undefined && data.category !== current.category;
    // Re-resolve the rubrique when the rubrique is explicitly set, OR when the
    // category changed. If the category changed without a new rubrique, the old
    // rubrique belongs to the old category, so drop it rather than keep a
    // mismatched (or error-raising) reference.
    let rubriquePatch = {};
    if (data.rubriqueId !== undefined || categoryChanged) {
      const nextRubriqueId =
        data.rubriqueId !== undefined ? data.rubriqueId : categoryChanged ? null : current.rubriqueId;
      const { rubriqueId, rubriqueLabel } = await resolveRubrique(scope, category, nextRubriqueId);
      rubriquePatch = { rubriqueId, rubriqueLabel };
    }
    return prisma.expense.update({
      where: { id },
      data: {
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...rubriquePatch,
        ...(data.amount !== undefined ? { amount: Math.max(0, Number(data.amount) || 0) } : {}),
        ...(data.spentAt !== undefined ? { spentAt: new Date(data.spentAt) } : {}),
        ...(data.method !== undefined ? { method: data.method } : {}),
        ...(data.reference !== undefined ? { reference: data.reference } : {}),
        ...(data.note !== undefined ? { note: data.note } : {}),
      },
      include: { rubrique: { select: { id: true, name: true } } },
    });
  },

  async remove(scope, id) {
    await this.getById(scope, id);
    await prisma.expense.delete({ where: { id } });
  },

  /**
   * Totals per catégorie plus a grand total + count. `byCategory` always covers
   * every catégorie over the date window (so the per-catégorie cards stay
   * complete), while `total`/`count` honour the optional `category` filter so
   * the table footer matches exactly the rows being shown.
   */
  async summary(scope, { category, from, to } = {}) {
    if (category && !isExpenseCategory(category)) throw new BadRequestError('Catégorie inconnue');
    const spentAt = dateRange(from, to);
    const grouped = await prisma.expense.groupBy({
      by: ['category'],
      where: { schoolId: scope, ...(spentAt ? { spentAt } : {}) },
      _sum: { amount: true },
      _count: { _all: true },
    });
    const byCategory = Object.fromEntries(
      grouped.map((g) => [g.category, { total: g._sum.amount ?? 0, count: g._count._all }])
    );
    // Grand total/count reflect the active category filter (matches the table).
    const scoped = category ? grouped.filter((g) => g.category === category) : grouped;
    const total = scoped.reduce((s, g) => s + (g._sum.amount ?? 0), 0);
    const count = scoped.reduce((s, g) => s + g._count._all, 0);
    return { byCategory, total, count };
  },
};

/* ------------------------------------------------------------------ helpers */

/** Build a Prisma date filter from optional from/to (inclusive of the day). */
function dateRange(from, to) {
  if (!from && !to) return undefined;
  const range = {};
  if (from) range.gte = new Date(from);
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    range.lte = end;
  }
  return range;
}

/**
 * Validate the chosen rubrique against the school + category and return the id
 * plus a snapshot label. A null rubrique is allowed (uncategorised expense).
 */
async function resolveRubrique(scope, category, rubriqueId) {
  if (!rubriqueId) return { rubriqueId: null, rubriqueLabel: null };
  const r = await prisma.expenseRubrique.findUnique({ where: { id: rubriqueId } });
  if (!r || r.schoolId !== scope) throw new BadRequestError("La rubrique référencée n'existe pas");
  if (r.category !== category) throw new BadRequestError("La rubrique n'appartient pas à cette catégorie");
  return { rubriqueId: r.id, rubriqueLabel: r.name };
}
