export async function seedEmployees(fastify) {
  await fastify.mysql.query(
    `INSERT IGNORE INTO employee_types (key_name, name, hire_cost_cents, prod_euros_per_sec, prod_skill_per_sec, prod_reputation_per_sec) VALUES
    ('commercial', 'Commercial', 6000, 2, 0, 0),
    ('engineer', 'Ingénieur', 4800, 0, 1, 0),
    ('marketing', 'Responsable Marketing', 200000, 0, 0, 0.2),
    ('service_manager', 'Chef de service', 500000, 0, 0, 0),
    ('cto', 'Directeur technique', 700000, 0, 0, 0),
    ('expert', 'Expert', 900000, 0, 0, 0),
    ('researcher', 'Chercheur', 1200000, 0, 0, 0),
    ('project_manager', 'Chef de projet', 100000, 0, 0, 0)`
  );

  await fastify.mysql.query(
    `UPDATE employee_types SET prod_euros_per_sec = 2, prod_skill_per_sec = 0, prod_reputation_per_sec = 0 WHERE key_name = 'commercial'`
  );
  await fastify.mysql.query(
    `UPDATE employee_types SET prod_euros_per_sec = 0, prod_skill_per_sec = 1, prod_reputation_per_sec = 0 WHERE key_name = 'engineer'`
  );
  await fastify.mysql.query(
    `UPDATE employee_types SET prod_euros_per_sec = 0, prod_skill_per_sec = 0, prod_reputation_per_sec = 0.2 WHERE key_name = 'marketing'`
  );
  await fastify.mysql.query(
    `UPDATE employee_types SET prod_euros_per_sec = 0, prod_skill_per_sec = 0, prod_reputation_per_sec = 0 WHERE key_name = 'project_manager'`
  );

  fastify.log.info('Employee types seeded');
}
