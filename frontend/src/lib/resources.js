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
