import {
  prisma,
  hashPassword,
  verifyPassword,
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ROLES,
} from '@boti/core';

/** Fields safe to return to clients (never expose the password hash). */
const PUBLIC_USER_SELECT = {
  id: true,
  schoolId: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  employee: { select: { id: true, firstName: true, lastName: true } },
};

/**
 * A User has no name of its own — derive a display name from its linked employee,
 * falling back to the email's local part. Adds `name` to a public user object.
 */
function withDisplayName(user) {
  if (!user) return user;
  const emp = user.employee;
  const name = emp ? `${emp.firstName} ${emp.lastName}`.trim() : user.email?.split('@')[0];
  return { ...user, name };
}

/** Shape a membership (with its school) for the école switcher. */
function toMembership(m) {
  return {
    schoolId: m.schoolId,
    role: m.role,
    school: m.school
      ? { id: m.school.id, name: m.school.name, groupId: m.school.groupId }
      : undefined,
  };
}

export const authService = {
  /** Create a new user with a hashed password (+ a home-école membership). */
  async register(input) {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      throw new ConflictError('Un utilisateur avec cet email existe déjà');
    }

    const password = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        ...input,
        password,
        // Mirror the home école/role as the user's first membership. An admin
        // is école-independent and may have no membership at all.
        ...(input.schoolId
          ? {
              memberships: {
                create: { schoolId: input.schoolId, role: input.role ?? ROLES.PARENT },
              },
            }
          : {}),
      },
      select: PUBLIC_USER_SELECT,
    });
    return withDisplayName(user);
  },

  /** Validate credentials; returns the public user (no école selected yet). */
  async validateCredentials(email, plainPassword) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Email ou mot de passe invalide');
    }
    const ok = await verifyPassword(plainPassword, user.password);
    if (!ok) {
      throw new UnauthorizedError('Email ou mot de passe invalide');
    }
    // La connexion est datée ICI, après vérification du mot de passe : la
    // dater avant ferait passer une tentative ratée pour une connexion.
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    // Re-fetch the public shape (with employee) so the display name resolves.
    const safe = await prisma.user.findUnique({ where: { id: user.id }, select: PUBLIC_USER_SELECT });
    return withDisplayName(safe);
  },

  /** Self-service password change — the user must prove the current one. */
  async changePassword(userId, currentPassword, newPassword) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Compte introuvable ou désactivé');
    }
    const ok = await verifyPassword(currentPassword, user.password);
    if (!ok) {
      throw new UnauthorizedError('Mot de passe actuel incorrect');
    }
    await prisma.user.update({
      where: { id: userId },
      data: { password: await hashPassword(newPassword) },
    });
  },

  /** The écoles this user may enter (the switcher's options). */
  async listMemberships(userId) {
    const rows = await prisma.userSchool.findMany({
      where: { userId },
      include: { school: { select: { id: true, name: true, groupId: true } } },
      orderBy: { school: { name: 'asc' } },
    });
    // Le LIBELLÉ du rôle, pris à la table : « teacher » ne s'affiche pas, et
    // « Teacher » encore moins. Une carte figée côté écran ignorerait tout rôle
    // créé ou renommé depuis l'écran des rôles — ce qui arrive.
    const labels = await roleLabels(rows.map((r) => r.role));
    return rows.map((r) => ({ ...toMembership(r), roleLabel: labels[r.role] ?? r.role }));
  },

  /** Le libellé d'un rôle, tel que l'établissement l'a nommé. */
  async roleLabel(name) {
    if (!name) return null;
    return (await roleLabels([name]))[name] ?? name;
  },

  /**
   * Resolve the user's role in a given école. Throws if they have no
   * membership there (i.e. not allowed to enter it).
   */
  async resolveMembership(userId, schoolId) {
    const m = await prisma.userSchool.findUnique({
      where: { userId_schoolId: { userId, schoolId } },
      include: { school: { select: { id: true, name: true, groupId: true } } },
    });
    if (!m) {
      throw new ForbiddenError("Vous n'avez pas accès à cet établissement");
    }
    return toMembership(m);
  },

  /** Load the current user's public profile by id. */
  async getById(id) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) throw new NotFoundError('Utilisateur introuvable');
    return withDisplayName(user);
  },
};

/**
 * Les libellés d'un lot de rôles, en UNE requête.
 *
 * Un par un, la fiche d'un utilisateur membre de six écoles ferait six allers-
 * retours pour afficher six mots.
 */
async function roleLabels(names) {
  const uniques = [...new Set((names ?? []).filter(Boolean))];
  if (!uniques.length) return {};
  const rows = await prisma.role.findMany({
    where: { name: { in: uniques } },
    select: { name: true, label: true },
  });
  return Object.fromEntries(rows.map((r) => [r.name, r.label]));
}
