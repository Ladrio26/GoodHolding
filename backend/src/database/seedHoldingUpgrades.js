export async function seedHoldingUpgrades(fastify) {
  const [rows] = await fastify.mysql.query(
    'SELECT id FROM holding_upgrades WHERE key_name = ? LIMIT 1',
    ['prod_global']
  );
  if (rows.length > 0) {
    fastify.log.info('Holding upgrades already seeded');
    return;
  }

  const baseCents = 1_000_000; // 10_000 €
  await fastify.mysql.query(
    `INSERT INTO holding_upgrades (key_name, name, base_cost_cents, bonus_type, bonus_value) VALUES
    ('prod_global', 'Production globale +1%', ?, 'production_global', 0.01),
    ('hire_cost_reduction', 'Coût embauche -1%', ?, 'hire_cost_reduction', 0.01),
    ('project_duration_reduction', 'Durée projets -1%', ?, 'project_duration_reduction', 0.01),
    ('reputation_boost', 'Production réputation +2%', ?, 'reputation_boost', 0.02),
    ('employee_cap', 'Employés max +1', ?, 'employee_cap', 1)`,
    [baseCents, baseCents, baseCents, baseCents, baseCents]
  );
  fastify.log.info('Holding upgrades seeded');
}
