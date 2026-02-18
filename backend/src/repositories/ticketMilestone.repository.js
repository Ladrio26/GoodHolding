import { getDb } from '../lib/getDb.js';
export async function getAllTicketMilestones(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, production_required, tickets_reward FROM ticket_milestones ORDER BY production_required ASC'
  );
  return rows;
}

export async function getCompanyTicketMilestones(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT milestone_id FROM company_ticket_milestones WHERE user_id = ?',
    [userId]
  );
  return rows;
}

export async function grantTicketMilestone(fastify, userId, milestoneId) {
  await getDb(fastify).query(
    'INSERT INTO company_ticket_milestones (user_id, milestone_id) VALUES (?, ?)',
    [userId, milestoneId]
  );
}
