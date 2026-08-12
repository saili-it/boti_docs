import { prisma } from '../db/index.js';

/**
 * Per-request user-state checks with a small TTL cache.
 *
 * JWTs are stateless: without this, a deactivated user (or a revoked
 * membership) keeps working until the token expires (days). Each request
 * re-validates the token's claims against the database — cached for a short
 * TTL so the cost is one query per user per minute, not per request.
 * Mutations that change access call invalidateUserState() to take effect
 * immediately.
 */
const TTL_MS = 60_000;
const cache = new Map(); // userId -> { state, expiresAt }

export async function getUserState(userId) {
  const hit = cache.get(userId);
  if (hit && hit.expiresAt > Date.now()) return hit.state;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      isActive: true,
      role: true,
      email: true,
      employeeId: true,
      employee: { select: { firstName: true, lastName: true } },
      memberships: { select: { schoolId: true, role: true } },
    },
  });
  const state = user
    ? {
        isActive: user.isActive,
        isAdmin: user.role === 'admin',
        // QUI est cette personne dans l'établissement. Sans ce lien, aucun
        // service ne peut répondre « quelles classes sont les siennes » — la
        // question ne se pose même pas, faute de sujet. Il vit ici plutôt que
        // dans le jeton parce qu'un rattachement change sans reconnexion, et
        // qu'un jeton périmé donnerait alors le périmètre de quelqu'un d'autre.
        employeeId: user.employeeId ?? null,
        // LE NOM QUI SIGNE LES TRACES — feuilles d'appel, décisions,
        // justificatifs. Le jeton ne porte que `sub`, `schoolId` et `role` :
        // chaque service qui voulait écrire « saisi par … » retombait donc sur
        // « Inconnu », et quinze feuilles d'appel portaient ce mot à la place
        // d'un nom. Calculé ici, il coûte zéro requête de plus — l'état est
        // déjà lu et mis en cache une fois par minute.
        label: nomAffiche(user),
        memberships: user.memberships,
      }
    : null; // deleted user
  cache.set(userId, { state, expiresAt: Date.now() + TTL_MS });
  return state;
}

/** Drop the cached state so an access change applies on the next request. */
export function invalidateUserState(userId) {
  if (userId) cache.delete(userId);
  else cache.clear();
}

/**
 * Le nom sous lequel une personne signe ce qu'elle fait.
 *
 * L'employé s'il existe — c'est ainsi que l'école connaît ses gens —, sinon la
 * partie gauche de l'adresse. Jamais l'adresse entière : « saisi par
 * admin@boti.test » dans une feuille d'appel imprimée est illisible.
 */
function nomAffiche(user) {
  const emp = user?.employee;
  const nom = emp ? `${emp.lastName ?? ''} ${emp.firstName ?? ''}`.trim() : '';
  return nom || user?.email?.split('@')[0] || 'Inconnu';
}
