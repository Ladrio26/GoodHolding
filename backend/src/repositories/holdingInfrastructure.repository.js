import { getDb } from '../lib/getDb.js';
/** Infrastructures holding (ex: chaise de bureau). */
export async function getAll(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, cost_euros_cents, cost_skill FROM holding_infrastructures ORDER BY cost_euros_cents ASC, cost_skill ASC'
  );
  return rows ?? [];
}

export async function getByKeyName(fastify, keyName) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, cost_euros_cents, cost_skill FROM holding_infrastructures WHERE key_name = ? LIMIT 1',
    [keyName]
  );
  return rows[0] ?? null;
}

/** Quantités achetées par type pour une holding. */
export async function getPurchaseCounts(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT infrastructure_key_name AS key_name, qty FROM holding_infrastructure_purchases WHERE holding_id = ?',
    [holdingId]
  );
  const map = {};
  for (const r of rows ?? []) {
    map[r.key_name] = Number(r.qty ?? 0);
  }
  return map;
}

/** Incrémente le compteur d'achat pour (holding_id, key_name). */
export async function incrementPurchase(fastify, holdingId, keyName) {
  await getDb(fastify).query(
    `INSERT INTO holding_infrastructure_purchases (holding_id, infrastructure_key_name, qty)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE qty = qty + 1`,
    [holdingId, keyName]
  );
}
