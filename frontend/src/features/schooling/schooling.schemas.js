import { z } from 'zod';

/** Validation schemas for the schooling entities (students, inscriptions). */

export const GENDERS = ['M', 'F'];

/**
 * L'état civil d'un élève tel que la scolarité doit le tenir.
 *
 * Les noms arabes et le sexe sont EXIGÉS ICI, à la saisie, et pas en base : les
 * élèves déjà enregistrés n'ont pas de nom arabe, et un dossier d'admission qui
 * devient élève à la signature n'en apporte pas toujours. Une contrainte posée
 * dans la table rejetterait ces enregistrements-là longtemps après coup, pour
 * une donnée que plus personne n'est en mesure de saisir à ce moment.
 */
export const studentSchema = z.object({
  firstName: z.string().min(1, 'Le prénom est requis'),
  lastName: z.string().min(1, 'Le nom est requis'),
  firstNameAr: z.string().min(1, 'Le prénom en arabe est requis'),
  lastNameAr: z.string().min(1, 'Le nom en arabe est requis'),
  dateOfBirth: z.string().min(1, 'La date de naissance est requise'),
  masarCode: z.string().optional(),
  previousSchool: z.string().optional(),
  note: z.string().optional(),
  gender: z.enum(GENDERS, { errorMap: () => ({ message: 'Le sexe est requis' }) }),
  parentId: z.string().optional(),
});
