import { getDb } from '../lib/getDb.js';
const MAX_MESSAGE_LENGTH = 500;
const DEFAULT_LIMIT = 100;

export async function insertMessage(fastify, userId, message) {
  const text = String(message ?? '').trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!text) return null;
  const [result] = await getDb(fastify).query(
    'INSERT INTO chat_messages (user_id, message) VALUES (?, ?)',
    [userId, text]
  );
  return result.insertId;
}

export async function getRecentMessages(fastify, limit = DEFAULT_LIMIT, beforeId = null) {
  let sql = `
    SELECT cm.id, cm.user_id, cm.message, cm.created_at, u.pseudo
    FROM chat_messages cm
    JOIN users u ON u.id = cm.user_id
  `;
  const params = [];
  if (beforeId != null) {
    sql += ' WHERE cm.id < ?';
    params.push(beforeId);
  }
  sql += ' ORDER BY cm.id DESC LIMIT ?';
  params.push(Math.min(Number(limit) || DEFAULT_LIMIT, 200));
  const [rows] = await getDb(fastify).query(sql, params);
  return rows.reverse();
}
