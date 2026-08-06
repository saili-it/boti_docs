import { activeSchoolId } from '@boti/core';
import { receiptsQuery } from '../schemas/billing.schema.js';
import { receiptService } from '../services/receipt.service.js';

/**
 * Les reçus — retrieval and reprint.
 *
 * Read-only by construction: a reçu is produced by the collection that took the
 * money, never by looking at one. Mounted under /api/billing alongside the
 * documents it reads, so there is no new prefix to remember.
 *
 * Until now `Receipt` was reachable from nowhere — created at signature and
 * only ever returned nested inside a facture payload — so a parent who lost
 * their reçu could not be given another.
 */
export default async function receiptRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('finance:read')] };
  const scope = (r) => activeSchoolId(r);

  // Both streams merged, most recent first.
  fastify.get('/receipts', canRead, async (r) =>
    receiptService.list(scope(r), receiptsQuery.parse(r.query)));

  // Everything needed to print one. `kind` says which stream the id belongs to:
  // the two tables have their own id spaces.
  fastify.get('/receipts/:kind/:id', canRead, async (r) => ({
    receipt: await receiptService.getForPrint(scope(r), r.params.kind, r.params.id),
  }));
}
