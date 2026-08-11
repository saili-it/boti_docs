import { activeSchoolId } from '@boti/core';
import { dashboardService } from '../services/dashboard.service.js';
import { perimetreDeLaRequete } from '../services/perimetre.service.js';

/**
 * Le tableau de bord de l'établissement actif.
 *
 * Gardé par `student:read` — c'est la page d'accueil de tout rôle du personnel
 * (direction, enseignant, encadrant, comptable), mais pas quelque chose que
 * n'importe quel compte authentifié devrait atteindre : elle n'exigeait
 * autrefois qu'un jeton valide, et une session parent y lisait les effectifs de
 * l'école et sa courbe de recettes.
 *
 * LE CONTENU, LUI, DÉPEND DES DROITS ET DU PÉRIMÈTRE. Le service reçoit les
 * deux et n'assemble que ce qui est permis : l'argent pour qui lit la finance,
 * les employés pour qui lit les RH, les inscriptions pour qui les gère, et les
 * effectifs des seules classes qu'on a le droit de voir.
 *
 * On passe les permissions plutôt que d'ajouter des gardes : un tableau de bord
 * qui répond 403 sur sa moitié serait inutilisable, et refuser la page entière
 * à un enseignant parce qu'il ne lit pas la finance le priverait de son propre
 * écran d'accueil.
 */
export default async function dashboardRoutes(fastify) {
  const canRead = {
    preHandler: [fastify.authenticate, fastify.authorize('student:read')],
  };

  fastify.get('/', canRead, async (request) => {
    const scope = activeSchoolId(request);
    return dashboardService.overview(scope, {
      permissions: request.permissions || [],
      perimetre: await perimetreDeLaRequete(request, scope),
    });
  });
}
