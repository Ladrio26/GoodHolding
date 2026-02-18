export async function seedMilestones(fastify) {
  const [rows] = await fastify.mysql.query(
    'SELECT id FROM talent_milestones WHERE production_required = 10 LIMIT 1'
  );
  if (rows.length > 0) {
    fastify.log.info('Milestones already seeded');
    return;
  }

  await fastify.mysql.query(
    `INSERT INTO talent_milestones (production_required, talent_points) VALUES
    (10, 1),
    (50, 1),
    (200, 1),
    (500, 1),
    (1000, 1)`
  );
  fastify.log.info('Milestones seeded');
}
