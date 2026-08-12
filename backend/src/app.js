import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import { ZodError } from 'zod';
import { config, authPlugin, AppError } from '@boti/core';
import { authRoutes, roleRoutes, userRoutes } from '@boti/auth';
import {
  groupRoutes,
  schoolRoutes,
  siteRoutes,
  levelRoutes,
  academicYearRoutes,
  planificationRoutes,
  periodRoutes,
  documentTypeRoutes,
  roomRoutes,
} from '@boti/structure';
import {
  tarificationRoutes,
  expenseRoutes,
  bankAccountRoutes,
  billingRoutes,
  reglementRoutes,
  receiptRoutes,
  recouvrementRoutes,
  reportRoutes,
  avoirRoutes,
} from '@boti/finance';
import {
  classRoutes,
  studentRoutes,
  guardianRoutes,
  enrollmentRoutes,
  generationRoutes,
  inscriptionRoutes,
  preinscriptionRoutes,
  prospectRoutes,
  testTemplateRoutes,
  publicTestRoutes,
  reinscriptionRoutes,
  signingRoutes,
  documentRoutes,
  fileRoutes,
  endOfYearRoutes,
  dashboardRoutes,
  teachingRoutes,
  calendrierRoutes,
  programmationRoutes,
  maquetteRoutes,
  affectationProfRoutes,
  edtRoutes,
  appelRoutes,
  evaluationRoutes,
} from '@boti/schooling';
import { employeeRoutes, posteRoutes } from '@boti/hr';

/**
 * Build and wire the Fastify app WITHOUT starting it.
 * Kept separate from index.js so it can be imported in tests (app.inject).
 */
export async function buildApp(opts = {}) {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
    ...opts,
  });

  // Security & infra plugins
  await app.register(helmet);
  await app.register(cors, {
    origin: config.CORS_ORIGIN,
    credentials: true,
  });
  await app.register(rateLimit, {
    max: config.RATE_LIMIT_MAX,
    timeWindow: config.RATE_LIMIT_WINDOW,
  });
  // File uploads (student photos, inscription documents). 10 MB cap.
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } });

  // Core auth (JWT + authenticate/authorize decorators), available app-wide
  await app.register(authPlugin);

  // Centralised error handling: turn typed/validation errors into clean JSON
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: 'BAD_REQUEST',
        message: 'Échec de la validation',
        details: error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      });
    }
    // Fastify's own validation / rate-limit errors carry a statusCode
    if (error.statusCode && error.statusCode < 500) {
      return reply.code(error.statusCode).send({
        error: error.code ?? 'ERROR',
        message: error.message,
      });
    }
    request.log.error(error);
    return reply.code(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Une erreur inattendue est survenue',
    });
  });

  // Health & version
  app.get('/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
  }));
  app.get('/api/v1', async () => ({
    version: '1.0.0',
    name: 'School Management API',
  }));

  // Metier modules
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(roleRoutes, { prefix: '/api/admin' });
  await app.register(userRoutes, { prefix: '/api/users' });

  // Structure: groups -> schools -> sites -> levels -> academic years
  await app.register(groupRoutes, { prefix: '/api/groups' });
  await app.register(schoolRoutes, { prefix: '/api/schools' });
  await app.register(siteRoutes, { prefix: '/api/sites' });
  await app.register(levelRoutes, { prefix: '/api/levels' });
  await app.register(academicYearRoutes, { prefix: '/api/academic-years' });
  await app.register(planificationRoutes, { prefix: '/api/planification' });
  await app.register(periodRoutes, { prefix: '/api/periods' });
  await app.register(documentTypeRoutes, { prefix: '/api/document-types' });
  await app.register(roomRoutes, { prefix: '/api/rooms' });

  // Finance: tarification, dépenses, comptes bancaires, facturation & paiements
  await app.register(tarificationRoutes, { prefix: '/api/finance' });
  await app.register(expenseRoutes, { prefix: '/api/finance' });
  await app.register(bankAccountRoutes, { prefix: '/api/bank-accounts' });
  await app.register(billingRoutes, { prefix: '/api/billing' });
  await app.register(receiptRoutes, { prefix: '/api/billing' });
  await app.register(recouvrementRoutes, { prefix: '/api/finance' });
  await app.register(reportRoutes, { prefix: '/api/finance' });
  await app.register(avoirRoutes, { prefix: '/api/finance' });
  await app.register(reglementRoutes, { prefix: '/api/finance' });

  // Schooling: admissions (préinscription -> inscription -> validation), then
  // students, enrollments, classes, class generation.
  await app.register(prospectRoutes, { prefix: '/api/prospects' });
  await app.register(testTemplateRoutes, { prefix: '/api/test-templates' });
  await app.register(publicTestRoutes, { prefix: '/api/public' });
  await app.register(preinscriptionRoutes, { prefix: '/api/preinscriptions' });
  await app.register(inscriptionRoutes, { prefix: '/api/inscriptions' });
  await app.register(reinscriptionRoutes, { prefix: '/api/reinscriptions' });
  await app.register(endOfYearRoutes, { prefix: '/api/end-of-year' });
  await app.register(dashboardRoutes, { prefix: '/api/dashboard' });
  await app.register(teachingRoutes, { prefix: '/api/teaching' });
  await app.register(programmationRoutes, { prefix: '/api/programmation' });
  await app.register(maquetteRoutes, { prefix: '/api/maquette' });
  await app.register(affectationProfRoutes, { prefix: '/api/affectation-prof' });
  await app.register(edtRoutes, { prefix: '/api/edt' });
  await app.register(appelRoutes, { prefix: '/api/appel' });
  await app.register(evaluationRoutes, { prefix: '/api/evaluations' });
  await app.register(calendrierRoutes, { prefix: '/api/calendrier' });
  // Signature de la facture (Reçu + création de l'élève) — même préfixe que
  // billing pour garder l'API inchangée.
  await app.register(signingRoutes, { prefix: '/api/billing' });
  await app.register(documentRoutes, { prefix: '/api/inscription-documents' });
  await app.register(fileRoutes, { prefix: '/api/files' });
  await app.register(studentRoutes, { prefix: '/api/students' });
  await app.register(guardianRoutes, { prefix: '/api/students' });
  await app.register(enrollmentRoutes, { prefix: '/api/enrollments' });
  await app.register(classRoutes, { prefix: '/api/classes' });
  await app.register(generationRoutes, { prefix: '/api/class-generation' });

  // HR: staff records
  await app.register(employeeRoutes, { prefix: '/api/employees' });
  await app.register(posteRoutes, { prefix: '/api/postes' });

  return app;
}
