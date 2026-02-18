import { getDb } from '../lib/getDb.js';
export async function getAllTalents(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, cost_points, bonus_type, bonus_value FROM talents ORDER BY id'
  );
  return rows;
}

export async function getCompanyTalents(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT talent_id FROM company_talents WHERE user_id = ?',
    [userId]
  );
  return rows;
}

export async function getCompanyTalentBonuses(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT t.bonus_type, t.bonus_value
     FROM company_talents ct
     JOIN talents t ON t.id = ct.talent_id
     WHERE ct.user_id = ?`,
    [userId]
  );
  return rows;
}

export async function buyTalent(fastify, userId, talentId) {
  await getDb(fastify).query(
    'INSERT INTO company_talents (user_id, talent_id) VALUES (?, ?)',
    [userId, talentId]
  );
}
