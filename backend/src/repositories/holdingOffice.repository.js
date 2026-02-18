import { getDb } from '../lib/getDb.js';
/**
 * Bureaux holding. Réutilise OFFICE_CONFIG.
 */

const OFFICE_KEYS = [
  'small',
  'medium',
  'large',
  'salle_pause',
  'cafeteria',
  'open_space',
];

export async function getHoldingOffices(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT office_key, qty FROM holding_office_purchases WHERE holding_id = ?',
    [holdingId]
  );
  const byKey = {};
  for (const r of rows ?? []) {
    byKey[r.office_key] = r.qty ?? 0;
  }
  const result = {};
  for (const k of OFFICE_KEYS) {
    result[k] = byKey[k] ?? 0;
  }
  return result;
}

/** Format { small_offices, medium_offices, ... } pour getEmployeeCap et getOfficeProductionBonuses. */
export async function getHoldingOfficesForCap(fastify, holdingId) {
  const byKey = await getHoldingOffices(fastify, holdingId);
  return {
    small_offices: byKey.small ?? 0,
    medium_offices: byKey.medium ?? 0,
    large_offices: byKey.large ?? 0,
    salle_pause_offices: byKey.salle_pause ?? 0,
    cafeteria_offices: byKey.cafeteria ?? 0,
    open_space_offices: byKey.open_space ?? 0,
  };
}

export async function incrementHoldingOffice(
  fastify,
  holdingId,
  officeKey
) {
  await getDb(fastify).query(
    `INSERT INTO holding_office_purchases (holding_id, office_key, qty)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE qty = qty + 1`,
    [holdingId, officeKey]
  );
}
