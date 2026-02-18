import { getDb } from '../lib/getDb.js';
export async function getByOwnerId(fastify, ownerId) {
  const [rows] = await getDb(fastify).query(
    'SELECT owner_id, refresh_at, cost_multiplier, offers_json, updated_at FROM space_shop_state WHERE owner_id = ? LIMIT 1',
    [ownerId]
  );
  return rows?.[0] ?? null;
}

export async function upsert(fastify, ownerId, refreshAt, costMultiplier, offersJson) {
  await getDb(fastify).query(
    `INSERT INTO space_shop_state (owner_id, refresh_at, cost_multiplier, offers_json)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE refresh_at = ?, cost_multiplier = ?, offers_json = ?, updated_at = CURRENT_TIMESTAMP`,
    [ownerId, refreshAt, costMultiplier, offersJson ?? null, refreshAt, costMultiplier, offersJson ?? null]
  );
}
