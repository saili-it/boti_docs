import {
  prisma,
  putObject,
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
      // Le rang d'abord — une école range ses rubriques par poids, pas par
      // alphabet — puis le nom, puis l'`id` pour départager : deux rubriques
      // de même rang sortiraient sinon dans un ordre qui change d'une requête
      // à l'autre, et la liste sauterait sous les yeux.
      orderBy: [{ category: 'asc' }, { order: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
  },

  /**
   * L'arbre : les regroupements, chacun avec ses sous-rubriques.
   *
   * Construit ICI et non à l'écran : la profondeur est une règle du produit
   * (deux niveaux), et la laisser déduire par le client, c'est accepter qu'un
   * second client la déduise autrement.
   */
  async tree(scope, { category, active } = {}) {
    const plates = await this.list(scope, { category, active });
    const parIdParent = new Map();
    for (const r of plates) {
      if (!r.parentId) continue;
      parIdParent.set(r.parentId, [...(parIdParent.get(r.parentId) ?? []), r]);
    }
    // Une sous-rubrique dont le parent a été filtré (désactivé, ou d'une autre
    // catégorie) remonte à la racine plutôt que de disparaître : une rubrique
    // invisible reste utilisée par des dépenses.
    const visibles = new Set(plates.map((r) => r.id));
    const racines = plates.filter((r) => !r.parentId || !visibles.has(r.parentId));
    return racines.map((r) => ({ ...r, enfants: parIdParent.get(r.id) ?? [] }));
  },

  async getById(scope, id) {
    const row = await prisma.expenseRubrique.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Rubrique introuvable');
    if (row.schoolId !== scope) throw new ForbiddenError('La rubrique appartient à un autre établissement');
    return row;
  },

  async create(scope, data) {
    if (!isExpenseCategory(data.category)) throw new BadRequestError('Catégorie inconnue');
    const parentId = await assertParent(scope, data.parentId, null, data.category);
    try {
      return await prisma.expenseRubrique.create({
        data: { ...data, parentId, schoolId: scope },
      });
    } catch (e) {
      throw mapDup(e);
    }
  },

  async update(scope, id, data) {
    const actuelle = await this.getById(scope, id);
    const { schoolId, ...rest } = data;
    if (rest.category && !isExpenseCategory(rest.category)) throw new BadRequestError('Catégorie inconnue');
    if (rest.parentId !== undefined) {
      rest.parentId = await assertParent(scope, rest.parentId, id, rest.category ?? actuelle.category);
    }
    try {
      return await prisma.expenseRubrique.update({ where: { id }, data: rest });
    } catch (e) {
      throw mapDup(e);
    }
  },

  /**
   * L'icône : une image, rangée dans MinIO comme la photo d'un employé.
   *
   * La clé est FIXE — `rubriques/<id>/icon` — donc un nouveau dépôt écrase
   * l'ancien et ne laisse rien derrière.
   */
  async setIcon(scope, id, { contentType, buffer }) {
    await this.getById(scope, id);
    if (!contentType?.startsWith('image/')) throw new BadRequestError('Le fichier doit être une image');
    if (!buffer?.length) throw new BadRequestError('Aucun fichier téléversé');
    // 2 Mo : une icône de liste fait quelques kilo-octets. Au-delà c'est une
    // photo qu'on affichera en 32 pixels — autant la refuser tout de suite que
    // faire télécharger deux mégas à chaque ouverture de l'écran.
    if (buffer.length > 2 * 1024 * 1024) {
      throw new BadRequestError('Icône trop lourde — 2 Mo au maximum');
    }
    const objectKey = `rubriques/${id}/icon`;
    await putObject(objectKey, buffer, buffer.length, { 'Content-Type': contentType });
    return prisma.expenseRubrique.update({ where: { id }, data: { icon: objectKey } });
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

/**
 * Le parent d'une rubrique — vérifié, ou refusé.
 *
 * QUATRE refus, et chacun protège une chose différente :
 *
 *   il n'existe pas / n'est pas de l'école  — le garde-fou habituel ;
 *   c'est elle-même                          — une rubrique sous elle-même
 *                                              disparaîtrait de l'arbre ;
 *   il a déjà un parent                      — LE TROISIÈME NIVEAU. C'est la
 *                                              règle que le modèle annonce et
 *                                              que seul ce service peut tenir ;
 *   elle a déjà des enfants                  — la ranger sous un autre en
 *                                              ferait un troisième niveau par
 *                                              l'autre bout, ce qu'on oublie
 *                                              en ne regardant que le parent.
 *
 * La CATÉGORIE doit aussi correspondre : un regroupement « Personnel » qui
 * contiendrait une rubrique « Investissement » ferait mentir le récapitulatif,
 * qui somme par catégorie.
 */
async function assertParent(scope, parentId, selfId, category) {
  if (!parentId) return null;
  if (parentId === selfId) throw new BadRequestError('Une rubrique ne peut pas se contenir elle-même');

  const parent = await prisma.expenseRubrique.findUnique({ where: { id: parentId } });
  if (!parent) throw new BadRequestError('Le regroupement référencé n’existe pas');
  if (parent.schoolId !== scope) {
    throw new ForbiddenError('Le regroupement appartient à un autre établissement');
  }
  if (parent.parentId) {
    throw new BadRequestError(
      `« ${parent.name} » est déjà une sous-rubrique : les rubriques n’ont que deux niveaux`
    );
  }
  if (category && parent.category !== category) {
    throw new BadRequestError(
      `« ${parent.name} » appartient à une autre catégorie de dépense`
    );
  }
  if (selfId) {
    const enfants = await prisma.expenseRubrique.count({ where: { parentId: selfId } });
    if (enfants) {
      throw new BadRequestError(
        'Cette rubrique contient déjà des sous-rubriques : elle ne peut pas être rangée sous une autre'
      );
    }
  }
  return parentId;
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
