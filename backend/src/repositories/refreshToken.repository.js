import crypto from 'crypto';
import { getDb } from '../lib/getDb.js';

const REFRESH_EXPIRES_DAYS = 7;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function getExpiresAt() {
  const d = new Date();
  d.setDate(d.getDate() + REFRESH_EXPIRES_DAYS);
  return d;
}

export async function create(db, userId, token, ip, userAgent) {
  const hash = hashToken(token);
  const expiresAt = getExpiresAt();
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?)`,
    [userId, hash, expiresAt, ip || null, userAgent ? String(userAgent).slice(0, 500) : null]
  );
}

export async function findAndRevoke(db, token) {
  const hash = hashToken(token);
  const [rows] = await db.query(
    'SELECT id, user_id FROM refresh_tokens WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > NOW() LIMIT 1',
    [hash]
  );
  const r = rows?.[0];
  if (!r) return null;
  await db.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [r.id]);
  return r.user_id;
}

export async function revokeByUserId(db, userId) {
  await db.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [userId]);
}
