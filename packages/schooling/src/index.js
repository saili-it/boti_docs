// Classes
export { default as classRoutes } from './routes/class.routes.js';
export { classService } from './services/class.service.js';
export {
  createClassSchema,
  updateClassSchema,
  listClassQuery,
} from './schemas/class.schema.js';

// Students (Élèves)
export { default as studentRoutes } from './routes/student.routes.js';
export { studentService } from './services/student.service.js';
export {
  createStudentSchema,
  updateStudentSchema,
  listStudentQuery,
} from './schemas/student.schema.js';

// Guardians (Tuteurs — up to 2 per student, père/mère/tuteur + principal)
export { default as guardianRoutes } from './routes/guardian.routes.js';
export { guardianService } from './services/guardian.service.js';
export {
  createGuardianSchema,
  updateGuardianSchema,
  guardianCandidateQuery,
  GUARDIAN_RELATIONSHIP,
  GUARDIAN_RELATIONSHIPS,
} from './schemas/guardian.schema.js';

// Enrollments (Inscriptions — niveau level, affectation separate)
export { default as enrollmentRoutes } from './routes/enrollment.routes.js';
export { enrollmentService } from './services/enrollment.service.js';
export {
  createEnrollmentSchema,
  updateEnrollmentSchema,
  affectEnrollmentSchema,
  listEnrollmentQuery,
} from './schemas/enrollment.schema.js';

// Class generation (bulk affectation)
export { default as generationRoutes } from './routes/generation.routes.js';
export { generationService } from './services/generation.service.js';
export { previewGenerationSchema, generateClassesSchema } from './schemas/generation.schema.js';

// Inscriptions (admissions for new students; validation gate)
export { default as inscriptionRoutes } from './routes/inscription.routes.js';
export { inscriptionService } from './services/inscription.service.js';
export {
  createInscriptionSchema,
  updateInscriptionSchema,
  listInscriptionQuery,
  setAdmissionSchema,
  directionDecisionSchema,
  ADMISSION_RESULT,
  DIRECTION_DECISION,
} from './schemas/inscription.schema.js';

// Préinscriptions (optional front door)
export { default as preinscriptionRoutes } from './routes/preinscription.routes.js';
export { preinscriptionService } from './services/preinscription.service.js';
export {
  createPreinscriptionSchema,
  updatePreinscriptionSchema,
  acceptPreinscriptionSchema,
  listPreinscriptionQuery,
  scheduleFollowupSchema,
  recontactFollowupSchema,
  lostFollowupSchema,
  PREINSCRIPTION_STATUS,
} from './schemas/preinscription.schema.js';

// Prospects (leads / parents captured at step 1 of an inscription)
export { default as prospectRoutes } from './routes/prospect.routes.js';
export { prospectService } from './services/prospect.service.js';
export {
  createProspectSchema,
  updateProspectSchema,
  listProspectQuery,
  PROSPECT_SOURCE,
  PROSPECT_SOURCES,
} from './schemas/prospect.schema.js';

// Admission tests — quiz templates per niveau + public tokenised test-taking.
export { default as testTemplateRoutes } from './routes/test-template.routes.js';
export { testTemplateService } from './services/test-template.service.js';
export {
  createTestTemplateSchema,
  updateTestTemplateSchema,
  listTestTemplateQuery,
} from './schemas/test-template.schema.js';
export { default as publicTestRoutes } from './routes/public-test.routes.js';
export { testAttemptService } from './services/test-attempt.service.js';

// Réinscriptions (re-enroll existing students into another année)
export { default as reinscriptionRoutes } from './routes/reinscription.routes.js';
export { reinscriptionService } from './services/reinscription.service.js';
export { cohortQuery, createReinscriptionsSchema } from './schemas/reinscription.schema.js';

// Signature — terminal step of the inscription workflow (Reçu + création de
// l'élève). The facture/payments CRUD lives in @boti/finance.
export { default as signingRoutes } from './routes/signing.routes.js';
export { signingService } from './services/signing.service.js';

// Inscription documents (uploaded pièces in MinIO) + file serving / photo upload.
export { default as documentRoutes } from './routes/document.routes.js';
export { documentService } from './services/document.service.js';
export { default as fileRoutes } from './routes/file.routes.js';

// Gestion de fin d'année — decision board (passe/redouble/départ).
export { default as endOfYearRoutes } from './routes/end-of-year.routes.js';
export { endOfYearService } from './services/end-of-year.service.js';

// Dashboard — aggregated overview (counts, gender, revenue, recent).
export { default as dashboardRoutes } from './routes/dashboard.routes.js';
export { dashboardService } from './services/dashboard.service.js';

// Référentiel pédagogique — matières et service des enseignants. C'est aussi la
// source d'autorisation de la saisie d'absences : `assignedClassIds` en dérive
// les classes qu'un enseignant a le droit d'ouvrir.
export { default as teachingRoutes } from './routes/teaching.routes.js';
export { default as programmationRoutes } from './routes/programmation.routes.js';
export { default as maquetteRoutes } from './routes/maquette.routes.js';
export { default as affectationProfRoutes } from './routes/affectation-prof.routes.js';
export { default as edtRoutes } from './routes/edt.routes.js';
export { default as appelRoutes } from './routes/appel.routes.js';
export { default as evaluationRoutes } from './routes/evaluation.routes.js';
export { edtService } from './services/edt.service.js';
export { appelService } from './services/appel.service.js';
export { evaluationService } from './services/evaluation.service.js';
export { affectationProfService } from './services/affectation-prof.service.js';
export { maquetteService } from './services/maquette.service.js';
export { programmationService } from './services/programmation.service.js';
export { teachingService } from './services/teaching.service.js';

// Calendrier scolaire — fermetures, rythme hebdomadaire, séances. La RÈGLE, elle,
// vit dans @boti/core/seances et est lue par le serveur comme par l'écran.
export { default as calendrierRoutes } from './routes/calendrier.routes.js';
export { calendrierService } from './services/calendrier.service.js';
