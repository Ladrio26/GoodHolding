/**
 * Protection CSRF - token en session/mémoire, vérification sur POST
 */
import crypto from 'crypto';

const tokens = new Map(); // token -> { createdAt }

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function createToken() {
  const token = generateToken();
  tokens.set(token, { createdAt: Date.now() });
  return token;
}

export function validateToken(token, consume = false) {
  if (!token || typeof token !== 'string') return false;
  const t = token.trim();
  if (!tokens.has(t)) return false;
  if (consume) tokens.delete(t);
  return true;
}
