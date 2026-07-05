import { createResource } from '@/lib/crud';

export const groupsResource = createResource({
  path: '/groups',
  listKey: 'groups',
  itemKey: 'group',
});

export const schoolsResource = createResource({
  path: '/schools',
  listKey: 'schools',
  itemKey: 'school',
});

export const sitesResource = createResource({
  path: '/sites',
  listKey: 'sites',
  itemKey: 'site',
});

export const bankAccountsResource = createResource({
  path: '/bank-accounts',
  listKey: 'bankAccounts',
  itemKey: 'bankAccount',
});

export const levelsResource = createResource({
  path: '/levels',
  listKey: 'levels',
  itemKey: 'level',
});

export const academicYearsResource = createResource({
  path: '/academic-years',
  listKey: 'academicYears',
  itemKey: 'academicYear',
});

export const classesResource = createResource({
  path: '/classes',
  listKey: 'classes',
  itemKey: 'class',
});

export const employeesResource = createResource({
  path: '/employees',
  listKey: 'employees',
  itemKey: 'employee',
});

export const usersResource = createResource({
  path: '/users',
  listKey: 'users',
  itemKey: 'user',
});

export const studentsResource = createResource({
  path: '/students',
  listKey: 'students',
  itemKey: 'student',
});

export const enrollmentsResource = createResource({
  path: '/enrollments',
  listKey: 'enrollments',
  itemKey: 'enrollment',
});

export const inscriptionsResource = createResource({
  path: '/inscriptions',
  listKey: 'inscriptions',
  itemKey: 'inscription',
});

export const preinscriptionsResource = createResource({
  path: '/preinscriptions',
  listKey: 'preinscriptions',
  itemKey: 'preinscription',
});

export const prospectsResource = createResource({
  path: '/prospects',
  listKey: 'prospects',
  itemKey: 'prospect',
});

export const testTemplatesResource = createResource({
  path: '/test-templates',
  listKey: 'testTemplates',
  itemKey: 'testTemplate',
});

export const documentTypesResource = createResource({
  path: '/document-types',
  listKey: 'documentTypes',
  itemKey: 'documentType',
});

export const roomsResource = createResource({
  path: '/rooms',
  listKey: 'rooms',
  itemKey: 'room',
});
