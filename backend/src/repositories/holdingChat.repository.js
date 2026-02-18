import { getDb } from '../lib/getDb.js';
const MAX_MESSAGE_LENGTH = 500;
const DEFAULT_LIMIT = 100;

export async function insertMessage(fastify, holdingId, userId, message) {
  const text = String(message ?? '').trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!text) return null;
  const [result] = await getDb(fastify).query(
    'INSERT INTO holding_chat_messages (holding_id, user_id, message) VALUES (?, ?, ?)',
    [holdingId, userId, text]
  );
  return result.insertId;
}

/** Nombre de messages envoyés par l'utilisateur dans le chat de sa holding. */
export async function getMessageCountByUserInHolding(fastify, userId, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT COUNT(*) AS c FROM holding_chat_messages WHERE user_id = ? AND holding_id = ?',
    [userId, holdingId]
  );
  return Number(rows?.[0]?.c ?? 0);
}

export async function getRecentMessages(fastify, holdingId, limit = DEFAULT_LIMIT, beforeId = null) {
  let sql = `
    SELECT hcm.id, hcm.user_id, hcm.message, hcm.created_at, u.pseudo
    FROM holding_chat_messages hcm
    JOIN users u ON u.id = hcm.user_id
    WHERE hcm.holding_id = ?
  `;
  const params = [holdingId];
  if (beforeId != null) {
    sql += ' AND hcm.id < ?';
    params.push(beforeId);
  }
  sql += ' ORDER BY hcm.id DESC LIMIT ?';
  params.push(Math.min(Number(limit) || DEFAULT_LIMIT, 200));
  const [rows] = await getDb(fastify).query(sql, params);
  return rows.reverse();
}
