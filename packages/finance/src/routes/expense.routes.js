import { z } from 'zod';
import { activeSchoolId, BadRequestError } from '@boti/core';
import { EXPENSE_CATEGORY_CODES } from '../constants/expense-categories.js';
import {
  expenseService, expenseRubriqueService, expenseDocumentService,
} from '../services/expense.service.js';

const category = z.enum(EXPENSE_CATEGORY_CODES);

const rubriqueBody = z.object({
  category,
  name: z.string().min(1).max(120),
  isActive: z.boolean().optional(),
  // « #7c3aed », et rien d'autre. Une couleur libre finirait en `red`, en
  // `rgb(...)` ou en chaîne vide selon le navigateur, et l'écran devrait
  // deviner. La chaîne vide est acceptée pour dire « aucune couleur ».
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Une couleur au format #RRGGBB est attendue')
    .optional().nullable().or(z.literal('')),
  // Le REGROUPEMENT parent. `null` remet la rubrique à la racine ; absent veut
  // dire « n'y touche pas ». Le service refuse le troisième niveau.
  parentId: z.string().min(1).optional().nullable(),
  order: z.coerce.number().int().min(0).max(9999).optional(),
});

const expenseBody = z.object({
  category,
  rubriqueId: z.string().min(1).optional().nullable(),
  // CE QUE C'EST, en clair. La rubrique dit la famille ; trois lignes
  // « Frais de fonctionnement » à 100, 800 et 1 500 DH ne se distinguent pas
  // sans intitulé, et c'est la première colonne du tableau.
  label: z.string().trim().min(1, 'Un intitulé est requis').max(160),
  supplier: z.string().trim().max(160).optional().nullable(),
  invoiceNumber: z.string().trim().max(80).optional().nullable(),
  academicYearId: z.string().min(1).optional().nullable(),
  amount: z.number().min(0).max(100000000),
  spentAt: z.coerce.date().optional(),
  method: z.enum(['cash', 'cheque', 'virement', 'carte']).optional(),
  reference: z.string().max(120).optional().nullable(),
  note: z.string().max(500).optional().nullable(),
});

/**
 * Dépenses (school outgoing spend). Mounted under /api/finance. Guarded by the
 * `finance` permission (Dépenses is part of the Gestion financière module).
 * Scoped to the active établissement.
 *   /expenses            — recorded transactions
 *   /expenses/summary    — totals per catégorie
 *   /expense-rubriques   — the free-text labels under each catégorie
 */
export default async function expenseRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('finance:write')] };
  const scope = (req) => activeSchoolId(req);

  // ---- Rubriques (labels) ---------------------------------------------------
  fastify.get('/expense-rubriques', canRead, async (r) => {
    const q = z
      .object({ category: category.optional(), active: z.coerce.boolean().optional() })
      .parse(r.query);
    return { rubriques: await expenseRubriqueService.list(scope(r), q) };
  });
  fastify.post('/expense-rubriques', canWrite, async (r, reply) =>
    reply.code(201).send({ rubrique: await expenseRubriqueService.create(scope(r), rubriqueBody.parse(r.body)) }));
  fastify.put('/expense-rubriques/:id', canWrite, async (r) => ({
    rubrique: await expenseRubriqueService.update(scope(r), r.params.id, rubriqueBody.partial().parse(r.body)),
  }));
  /** L'arbre : les regroupements avec leurs sous-rubriques. */
  fastify.get('/expense-rubriques/arbre', canRead, async (r) => {
    const q = z
      .object({ category: category.optional(), active: z.coerce.boolean().optional() })
      .parse(r.query);
    return { rubriques: await expenseRubriqueService.tree(scope(r), q) };
  });

  /** L'icône. Multipart, champ « file ». */
  fastify.post('/expense-rubriques/:id/icone', canWrite, async (r, reply) => {
    const part = await r.file();
    if (!part) throw new BadRequestError('Aucun fichier téléversé');
    const buffer = await part.toBuffer();
    const rubrique = await expenseRubriqueService.setIcon(
      scope(r), r.params.id, { contentType: part.mimetype, buffer }
    );
    return reply.code(201).send({ rubrique });
  });

  fastify.delete('/expense-rubriques/:id', canWrite, async (r, reply) => {
    await expenseRubriqueService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });

  // ---- Expenses (transactions) ---------------------------------------------
  const listQuery = z.object({
    academicYearId: z.string().min(1).optional(),
    method: z.enum(['cash', 'cheque', 'virement', 'carte']).optional(),
    invoiceNumber: z.string().max(80).optional(),
    createdById: z.string().min(1).optional(),
    q: z.string().max(120).optional(),
    state: z.enum(['pending', 'approved', 'refused']).optional(),
    category: category.optional(),
    rubriqueId: z.string().min(1).optional(),
    from: z.string().optional(),
    to: z.string().optional(),
  });

  // Le récapitulatif accepte LES MÊMES filtres que la liste : le total affiché
  // doit porter sur les lignes affichées, sans quoi il annonce un montant que
  // personne ne peut retrouver en additionnant le tableau.
  fastify.get('/expenses/summary', canRead, async (r) =>
    expenseService.summary(scope(r), listQuery.parse(r.query)));
  fastify.get('/expenses', canRead, async (r) => ({
    expenses: await expenseService.list(scope(r), listQuery.parse(r.query)),
  }));
  fastify.get('/expenses/:id', canRead, async (r) => ({
    expense: await expenseService.getById(scope(r), r.params.id),
  }));
  fastify.post('/expenses', canWrite, async (r, reply) =>
    reply.code(201).send({ expense: await expenseService.create(scope(r), expenseBody.parse(r.body), { userId: r.user?.sub, userLabel: r.userLabel }) }));
  fastify.put('/expenses/:id', canWrite, async (r) => ({
    expense: await expenseService.update(scope(r), r.params.id, expenseBody.partial().parse(r.body)),
  }));
  fastify.delete('/expenses/:id', canWrite, async (r, reply) => {
    await expenseService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });

  // ---- Demandes de dépense --------------------------------------------------
  //
  // PROPOSER et AUTORISER sont deux droits distincts, et ils l'étaient déjà :
  //   finance:write     comptable, assistant financier, resp. financier
  //   finance:validate  direction, resp. financier
  // Le comptable propose, la direction autorise. Aucun droit inventé.

  const canDecide = { preHandler: [fastify.authenticate, fastify.authorize('finance:validate')] };

  /** Proposer une dépense — elle naît « en attente ». */
  fastify.post('/expense-requests', canWrite, async (r, reply) =>
    reply.code(201).send({
      expense: await expenseService.request(
        scope(r), expenseBody.parse(r.body), { userId: r.user?.sub, userLabel: r.userLabel }
      ),
    }));

  /** Trancher : autoriser ou refuser, avec motif obligatoire au refus. */
  fastify.put('/expense-requests/:id/decision', canDecide, async (r) => ({
    expense: await expenseService.decide(
      scope(r), r.params.id,
      z.object({
        state: z.enum(['approved', 'refused']),
        note: z.string().max(500).optional().nullable(),
      }).parse(r.body),
      { userId: r.user?.sub, userLabel: r.userLabel }
    ),
  }));

  // ---- Pièces jointes d'une dépense ----------------------------------------

  fastify.get('/expenses/:id/documents', canRead, async (r) => ({
    documents: await expenseDocumentService.list(scope(r), r.params.id),
  }));

  /**
   * Déposer un justificatif. Multipart : le fichier sous « file », son libellé
   * sous « label » — ENVOYÉ AVANT LUI, car fastify-multipart consomme le flux
   * et un champ déclaré après le fichier n'est plus lisible.
   */
  fastify.post('/expenses/:id/documents', canWrite, async (r, reply) => {
    const part = await r.file();
    if (!part) throw new BadRequestError('Aucun fichier téléversé');
    const label = part.fields?.label?.value ?? part.fields?.label ?? '';
    const buffer = await part.toBuffer();
    const document = await expenseDocumentService.add(
      scope(r), r.params.id,
      { label, fileName: part.filename, contentType: part.mimetype, buffer },
      { userId: r.user?.sub, userLabel: r.userLabel }
    );
    return reply.code(201).send({ document });
  });

  fastify.delete('/expenses/:id/documents/:docId', canWrite, async (r, reply) => {
    await expenseDocumentService.remove(scope(r), r.params.id, r.params.docId);
    return reply.code(204).send();
  });
}
