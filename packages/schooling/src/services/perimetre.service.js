import { prisma, roleHasPermission, ForbiddenError } from '@boti/core';
import {
  perimetreClasses, autoriseClasse, autoriseSeance, messagePerimetre,
} from '@boti/core/perimetre';

/**
 * Le périmètre d'une requête : quelles classes CET appel a le droit de voir.
 *
 * La DÉCISION est dans `@boti/core/perimetre`, module pur, testé, et importé
 * aussi par le navigateur. Ici on ne fait que rassembler ce dont elle a besoin :
 * la permission, l'employé derrière le compte, ses affectations.
 *
 * ------------------------------------------------------------------------
 * POURQUOI LE PÉRIMÈTRE IGNORE L'ANNÉE SCOLAIRE
 * ------------------------------------------------------------------------
 *
 * Une affectation est datée, pas le périmètre. Un enseignant qui a eu le CE1
 * RED l'an dernier garde le droit d'ouvrir ce qu'il y a fait — c'est son propre
 * travail, et le lui refermer au 1er septembre serait une perte, pas une
 * protection. Le filtrage par année reste fait par la requête elle-même, qui
 * porte déjà `academicYearId` là où l'écran le demande.
 *
 * Le raccourci inverse — restreindre le périmètre à l'année courante — a un
 * défaut discret : un appel SANS `academicYearId` ne rendrait alors plus rien,
 * et l'écran afficherait « aucune classe » à quelqu'un qui en a trois.
 */

/** Détient-elle la permission de tout voir ? */
function voitToutesLesClasses(request) {
  if (request.user?.isAdmin) return true;
  const { role, schoolId } = request.user ?? {};
  return Boolean(role && schoolId && roleHasPermission(schoolId, role, 'class:allClasses'));
}

/**
 * Le périmètre de la requête. UNE requête en base, et seulement pour qui n'a
 * pas la permission — c'est-à-dire aujourd'hui les seuls enseignants.
 */
export async function perimetreDeLaRequete(request, scope) {
  if (voitToutesLesClasses(request)) {
    return perimetreClasses({
      toutesLesClasses: true,
      // Même avec la permission de tout voir, on retient QUI agit : les vues
      // « mes séances » restent possibles sans cesser de voir le reste.
      employeeId: request.employeeId ?? null,
    });
  }

  const employeeId = request.employeeId ?? null;
  if (!employeeId) return perimetreClasses({});

  const rows = await prisma.teachingAssignment.findMany({
    where: { schoolId: scope, employeeId },
    select: { classId: true },
  });
  return perimetreClasses({ employeeId, classIdsAffectes: rows.map((r) => r.classId) });
}

/**
 * Le filtre à coller dans un `where` Prisma sur une CLASSE.
 *
 * `{}` quand tout est ouvert, `{ id: { in: [] } }` sinon — y compris pour une
 * liste vide, qui doit rendre zéro ligne et non toutes. C'est le point où le
 * défaut « échoue ouvert » se serait glissé : `...(ids.length ? {...} : {})`
 * paraît prudent et ouvre l'école.
 */
export function filtreClasse(perimetre) {
  return perimetre.toutes ? {} : { id: { in: perimetre.classIds } };
}

/** Le même filtre, quand la colonne s'appelle `classId` (inscriptions, cours…). */
export function filtreClassId(perimetre) {
  return perimetre.toutes ? {} : { classId: { in: perimetre.classIds } };
}

/**
 * Refuse l'accès à une classe hors périmètre.
 *
 * Un ForbiddenError et non un NotFoundError : à l'intérieur d'un même
 * établissement, l'existence d'une classe n'est pas un secret — mais son
 * contenu l'est. Et « introuvable » enverrait le responsable pédagogique
 * chercher une classe supprimée qui existe très bien.
 */
export function assertClasseDansPerimetre(perimetre, classId) {
  if (autoriseClasse(perimetre, classId)) return;
  const detail = messagePerimetre(perimetre);
  throw new ForbiddenError(
    `Cette classe ne fait pas partie de celles qui vous sont affectées.${detail ? ` ${detail}` : ''}`
  );
}

/**
 * Refuse une séance qui n'est pas la sienne.
 *
 * L'appel appartient au professeur DE CETTE HEURE, pas à tous ceux qui
 * enseignent à cette classe. Sans ce garde-fou, le professeur de français
 * pourrait rouvrir et réécrire l'appel d'arabe de la même journée.
 */
export function assertSeanceDansPerimetre(perimetre, cours) {
  if (autoriseSeance(perimetre, cours)) return;
  throw new ForbiddenError(
    "Cette séance n'est pas la vôtre : l'appel revient à l'enseignant qui l'assure."
  );
}
