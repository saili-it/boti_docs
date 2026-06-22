import bcrypt from 'bcryptjs';

const ROUNDS = 10;

/** Hash a plaintext password. */
export function hashPassword(plain) {
  return bcrypt.hash(plain, ROUNDS);
}

/** Compare a plaintext password against a stored hash. */
export function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}
