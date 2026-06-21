import {
  prisma,
  hashPassword,
  verifyPassword,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from '@boti/core';

/** Fields safe to return to clients (never expose the password hash). */
const PUBLIC_USER_SELECT = {
  id: true,
  schoolId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
};

export const authService = {
  /** Create a new user with a hashed password. */
  async register(input) {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      throw new ConflictError('A user with this email already exists');
    }

    const password = await hashPassword(input.password);
    return prisma.user.create({
      data: { ...input, password },
      select: PUBLIC_USER_SELECT,
    });
  },

  /** Validate credentials and return the public user record. */
  async validateCredentials(email, plainPassword) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }
    const ok = await verifyPassword(plainPassword, user.password);
    if (!ok) {
      throw new UnauthorizedError('Invalid email or password');
    }
    // Strip the hash before returning.
    const { password, ...safe } = user;
    return safe;
  },

  /** Load the current user's public profile by id. */
  async getById(id) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) throw new NotFoundError('User not found');
    return user;
  },
};
