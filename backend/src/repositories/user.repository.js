import { getDb } from '../lib/getDb.js';

export async function createUser(ctx, email, passwordHash, pseudo = null, serverId = null) {
  const db = getDb(ctx);
  const [result] = await db.query(
    'INSERT INTO users (email, password_hash, pseudo, server_id) VALUES (?, ?, ?, ?)',
    [email, passwordHash, pseudo || null, serverId || null]
  );
  return result.insertId;
}

export async function findUserByEmail(ctx, email) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    'SELECT id, email, password_hash, pseudo, created_at, is_admin FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] ?? null;
}

export async function findUserByPseudo(ctx, pseudo) {
  if (!pseudo || !String(pseudo).trim()) return null;
  const db = getDb(ctx);
  const [rows] = await db.query(
    'SELECT id, email, password_hash, pseudo, created_at, is_admin FROM users WHERE pseudo = ? LIMIT 1',
    [String(pseudo).trim()]
  );
  return rows[0] ?? null;
}

/** Recherche de joueurs par pseudo (LIKE), avec company. Limité à limit résultats. */
export async function searchUsersByPseudo(ctx, query, limit = 20) {
  if (!query || String(query).trim().length < 2) return [];
  const db = getDb(ctx);
  const safe = String(query).trim().replace(/[%_\\]/g, '\\$&');
  const pattern = '%' + safe + '%';
  const [rows] = await db.query(
    `SELECT u.id, u.pseudo, u.email
     FROM users u
     JOIN companies c ON c.user_id = u.id
     WHERE u.pseudo LIKE ? ESCAPE '\\\\'
     ORDER BY u.pseudo ASC
     LIMIT ?`,
    [pattern, Math.min(limit, 50)]
  );
  return rows ?? [];
}

export async function createCompanyForUser(ctx, userId) {
  const db = getDb(ctx);
  const nowMs = Date.now();
  await db.query(
    'INSERT INTO companies (user_id, euros_cents, skill_points, tickets, last_ticket_at_ms, last_daily_reward_ms) VALUES (?, 500000, 5000, 3, ?, ?)',
    [userId, nowMs, nowMs]
  );
  await db.query(
    "INSERT INTO companies_owned (user_id, name, profitability_multiplier) VALUES (?, 'Entreprise principale', 1.0)",
    [userId]
  );
}

export async function updateUserPseudo(ctx, userId, pseudo) {
  const db = getDb(ctx);
  await db.query(
    'UPDATE users SET pseudo = ? WHERE id = ?',
    [pseudo || null, userId]
  );
}
