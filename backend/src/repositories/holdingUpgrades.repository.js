import { getDb } from '../lib/getDb.js';
export function getUpgradeNextCost(baseCostCents, level) {
  return Math.floor(baseCostCents * Math.pow(2, level));
}

export async function getAllUpgrades(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, base_cost_cents, bonus_type, bonus_value FROM holding_upgrades ORDER BY id'
  );
  return rows;
}

export async function getHoldingUpgrades(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT holding_id, upgrade_id, level FROM holding_purchased_upgrades WHERE holding_id = ?',
    [holdingId]
  );
  return rows;
}

export async function getHoldingUpgradesWithDetails(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT hpu.upgrade_id, hpu.level, hu.bonus_type, hu.bonus_value
     FROM holding_purchased_upgrades hpu
     JOIN holding_upgrades hu ON hu.id = hpu.upgrade_id
     WHERE hpu.holding_id = ?`,
    [holdingId]
  );
  return rows;
}

export async function buyUpgrade(fastify, holdingId, upgradeId) {
  const [existing] = await getDb(fastify).query(
    'SELECT level FROM holding_purchased_upgrades WHERE holding_id = ? AND upgrade_id = ? LIMIT 1',
    [holdingId, upgradeId]
  );
  const level = existing[0]?.level ?? 0;
  await getDb(fastify).query(
    `INSERT INTO holding_purchased_upgrades (holding_id, upgrade_id, level) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE level = level + 1`,
    [holdingId, upgradeId, level + 1]
  );
}
