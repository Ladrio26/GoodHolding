import { getDb } from '../lib/getDb.js';
export async function getByDateKey(fastify, dateKey) {
  const [rows] = await getDb(fastify).query(
    'SELECT date_key, zones_json, created_at FROM space_daily_zones WHERE date_key = ? LIMIT 1',
    [dateKey]
  );
  return rows?.[0] ?? null;
}

export async function setZones(fastify, dateKey, zonesJson) {
  await getDb(fastify).query(
    'INSERT INTO space_daily_zones (date_key, zones_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE zones_json = ?, created_at = CURRENT_TIMESTAMP',
    [dateKey, zonesJson, zonesJson]
  );
}
