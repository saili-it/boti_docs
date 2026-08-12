import { activeSchoolId } from '@boti/core';
import {
  feuilleQuery, enregistrerSchema, seancesQuery, manquantesQuery,
  lignesQuery, suiviEleveQuery, justifierSchema, demandeSchema,
  decisionSchema, demandesQuery,
} from '../schemas/appel.schema.js';
import { appelService } from '../services/appel.service.js';
import { perimetreDeLaRequete } from '../services/perimetre.service.js';

/**
 * L'appel, séance par séance.
 *
 * CHAQUE route calcule le périmètre. `attendance:write` est détenu par HUIT
 * rôles ; sans lui, chacun saisirait l'appel de n'importe quelle classe, et un
 * professeur pourrait corriger les absences relevées par un collègue.
 *
 * `justify` est un droit à part de `write` : celui qui fait l'appel n'est pas
 * celui qui décide si l'absence est excusée.
 */
export default async function appelRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('attendance:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('attendance:write')] };
  const canJustify = { preHandler: [fastify.authenticate, fastify.authorize('attendance:justify')] };

  const scope = (r) => activeSchoolId(r);
  const perim = (r) => perimetreDeLaRequete(r, activeSchoolId(r));
  // Qui agit — recopié dans la feuille, parce que le compte peut disparaître
  // et que la responsabilité, elle, reste.
  const auteur = (r) => ({
    id: r.user?.sub ?? null,
    // Le nom vient de l'ÉTAT vérifié, pas du jeton : celui-ci ne porte que
    // `sub`, `schoolId` et `role`, et le lire y donnait « Inconnu ».
    label: r.userLabel ?? null,
  });

  /* ----------------------------------------------------- ce qu'il y a à faire */

  /** Les séances d'un jour, avec l'état de leur appel. L'accueil du professeur. */
  fastify.get('/seances', canRead, async (r) =>
    appelService.seancesDuJour(scope(r), seancesQuery.parse(r.query), await perim(r)));

  /** Ce qui manque — le tableau qui installe l'habitude. */
  fastify.get('/manquantes', canRead, async (r) =>
    appelService.manquantes(scope(r), manquantesQuery.parse(r.query), await perim(r)));

  /* ------------------------------------------------------------- la feuille */

  fastify.get('/feuille', canRead, async (r) =>
    appelService.getFeuille(scope(r), feuilleQuery.parse(r.query), await perim(r)));

  /** Rejouer le même appel MET À JOUR — il ne crée pas une seconde feuille. */
  fastify.put('/feuille', canWrite, async (r) =>
    appelService.enregistrer(scope(r), enregistrerSchema.parse(r.body), await perim(r), auteur(r)));

  /** Le seul moyen de corriger une feuille mal datée : sa date est immuable. */
  fastify.delete('/feuille/:id', canWrite, async (r, reply) => {
    await appelService.supprimerFeuille(scope(r), r.params.id, await perim(r));
    return reply.code(204).send();
  });

  /* ---------------------------------------------------------------- le suivi */

  fastify.get('/lignes', canRead, async (r) =>
    appelService.lignes(scope(r), lignesQuery.parse(r.query), await perim(r)));

  fastify.get('/eleve', canRead, async (r) =>
    appelService.suiviEleve(scope(r), suiviEleveQuery.parse(r.query), await perim(r)));

  /* -------------------------------------------------------- les justificatifs */

  /** Le mot papier apporté au bureau : la vie scolaire justifie directement. */
  fastify.put('/lignes/:id/justifier', canJustify, async (r) => ({
    ligne: await appelService.justifier(
      scope(r), r.params.id, justifierSchema.parse(r.body), await perim(r), auteur(r)
    ),
  }));

  /** Déposer une demande. Par la vie scolaire aujourd'hui, par le parent demain. */
  fastify.post('/lignes/:id/demande', canWrite, async (r, reply) => {
    const demande = await appelService.demander(
      scope(r), r.params.id, demandeSchema.parse(r.body), await perim(r), auteur(r)
    );
    return reply.code(201).send({ demande });
  });

  fastify.get('/demandes', canJustify, async (r) =>
    appelService.demandes(scope(r), demandesQuery.parse(r.query)));

  /** Trancher. Accepter bascule l'absence ; refuser garde la trace du refus. */
  fastify.put('/demandes/:id', canJustify, async (r) => ({
    demande: await appelService.decider(
      scope(r), r.params.id, decisionSchema.parse(r.body), auteur(r)
    ),
  }));
}
