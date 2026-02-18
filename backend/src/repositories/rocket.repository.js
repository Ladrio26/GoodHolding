import { getDb } from '../lib/getDb.js';
export async function getByOwnerId(fastify, ownerId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, owner_id, name, upgrade_level, euro_spent_total, status FROM rockets WHERE owner_id = ? ORDER BY id ASC',
    [ownerId]
  );
  return rows ?? [];
}

/** Nombre de fusées actives (available + in_mission), hors détruites. */
export async function getActiveCountByOwnerId(fastify, ownerId) {
  const [[row]] = await getDb(fastify).query(
    "SELECT COUNT(*) AS n FROM rockets WHERE owner_id = ? AND status != 'destroyed'",
    [ownerId]
  );
  return Number(row?.n ?? 0);
}

export async function getAvailableByOwnerId(fastify, ownerId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, owner_id, name, upgrade_level, euro_spent_total, status FROM rockets WHERE owner_id = ? AND status = ? ORDER BY id ASC',
    [ownerId, 'available']
  );
  return rows ?? [];
}

export async function getByIdAndOwner(fastify, rocketId, ownerId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, owner_id, name, upgrade_level, euro_spent_total, status FROM rockets WHERE id = ? AND owner_id = ? LIMIT 1',
    [rocketId, ownerId]
  );
  return rows[0] ?? null;
}

export async function create(fastify, ownerId, name) {
  const n = name ?? 'Fusée';
  const [result] = await getDb(fastify).query(
    'INSERT INTO rockets (owner_id, name, upgrade_level, euro_spent_total, status) VALUES (?, ?, 0, 0, ?)',
    [ownerId, n, 'available']
  );
  return result.insertId;
}

export async function updateName(fastify, rocketId, ownerId, name) {
  const trimmed = String(name ?? '').trim().slice(0, 100) || 'Fusée';
  const [result] = await getDb(fastify).query(
    'UPDATE rockets SET name = ? WHERE id = ? AND owner_id = ?',
    [trimmed, rocketId, ownerId]
  );
  return result.affectedRows > 0;
}

export async function upgrade(fastify, rocketId, ownerId, costCents) {
  const [result] = await getDb(fastify).query(
    'UPDATE rockets SET upgrade_level = upgrade_level + 1, euro_spent_total = euro_spent_total + ? WHERE id = ? AND owner_id = ?',
    [costCents, rocketId, ownerId]
  );
  return result.affectedRows > 0;
}

export async function setInMission(fastify, rocketId, connection = null) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query('UPDATE rockets SET status = ? WHERE id = ?', ['in_mission', rocketId]);
}

export async function setAvailableWithLevel(fastify, rocketId, newLevel, connection = null) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query('UPDATE rockets SET status = ?, upgrade_level = ? WHERE id = ?', ['available', newLevel, rocketId]);
}

/** Comme setAvailableWithLevel mais met aussi à jour euro_spent_total (V2 dégâts). */
export async function setAvailableWithLevelAndValue(fastify, rocketId, newLevel, valueCents, connection = null) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query('UPDATE rockets SET status = ?, upgrade_level = ?, euro_spent_total = ? WHERE id = ?', ['available', newLevel, valueCents ?? 0, rocketId]);
}

export async function setDestroyed(fastify, rocketId, connection = null) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query('UPDATE rockets SET status = ? WHERE id = ?', ['destroyed', rocketId]);
}
