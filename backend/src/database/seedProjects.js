export async function seedProjects(fastify) {
  const hasCategory = await fastify.mysql.query(
    "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'projects' AND COLUMN_NAME = 'category'"
  ).then(([r]) => (r ?? []).length > 0);

  const baseCols = 'key_name, name, description, duration_sec, cost_euros_cents, cost_skill, cost_reputation, bonus_type, bonus_value';
  const baseValuesNoCategory = `
    ('recrutement_optimise', 'Recrutement optimisé', 'Réduit de 2% les coûts actuels d''embauche de tous les employés', 600, 500000, 1000, 0, 'hire_cost_reduction', 0.02),
    ('formation_interne', 'Formation interne', 'Augmente de 1% la production globale', 900, 800000, 2000, 0, 'production_global', 0.01),
    ('marketing_digital', 'Marketing digital', 'Augmente de 2% la production globale de réputation', 1200, 1000000, 2500, 200, 'reputation_boost', 0.02),
    ('agrandissement_locaux', 'Agrandissement des locaux', 'Augmente la limite d''employés de 3', 300, 200000, 0, 0, 'employee_cap', 3),
    ('seminaire_commercial', 'Séminaire Commercial', 'Augmente la production totale des commerciaux de 1%', 300, 500000, 0, 0, 'prod_euros', 0.01),
    ('seminaire_ingenieur', 'Séminaire Ingénieur', 'Augmente la production totale des ingénieurs de 1%', 150, 0, 2500, 0, 'prod_skill', 0.01),
    ('chef_de_projets', 'Chef de projets', 'Augmente le cap d''embauche des Chefs de projet de +2', 3600, 100000, 5000, 500, 'project_manager_cap', 2),
    ('gafa', 'GAFA', 'Augmente le nombre maximum d''entreprises possédables de +1', 1800, 1000000, 5000, 100, 'company_cap', 1),
    ('conquete_spatiale', 'Conquête Spatiale', 'Débloque fusées, astronautes et missions spatiales', 900, 800000, 2000, 50, 'space_conquest', 1),
    ('pensee_optimale', 'Pensée optimale', 'Réduit de moitié la durée de tous les projets', 86400, 100000000, 500000, 10000, 'project_duration_halve', 0.5)`;
  const baseValuesWithCategory = `
    ('recrutement_optimise', 'Recrutement optimisé', 'Réduit de 2% les coûts actuels d''embauche de tous les employés', 600, 500000, 1000, 0, 'hire_cost_reduction', 0.02, NULL),
    ('formation_interne', 'Formation interne', 'Augmente de 1% la production globale', 900, 800000, 2000, 0, 'production_global', 0.01, NULL),
    ('marketing_digital', 'Marketing digital', 'Augmente de 2% la production globale de réputation', 1200, 1000000, 2500, 200, 'reputation_boost', 0.02, NULL),
    ('agrandissement_locaux', 'Agrandissement des locaux', 'Augmente la limite d''employés de 3', 300, 200000, 0, 0, 'employee_cap', 3, NULL),
    ('seminaire_commercial', 'Séminaire Commercial', 'Augmente la production totale des commerciaux de 1%', 300, 500000, 0, 0, 'prod_euros', 0.01, NULL),
    ('seminaire_ingenieur', 'Séminaire Ingénieur', 'Augmente la production totale des ingénieurs de 1%', 150, 0, 2500, 0, 'prod_skill', 0.01, NULL),
    ('chef_de_projets', 'Chef de projets', 'Augmente le cap d''embauche des Chefs de projet de +2', 3600, 100000, 5000, 500, 'project_manager_cap', 2, NULL),
    ('gafa', 'GAFA', 'Augmente le nombre maximum d''entreprises possédables de +1', 1800, 1000000, 5000, 100, 'company_cap', 1, NULL),
    ('conquete_spatiale', 'Conquête Spatiale', 'Débloque fusées, astronautes et missions spatiales', 900, 800000, 2000, 50, 'space_conquest', 1, NULL),
    ('pensee_optimale', 'Pensée optimale', 'Réduit de moitié la durée de tous les projets', 86400, 100000000, 500000, 10000, 'project_duration_halve', 0.5, NULL)`;

  if (hasCategory) {
    await fastify.mysql.query(
      `INSERT INTO projects (${baseCols}, category) VALUES
      ${baseValuesWithCategory},
    ('project_hacking', 'Hacking', 'Puissance d''attaque PvP (vol de réputation)', 144000, 100000000, 1000000, 0, 'pvp_hacking', 100, 'cyber'),
    ('project_cyber_security', 'Cybersécurité', 'Puissance de défense PvP', 144000, 100000000, 1000000, 0, 'pvp_defense', 100, 'cyber')
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      description = VALUES(description),
      duration_sec = VALUES(duration_sec),
      cost_euros_cents = VALUES(cost_euros_cents),
      cost_skill = VALUES(cost_skill),
      cost_reputation = VALUES(cost_reputation),
      bonus_type = VALUES(bonus_type),
      bonus_value = VALUES(bonus_value),
      category = VALUES(category)`
    );
  } else {
    await fastify.mysql.query(
      `INSERT INTO projects (${baseCols}) VALUES ${baseValuesNoCategory}
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      description = VALUES(description),
      duration_sec = VALUES(duration_sec),
      cost_euros_cents = VALUES(cost_euros_cents),
      cost_skill = VALUES(cost_skill),
      cost_reputation = VALUES(cost_reputation),
      bonus_type = VALUES(bonus_type),
      bonus_value = VALUES(bonus_value)`
    );
    await fastify.mysql.query(
      `INSERT INTO projects (key_name, name, description, duration_sec, cost_euros_cents, cost_skill, cost_reputation, bonus_type, bonus_value)
       VALUES ('project_hacking', 'Hacking', 'Puissance d''attaque PvP', 144000, 100000000, 1000000, 0, 'pvp_hacking', 100),
              ('project_cyber_security', 'Cybersécurité', 'Puissance de défense PvP', 144000, 100000000, 1000000, 0, 'pvp_defense', 100)
       ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), duration_sec = VALUES(duration_sec),
       cost_euros_cents = VALUES(cost_euros_cents), cost_skill = VALUES(cost_skill), cost_reputation = VALUES(cost_reputation),
       bonus_type = VALUES(bonus_type), bonus_value = VALUES(bonus_value)`
    ).catch(() => {});
  }
  fastify.log.info('Projects seeded');
}
