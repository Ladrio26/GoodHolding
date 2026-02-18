/**
 * Entreprises possédées par le joueur (companies_owned). Chaque entreprise a ses employés et ses bureaux.
 */
import { getDb } from '../lib/getDb.js';

export async function getByUserId(ctx, userId) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    'SELECT id, user_id, name, profitability_multiplier, created_at, small_offices, medium_offices, large_offices, salle_pause_offices, cafeteria_offices, open_space_offices FROM companies_owned WHERE user_id = ? ORDER BY id ASC',
    [userId]
  );
  return rows ?? [];
}

export async function getById(ctx, companyId) {
  const [rows] = await getDb(ctx).query(
    'SELECT id, user_id, name, profitability_multiplier, created_at, small_offices, medium_offices, large_offices, salle_pause_offices, cafeteria_offices, open_space_offices FROM companies_owned WHERE id = ? LIMIT 1',
    [companyId]
  );
  return rows[0] ?? null;
}

export async function getByIdAndUserId(ctx, companyId, userId) {
  const [rows] = await getDb(ctx).query(
    'SELECT id, user_id, name, profitability_multiplier, created_at, small_offices, medium_offices, large_offices, salle_pause_offices, cafeteria_offices, open_space_offices FROM companies_owned WHERE id = ? AND user_id = ? LIMIT 1',
    [companyId, userId]
  );
  return rows[0] ?? null;
}

export async function getFirstByUserId(ctx, userId) {
  const [rows] = await getDb(ctx).query(
    'SELECT id, user_id, name, profitability_multiplier, created_at, small_offices, medium_offices, large_offices, salle_pause_offices, cafeteria_offices, open_space_offices FROM companies_owned WHERE user_id = ? ORDER BY id ASC LIMIT 1',
    [userId]
  );
  return rows[0] ?? null;
}

export async function create(ctx, userId, name, profitabilityMultiplier) {
  const [result] = await getDb(ctx).query(
    'INSERT INTO companies_owned (user_id, name, profitability_multiplier) VALUES (?, ?, ?)',
    [userId, name, profitabilityMultiplier]
  );
  return result.insertId;
}

const OFFICE_COLUMNS = {
  small: 'small_offices',
  medium: 'medium_offices',
  large: 'large_offices',
  salle_pause: 'salle_pause_offices',
  cafeteria: 'cafeteria_offices',
  open_space: 'open_space_offices',
};

export async function updateProfitability(ctx, companyId, profitabilityMultiplier) {
  await getDb(ctx).query(
    'UPDATE companies_owned SET profitability_multiplier = ? WHERE id = ?',
    [profitabilityMultiplier, companyId]
  );
}

export async function incrementOffice(ctx, companyId, officeKey) {
  const col = OFFICE_COLUMNS[officeKey];
  if (!col) return;
  await getDb(ctx).query(
    `UPDATE companies_owned SET ${col} = COALESCE(${col}, 0) + 1 WHERE id = ?`,
    [companyId]
  );
}

export async function updateName(ctx, companyId, userId, name) {
  const trimmed = String(name ?? '').trim().slice(0, 100) || 'Entreprise';
  const [result] = await getDb(ctx).query(
    'UPDATE companies_owned SET name = ? WHERE id = ? AND user_id = ?',
    [trimmed, companyId, userId]
  );
  return result.affectedRows > 0;
}
