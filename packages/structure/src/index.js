export { default as groupRoutes } from './routes/group.routes.js';
export { groupService } from './services/group.service.js';
export { createGroupSchema, updateGroupSchema } from './schemas/group.schema.js';

export { default as documentTypeRoutes } from './routes/document-type.routes.js';
export { documentTypeService } from './services/document-type.service.js';

export { default as roomRoutes } from './routes/room.routes.js';
export { roomService } from './services/room.service.js';

export { default as schoolRoutes } from './routes/school.routes.js';
export { schoolService } from './services/school.service.js';
export { createSchoolSchema, updateSchoolSchema } from './schemas/school.schema.js';

export { default as siteRoutes } from './routes/site.routes.js';
export { siteService } from './services/site.service.js';
export { createSiteSchema, updateSiteSchema } from './schemas/site.schema.js';

export { default as bankAccountRoutes } from './routes/bank-account.routes.js';
export { bankAccountService } from './services/bank-account.service.js';
export {
  createBankAccountSchema,
  updateBankAccountSchema,
} from './schemas/bank-account.schema.js';

export { default as levelRoutes } from './routes/level.routes.js';
export { levelService } from './services/level.service.js';
export { createLevelSchema, updateLevelSchema } from './schemas/level.schema.js';

export { default as academicYearRoutes } from './routes/academic-year.routes.js';
export {
  academicYearService,
  computeYear,
  ACADEMIC_YEAR_CONFIG,
} from './services/academic-year.service.js';
export {
  createAcademicYearSchema,
  updateAcademicYearSchema,
} from './schemas/academic-year.schema.js';

export { default as planificationRoutes } from './routes/planification.routes.js';
export { planificationService } from './services/planification.service.js';

export { default as periodRoutes } from './routes/period.routes.js';
export { semesterTemplateService } from './services/period.service.js';

export { default as financeRoutes } from './routes/finance.routes.js';
export {
  serviceService,
  discountReasonService,
  discountService,
  grilleTarifService,
  tuitionService,
} from './services/finance.service.js';

export { default as expenseRoutes } from './routes/expense.routes.js';
export { expenseService, expenseRubriqueService } from './services/expense.service.js';
