import { userContext } from '@boti/core';
import {
  createBankAccountSchema,
  updateBankAccountSchema,
  listBankAccountQuery,
} from '../schemas/bank-account.schema.js';
import { bankAccountService } from '../services/bank-account.service.js';

/**
 * CRUD for Bank Accounts (Comptes bancaires) — group-level (managed in
 * Paramétrage). Linked to an établissement via schoolId. Reads are
 * membership-scoped; writes pick the école.
 */
export default async function bankAccountRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('bankAccount:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('bankAccount:write')] };

  fastify.get('/', canRead, async (request) => {
    const query = listBankAccountQuery.parse(request.query);
    return { bankAccounts: await bankAccountService.list(userContext(request), query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    bankAccount: await bankAccountService.getById(userContext(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const body = createBankAccountSchema.parse(request.body);
    const bankAccount = await bankAccountService.create(userContext(request), body);
    return reply.code(201).send({ bankAccount });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const body = updateBankAccountSchema.parse(request.body);
    return {
      bankAccount: await bankAccountService.update(userContext(request), request.params.id, body),
    };
  });

  fastify.delete('/:id', canWrite, async (request, reply) => {
    await bankAccountService.remove(userContext(request), request.params.id);
    return reply.code(204).send();
  });
}
