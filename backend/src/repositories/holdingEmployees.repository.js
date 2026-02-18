import { getDb } from '../lib/getDb.js';
/**
 * Employés de l'entreprise holding.
 * Réutilise employee_types. Cap = 20 + bureaux + projets.
 */

export async function getHoldingEmployees(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT employee_type_id, qty FROM holding_employees WHERE holding_id = ?',
    [holdingId]
  );
  return rows ?? [];
}

export async function getTotalHoldingEmployeeCount(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT COALESCE(SUM(qty), 0) AS total FROM holding_employees WHERE holding_id = ?',
    [holdingId]
  );
  return Number(rows[0]?.total ?? 0);
}

export async function hireHoldingEmployee(fastify, holdingId, employeeTypeId) {
  await getDb(fastify).query(
    `INSERT INTO holding_employees (holding_id, employee_type_id, qty)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE qty = qty + 1`,
    [holdingId, employeeTypeId]
  );
}
