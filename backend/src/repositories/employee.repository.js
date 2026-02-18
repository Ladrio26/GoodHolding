import { getDb } from '../lib/getDb.js';
export async function getAllEmployeeTypes(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, hire_cost_cents, prod_euros_per_sec, prod_skill_per_sec, prod_reputation_per_sec FROM employee_types ORDER BY id'
  );
  return rows;
}

/** Employés d'une entreprise (company_id = companies_owned.id). */
export async function getCompanyEmployees(fastify, companyId) {
  const [rows] = await getDb(fastify).query(
    'SELECT employee_type_id, qty FROM company_employees WHERE company_id = ?',
    [companyId]
  );
  return rows;
}

/** Nombre total d'employés d'une entreprise. */
export async function getTotalEmployeeCount(fastify, companyId) {
  const [rows] = await getDb(fastify).query(
    'SELECT COALESCE(SUM(qty), 0) AS total FROM company_employees WHERE company_id = ?',
    [companyId]
  );
  return Number(rows[0]?.total ?? 0);
}

/** Nombre total d'employés du joueur (toutes entreprises). */
export async function getTotalEmployeeCountForUser(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT COALESCE(SUM(ce.qty), 0) AS total FROM company_employees ce
     JOIN companies_owned co ON co.id = ce.company_id AND co.user_id = ?`,
    [userId]
  );
  return Number(rows[0]?.total ?? 0);
}

/** Employés avec types (pour calcul production) pour une entreprise. */
export async function getCompanyEmployeesWithTypes(fastify, companyId) {
  const [rows] = await getDb(fastify).query(
    `SELECT ce.qty, et.key_name, et.prod_euros_per_sec, et.prod_skill_per_sec, et.prod_reputation_per_sec
     FROM company_employees ce
     JOIN employee_types et ON et.id = ce.employee_type_id
     WHERE ce.company_id = ?`,
    [companyId]
  );
  return rows;
}

export async function getEmployeeQtyByKey(fastify, companyId, keyName) {
  const [rows] = await getDb(fastify).query(
    `SELECT ce.qty FROM company_employees ce
     JOIN employee_types et ON et.id = ce.employee_type_id
     WHERE ce.company_id = ? AND et.key_name = ? LIMIT 1`,
    [companyId, keyName]
  );
  return rows[0]?.qty ?? 0;
}

/** Pour achievements (marketing count) : total sur toutes les entreprises du joueur. */
export async function getEmployeeQtyByKeyForUser(fastify, userId, keyName) {
  const [rows] = await getDb(fastify).query(
    `SELECT COALESCE(SUM(ce.qty), 0) AS qty FROM company_employees ce
     JOIN companies_owned co ON co.id = ce.company_id AND co.user_id = ?
     JOIN employee_types et ON et.id = ce.employee_type_id AND et.key_name = ?`,
    [userId, keyName]
  );
  return Number(rows[0]?.qty ?? 0);
}

/** Employés de l'entreprise holding (pour calcul production). */
export async function getHoldingEmployeesWithTypes(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT he.qty, et.key_name, et.prod_euros_per_sec, et.prod_skill_per_sec, et.prod_reputation_per_sec
     FROM holding_employees he
     JOIN employee_types et ON et.id = he.employee_type_id
     WHERE he.holding_id = ?`,
    [holdingId]
  );
  return rows ?? [];
}

export async function hireEmployee(fastify, companyId, employeeTypeId) {
  await getDb(fastify).query(
    `INSERT INTO company_employees (company_id, employee_type_id, qty)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE qty = qty + 1`,
    [companyId, employeeTypeId]
  );
}
