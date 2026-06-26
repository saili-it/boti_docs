import bcrypt from 'bcryptjs';
import { config } from '../config/index.js';

/** Hash a plaintext password. */
export function hashPassword(plain) {
  return bcrypt.hash(plain, config.BCRYPT_ROUNDS);
}

/** Compare a plaintext password against a stored hash. */
export function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}
