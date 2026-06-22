import { api } from '@/lib/api';

export const authApi = {
  /** POST /auth/login -> { token, activeToken?, user, memberships } */
  login: (credentials) => api.post('/auth/login', credentials),

  /** POST /auth/select-school -> { token, membership } */
  selectSchool: (schoolId) => api.post('/auth/select-school', { schoolId }),

  /** GET /auth/me -> { user, memberships, activeSchoolId, role, permissions } */
  me: () => api.get('/auth/me'),
};
