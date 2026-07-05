import { submitAttemptSchema } from '../schemas/test-attempt.schema.js';
import { testAttemptService } from '../services/test-attempt.service.js';

/**
 * PUBLIC admission-test routes — NO authentication. The applicant opens the test
 * via a secret token link, answers, and submits once. The correct answers are
 * never sent to the client, and the response after submit is a bare confirmation
 * (the score is staff-only). Mounted under /api/public.
 */
export default async function publicTestRoutes(fastify) {
  // Fetch the test to take (questions + options, no answer key).
  fastify.get('/test/:token', async (request) => ({
    test: await testAttemptService.getByToken(request.params.token),
  }));

  // Submit answers → auto-graded + locked. Returns only { ok: true }.
  fastify.post('/test/:token/submit', async (request, reply) => {
    const body = submitAttemptSchema.parse(request.body);
    const result = await testAttemptService.submit(request.params.token, body.answers);
    return reply.code(201).send(result);
  });
}
