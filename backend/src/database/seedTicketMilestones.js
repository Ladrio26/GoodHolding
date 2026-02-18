export async function seedTicketMilestones(fastify) {
  const [rows] = await fastify.mysql.query(
    'SELECT id FROM ticket_milestones WHERE production_required = 1 LIMIT 1'
  );
  if (rows.length > 0) {
    fastify.log.info('Ticket milestones already seeded');
    return;
  }

  await fastify.mysql.query(
    `INSERT INTO ticket_milestones (production_required, tickets_reward) VALUES
    (1, 1),
    (5, 1),
    (20, 2),
    (100, 3),
    (500, 5)`
  );
  fastify.log.info('Ticket milestones seeded');
}
