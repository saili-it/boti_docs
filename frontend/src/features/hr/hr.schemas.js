import { z } from 'zod';

/**
 * Employee types (shared by the schema and the form's type select).
 * Keep in sync with the backend source of truth: packages/hr/src/schemas/employee.schema.js.
 */
export const EMPLOYEE_TYPES = ['teacher', 'admin', 'support', 'staff'];

/**
 * `type` n'est plus saisi : il se déduit de la famille du poste choisi, côté
 * serveur. Faire choisir les deux, c'était demander deux fois la même chose et
 * accepter qu'elles se contredisent — un « Professeur de SVT » enregistré en
 * administratif n'aurait jamais reçu de classe, et personne n'aurait su
 * pourquoi.
 */
export const employeeSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  posteId: z.string().optional(),
  hireDate: z.string().optional(),
  isActive: z.boolean().optional(),
});
