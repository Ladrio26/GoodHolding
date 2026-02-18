import { getDb } from '../lib/getDb.js';
export async function getAllMilestones(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, production_required, talent_points FROM talent_milestones ORDER BY production_required ASC'
  );
  return rows;
}

export async function getCompanyMilestones(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT milestone_id FROM company_milestones WHERE user_id = ?',
    [userId]
  );
  return rows;
}

export async function grantMilestone(fastify, userId, milestoneId) {
  await getDb(fastify).query(
    'INSERT INTO company_milestones (user_id, milestone_id) VALUES (?, ?)',
    [userId, milestoneId]
  );
}
