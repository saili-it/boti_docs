import {
  prisma,
  putObject,
  removeObject,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} from '@boti/core';
import { isExpenseCategory } from '../constants/expense-categories.js';

/**
 * Les états d'une dépense. En CODE, jamais en enum Prisma : une école qui
 * invente « en révision » ne doit pas attendre une migration.
 *
 *   pending   proposée, en attente d'autorisation — NE COMPTE DANS AUCUN TOTAL
 *   approved  autorisée, ou saisie directement par la finance
 *   refused   refusée, avec son motif. Conservée : un refus est une
 *             information, et le supprimer effacerait la demande ET la raison
 */
export const EXPENSE_STATES = Object.freeze(['pending', 'approved', 'refused']);
export const EXPENSE_STATE_LABEL = Object.freeze({
  pending: 'En attente',
  approved: 'Autorisée',
  refused: 'Refusée',
});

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
  async list(scope, {
    category, rubriqueId, from, to,
    academicYearId, method, invoiceNumber, createdById, q, state,
  } = {}) {
    if (category && !isExpenseCategory(category)) throw new BadRequestError('Catégorie inconnue');
    const spentAt = dateRange(from, to);
    const rows = await prisma.expense.findMany({
      where: {
        schoolId: scope,
        ...(category ? { category } : {}),
        // La rubrique filtrée est un REGROUPEMENT : on prend aussi ses
        // sous-rubriques. Filtrer sur « Salaires et compensations » et n'obtenir
        // que les dépenses saisies sur le groupe lui-même — jamais celles de
        // « avance sur salaire » — donnerait un total faux sans le dire.
        ...(rubriqueId
          ? { OR: [{ rubriqueId }, { rubrique: { parentId: rubriqueId } }] }
          : {}),
        ...(spentAt ? { spentAt } : {}),
        ...(academicYearId ? { academicYearId } : {}),
        ...(method ? { method } : {}),
        ...(invoiceNumber ? { invoiceNumber: { contains: invoiceNumber, mode: 'insensitive' } } : {}),
        ...(createdById ? { createdById } : {}),
        // MÊME DÉFAUT QUE LE RÉCAPITULATIF : seules les dépenses AUTORISÉES.
        // Sans ça, la liste montrerait une demande en attente que le total
        // ignore — et le tableau annoncerait une somme qu'on ne retrouve pas
        // en additionnant ses lignes. La file des demandes demande son état
        // explicitement, et l'obtient.
        state: state ?? 'approved',
        ...(q
          ? {
            OR: [
              { label: { contains: q, mode: 'insensitive' } },
              { supplier: { contains: q, mode: 'insensitive' } },
              { rubriqueLabel: { contains: q, mode: 'insensitive' } },
              { note: { contains: q, mode: 'insensitive' } },
            ],
          }
          : {}),
      },
      // L'`id` départage : deux dépenses du même jour sortiraient sinon dans un
      // ordre qui change d'une requête à l'autre, et deux pages consécutives
      // partageraient des lignes.
      orderBy: [{ spentAt: 'desc' }, { id: 'desc' }],
      include: {
        rubrique: { select: { id: true, name: true, color: true, icon: true, parentId: true,
          parent: { select: { id: true, name: true, color: true, icon: true } } } },
        academicYear: { select: { id: true, label: true } },
        _count: { select: { documents: true } },
      },
    });
    return rows;
  },

  async getById(scope, id) {
    const row = await prisma.expense.findUnique({
      where: { id },
      include: {
        rubrique: { select: { id: true, name: true, color: true, icon: true, parentId: true,
          parent: { select: { id: true, name: true, color: true, icon: true } } } },
        academicYear: { select: { id: true, label: true } },
        documents: { orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }] },
      },
    });
    if (!row) throw new NotFoundError('Dépense introuvable');
    if (row.schoolId !== scope) throw new ForbiddenError('La dépense appartient à un autre établissement');
    return row;
  },

  async create(scope, data, auteur = {}) {
    const { rubriqueId, rubriqueLabel } = await resolveRubrique(scope, data.category, data.rubriqueId);
    const cree = await prisma.expense.create({
      data: {
        schoolId: scope,
        category: data.category,
        rubriqueId,
        rubriqueLabel,
        label: data.label?.trim() || rubriqueLabel || 'Dépense',
        supplier: data.supplier ?? null,
        invoiceNumber: data.invoiceNumber ?? null,
        academicYearId: data.academicYearId ?? null,
        amount: Math.max(0, Number(data.amount) || 0),
        spentAt: data.spentAt ? new Date(data.spentAt) : undefined,
        method: data.method ?? 'cash',
        reference: data.reference ?? null,
        note: data.note ?? null,
        // Qui a saisi — recopié, pour rester lisible après son départ.
        createdById: auteur.userId ?? null,
        createdByLabel: auteur.userLabel ?? null,
      },
    });
    return this.getById(scope, cree.id);
  },

  /**
   * Une DEMANDE : la même dépense, mais qui attend d'être autorisée.
   *
   * Le seul écart avec `create` est l'état de départ. Une méthode distincte
   * plutôt qu'un drapeau dans le corps de la requête : `state` deviendrait
   * alors un champ que le client choisit, et un comptable pourrait poster
   * `state: 'approved'` en contournant l'autorisation qu'on vient d'exiger.
   */
  async request(scope, data, auteur = {}) {
    const cree = await this.create(scope, data, auteur);
    await prisma.expense.update({
      where: { id: cree.id },
      data: { state: 'pending', decidedById: null, decidedByLabel: null, decidedAt: null, decisionNote: null },
    });
    return this.getById(scope, cree.id);
  },

  /**
   * Trancher une demande — autoriser ou refuser.
   *
   * Le DROIT se vérifie dans la route (`finance:validate`) : le service ne
   * connaît pas l'auteur de la requête. Ce qu'il tient, lui, c'est qu'on ne
   * tranche QUE ce qui attend : re-autoriser une dépense déjà autorisée
   * réécrirait sa décision et son auteur, et effacerait qui l'avait signée.
   */
  async decide(scope, id, { state, note } = {}, auteur = {}) {
    const dep = await this.getById(scope, id);
    if (!['approved', 'refused'].includes(state)) {
      throw new BadRequestError('Décision invalide : autoriser ou refuser');
    }
    if (dep.state !== 'pending') {
      throw new ConflictError(
        dep.state === 'approved'
          ? 'Cette dépense est déjà autorisée'
          : 'Cette demande a déjà été refusée'
      );
    }
    if (state === 'refused' && !String(note ?? '').trim()) {
      throw new BadRequestError('Un motif est requis pour refuser une demande');
    }
    await prisma.expense.update({
      where: { id },
      data: {
        state,
        decidedById: auteur.userId ?? null,
        decidedByLabel: auteur.userLabel ?? null,
        decidedAt: new Date(),
        decisionNote: String(note ?? '').trim() || null,
      },
    });
    return this.getById(scope, id);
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
  /**
   * Le récapitulatif — et il porte SUR CE QUE LE TABLEAU MONTRE.
   *
   * Il ne connaissait que la catégorie et les dates. Depuis que l'écran filtre
   * aussi par rubrique, année, mode, facture et texte libre, un total figé
   * au-dessus d'une liste rétrécie annonçait un montant que personne n'aurait
   * pu retrouver en additionnant les lignes. Un chiffre faux en gros
   * caractères est pire que pas de chiffre du tout.
   *
   * `byCategory` reste calculé SANS le filtre de catégorie : ce sont les
   * quatre tuiles, et elles doivent continuer à montrer les trois autres
   * catégories même quand on en isole une.
   */
  async summary(scope, {
    category, from, to, rubriqueId, academicYearId, method, invoiceNumber, createdById, q, state,
  } = {}) {
    if (category && !isExpenseCategory(category)) throw new BadRequestError('Catégorie inconnue');
    const spentAt = dateRange(from, to);
    const communs = {
      schoolId: scope,
      // SEULES LES DÉPENSES AUTORISÉES COMPTENT. Une demande en attente n'a
      // pas encore coûté un dirham ; l'inclure ferait annoncer une charge qui
      // peut être refusée. Un état explicitement demandé l'emporte — la file
      // des demandes veut, elle, son propre total.
      state: state ?? 'approved',
      ...(spentAt ? { spentAt } : {}),
      ...(rubriqueId
        ? { OR: [{ rubriqueId }, { rubrique: { parentId: rubriqueId } }] }
        : {}),
      ...(academicYearId ? { academicYearId } : {}),
      ...(method ? { method } : {}),
      ...(invoiceNumber ? { invoiceNumber: { contains: invoiceNumber, mode: 'insensitive' } } : {}),
      ...(createdById ? { createdById } : {}),
      ...(q
        ? {
          OR: [
            { label: { contains: q, mode: 'insensitive' } },
            { supplier: { contains: q, mode: 'insensitive' } },
            { rubriqueLabel: { contains: q, mode: 'insensitive' } },
            { note: { contains: q, mode: 'insensitive' } },
          ],
        }
        : {}),
    };
    const grouped = await prisma.expense.groupBy({
      by: ['category'],
      where: communs,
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

/* ------------------------------------------ Pièces jointes d'une dépense --- */

/**
 * Les justificatifs : facture scannée, bon de commande, reçu.
 *
 * Dépôt LIBRE, comme le dossier d'un employé — un libellé saisi au moment de
 * déposer, rien de déclaré obligatoire. Une dépense sans pièce n'est pas
 * refusée : beaucoup n'en ont pas, et bloquer la saisie sur un scan à trouver
 * ferait renoncer à enregistrer la dépense, ce qui est bien pire.
 */
export const expenseDocumentService = {
  async list(scope, expenseId) {
    await expenseService.getById(scope, expenseId);
    return prisma.expenseDocument.findMany({
      where: { expenseId },
      orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
    });
  },

  async add(scope, expenseId, { label, fileName, contentType, buffer }, auteur = {}) {
    await expenseService.getById(scope, expenseId);
    const intitule = String(label ?? '').trim() || fileName || 'Justificatif';
    if (!buffer?.length) throw new BadRequestError('Aucun fichier téléversé');
    if (buffer.length > 15 * 1024 * 1024) {
      throw new BadRequestError('Fichier trop lourd — 15 Mo au maximum');
    }

    // La clé porte l'identifiant de la PIÈCE, jamais son libellé : deux
    // « Facture » doivent coexister, et un renommage ne doit pas laisser un
    // objet introuvable derrière lui.
    const id = `edoc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const objectKey = `expenses/${expenseId}/documents/${id}`;
    await putObject(objectKey, buffer, buffer.length, {
      'Content-Type': contentType || 'application/octet-stream',
    });

    return prisma.expenseDocument.create({
      data: {
        id, schoolId: scope, expenseId, label: intitule, objectKey,
        fileName: fileName || intitule, contentType: contentType || null, size: buffer.length,
        uploadedById: auteur.userId ?? null, uploadedByLabel: auteur.userLabel ?? null,
      },
    });
  },

  async getForServe(scope, id) {
    const doc = await prisma.expenseDocument.findUnique({ where: { id } });
    if (!doc) throw new NotFoundError('Pièce introuvable');
    if (doc.schoolId !== scope) throw new ForbiddenError('La pièce appartient à un autre établissement');
    return doc;
  },

  /**
   * La ligne part D'ABORD, l'objet ensuite. Dans l'ordre inverse, un échec en
   * base laisserait une pièce qui s'affiche et ne s'ouvre plus — un objet
   * orphelin ne se voit pas, une pièce cassée à l'écran, si.
   */
  async remove(scope, expenseId, id) {
    await expenseService.getById(scope, expenseId);
    const doc = await this.getForServe(scope, id);
    if (doc.expenseId !== expenseId) {
      throw new BadRequestError("Cette pièce n'appartient pas à cette dépense");
    }
    await prisma.expenseDocument.delete({ where: { id } });
    await removeObject(doc.objectKey).catch(() => {});
    return { removed: true };
  },
};
