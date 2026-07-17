import { z } from 'zod';
import { activeSchoolId } from '@boti/core';
import { EXPENSE_CATEGORY_CODES } from '../constants/expense-categories.js';
import { expenseService, expenseRubriqueService } from '../services/expense.service.js';

const category = z.enum(EXPENSE_CATEGORY_CODES);

const rubriqueBody = z.object({
  category,
  name: z.string().min(1).max(120),
  isActive: z.boolean().optional(),
});

const expenseBody = z.object({
  category,
  rubriqueId: z.string().min(1).optional().nullable(),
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
  fastify.delete('/expense-rubriques/:id', canWrite, async (r, reply) => {
    await expenseRubriqueService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });

  // ---- Expenses (transactions) ---------------------------------------------
  const listQuery = z.object({
    category: category.optional(),
    rubriqueId: z.string().min(1).optional(),
    from: z.string().optional(),
    to: z.string().optional(),
  });

  fastify.get('/expenses/summary', canRead, async (r) => {
    const q = z
      .object({ category: category.optional(), from: z.string().optional(), to: z.string().optional() })
      .parse(r.query);
    return expenseService.summary(scope(r), q);
  });
  fastify.get('/expenses', canRead, async (r) => ({
    expenses: await expenseService.list(scope(r), listQuery.parse(r.query)),
  }));
  fastify.get('/expenses/:id', canRead, async (r) => ({
    expense: await expenseService.getById(scope(r), r.params.id),
  }));
  fastify.post('/expenses', canWrite, async (r, reply) =>
    reply.code(201).send({ expense: await expenseService.create(scope(r), expenseBody.parse(r.body)) }));
  fastify.put('/expenses/:id', canWrite, async (r) => ({
    expense: await expenseService.update(scope(r), r.params.id, expenseBody.partial().parse(r.body)),
  }));
  fastify.delete('/expenses/:id', canWrite, async (r, reply) => {
    await expenseService.remove(scope(r), r.params.id);
    return reply.code(204).send();
  });
}
