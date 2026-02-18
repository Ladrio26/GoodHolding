import { getDb } from '../lib/getDb.js';
export async function getAllAchievements(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, description, condition_type, condition_value, reward_euros_cents, reward_skill, reward_reputation, reward_tickets, reward_talent_points, sort_order FROM achievements ORDER BY (CASE WHEN COALESCE(sort_order, 0) = 0 THEN 9999 ELSE sort_order END), id'
  );
  return rows;
}

export async function getCompanyAchievementIds(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT achievement_id FROM company_achievements WHERE user_id = ?',
    [userId]
  );
  return rows.map((r) => r.achievement_id);
}

export async function getCompanyPendingAchievementIds(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT achievement_id FROM company_achievement_pending WHERE user_id = ?',
    [userId]
  );
  return rows.map((r) => r.achievement_id);
}

export async function insertPendingAchievement(fastify, userId, achievementId) {
  await getDb(fastify).query(
    'INSERT IGNORE INTO company_achievement_pending (user_id, achievement_id) VALUES (?, ?)',
    [userId, achievementId]
  );
}

export async function deletePendingAchievement(fastify, userId, achievementId) {
  const [result] = await getDb(fastify).query(
    'DELETE FROM company_achievement_pending WHERE user_id = ? AND achievement_id = ?',
    [userId, achievementId]
  );
  return result.affectedRows > 0;
}

export async function grantAchievement(fastify, userId, achievementId) {
  await getDb(fastify).query(
    'INSERT INTO company_achievements (user_id, achievement_id) VALUES (?, ?)',
    [userId, achievementId]
  );
}
