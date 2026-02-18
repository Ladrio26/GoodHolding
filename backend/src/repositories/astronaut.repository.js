import { getDb } from '../lib/getDb.js';
export async function getAliveByOwnerId(fastify, ownerId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, owner_id, name, status, rarity, perk_id, flaw_id FROM astronauts WHERE owner_id = ? AND status = ? ORDER BY id ASC',
    [ownerId, 'alive']
  );
  return rows ?? [];
}

export async function getCountByOwnerId(fastify, ownerId, status) {
  const s = status ?? 'alive';
  const [rows] = await getDb(fastify).query(
    'SELECT COUNT(*) AS n FROM astronauts WHERE owner_id = ? AND status = ?',
    [ownerId, s]
  );
  return Number(rows?.[0]?.n ?? 0);
}

export async function getByIdAndOwner(fastify, astronautId, ownerId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, owner_id, name, status, rarity, perk_id, flaw_id FROM astronauts WHERE id = ? AND owner_id = ? LIMIT 1',
    [astronautId, ownerId]
  );
  return rows[0] ?? null;
}

export async function hire(fastify, ownerId) {
  const [result] = await getDb(fastify).query(
    'INSERT INTO astronauts (owner_id, status) VALUES (?, ?)',
    [ownerId, 'alive']
  );
  return result.insertId;
}

/** Création avec traits (boutique V2). */
export async function createWithTraits(fastify, ownerId, rarity, perkId, flawId, connection = null) {
  const mysql = connection ?? getDb(fastify);
  const [result] = await mysql.query(
    'INSERT INTO astronauts (owner_id, status, rarity, perk_id, flaw_id) VALUES (?, ?, ?, ?, ?)',
    [ownerId, 'alive', rarity ?? 'common', perkId ?? null, flawId ?? null]
  );
  return result.insertId;
}

export async function setAssigned(fastify, astronautIds, connection = null) {
  if (!astronautIds?.length) return;
  const mysql = connection ?? getDb(fastify);
  const ph = astronautIds.map(() => '?').join(',');
  await mysql.query(
    'UPDATE astronauts SET status = ? WHERE id IN (' + ph + ')',
    ['assigned', ...astronautIds]
  );
}

export async function setDead(fastify, astronautId, connection = null) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query('UPDATE astronauts SET status = ? WHERE id = ?', ['dead', astronautId]);
}

export async function setMissing(fastify, astronautId, connection = null) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query('UPDATE astronauts SET status = ? WHERE id = ?', ['missing', astronautId]);
}

export async function setAlive(fastify, astronautIds, connection = null) {
  if (!astronautIds?.length) return;
  const mysql = connection ?? getDb(fastify);
  const ph = astronautIds.map(() => '?').join(',');
  await mysql.query(
    'UPDATE astronauts SET status = ? WHERE id IN (' + ph + ')',
    ['alive', ...astronautIds]
  );
}
