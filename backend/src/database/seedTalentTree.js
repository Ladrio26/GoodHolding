/**
 * Seed de l'arbre de talents (talent tree).
 * Coût = 1 point par talent. Prérequis gérés par talent_node_requirements.
 * Ne supprime jamais les données joueurs (company_talent_nodes). Met à jour les nœuds par key_name.
 */

export async function seedTalentTree(fastify) {
  await fastify.mysql.query('DELETE FROM talent_node_requirements');

  await fastify.mysql.query(
    `UPDATE talent_nodes SET key_name = 'holding_leader', name = 'Leader', description = '+5% production globale holding par membre avec ce talent', bonus_type = 'holding_prod_global', bonus_value = 0.05 WHERE key_name = 'holding_income_boost'`
  );
  await fastify.mysql.query(
    `UPDATE talent_nodes SET key_name = 'holding_capitaliste', name = 'Capitaliste', description = '+10% production € holding par membre avec ce talent', bonus_type = 'holding_prod_euros', bonus_value = 0.10 WHERE key_name = 'holding_treasury_boost'`
  );
  await fastify.mysql.query(
    `UPDATE talent_nodes SET key_name = 'holding_communiste', name = 'Communiste', description = '+10% production comp. holding par membre avec ce talent', bonus_type = 'holding_prod_skill', bonus_value = 0.10 WHERE key_name = 'holding_project_support'`
  );

  await fastify.mysql.query(
    `INSERT INTO talent_nodes (key_name, name, description, branch, tier, position, bonus_type, bonus_value) VALUES
    -- BRANCHE PRODUCTION
    ('prod_euro_1', 'Production € +10%', '+10% production euros', 'production', 1, 0, 'prod_euros', 0.10),
    ('prod_skill_1', 'Production comp. +10%', '+10% production compétences', 'production', 1, 1, 'prod_skill', 0.10),
    ('prod_rep_1', 'Production rép. +10%', '+10% production réputation', 'production', 1, 2, 'prod_rep', 0.10),
    ('prod_euro_2', 'Production € +15%', '+15% production euros', 'production', 2, 0, 'prod_euros', 0.15),
    ('prod_skill_2', 'Production comp. +15%', '+15% production compétences', 'production', 2, 1, 'prod_skill', 0.15),
    ('prod_rep_2', 'Production rép. +15%', '+15% production réputation', 'production', 2, 2, 'prod_rep', 0.15),
    ('prod_global_1', 'Production globale +10%', '+10% production globale', 'production', 3, 1, 'prod_global', 0.10),
    ('prod_exponential', 'Croissance exponentielle', '+5% prod. globale par tranche de 50 employés', 'production', 4, 1, 'prod_exponential', 0.05),

    -- BRANCHE PROJETS
    ('project_cost_1', 'Coût projets -10%', '-10% coût des projets', 'projects', 1, 0, 'project_cost', 0.10),
    ('project_duration_1', 'Durée projets -10%', '-10% durée des projets', 'projects', 1, 1, 'project_duration', 0.10),
    ('project_cost_2', 'Coût projets -15%', '-15% coût des projets', 'projects', 2, 0, 'project_cost', 0.15),
    ('project_duration_2', 'Durée projets -15%', '-15% durée des projets', 'projects', 2, 1, 'project_duration', 0.15),
    ('research_efficiency', 'Efficacité chercheurs x2', 'Chercheurs x2 efficacité', 'projects', 3, 0, 'researcher_efficiency', 2.0),
    ('project_double_reward', 'Bonus projets +20%', '+20% bonus des projets', 'projects', 3, 1, 'project_reward', 0.20),
    ('mega_projects', 'Méga-projets +25%', '+25% bonus projets globaux', 'projects', 4, 1, 'project_reward', 0.25),

    -- BRANCHE PROJETS : Chef de projets (débloque le projet du même nom)
    ('chef_de_projets', 'Chef de projets', 'Débloque le projet Chef de projets', 'projects', 2, 2, 'unlock_project_chef_de_projets', 1),
    -- BRANCHE PROJETS : Contrats Mondiaux (débloque l'onglet Contrats Mondiaux)
    ('contrats_mondiaux', 'Contrats Mondiaux', 'Débloque l''onglet Contrats Mondiaux', 'projects', 2, 3, 'unlock_world_contract', 1),
    -- BRANCHE PROJETS : Doctrine Cyber (débloque PvP et projets Hacking / Cybersécurité)
    ('cyber_doctrine', 'Doctrine Cyber', 'Débloque le système PvP, les projets Hacking et Cybersécurité.', 'projects', 2, 4, 'unlock_cyber', 1),
    -- BRANCHE PROJETS : Conquête Spatiale (après Doctrine Cyber)
    ('conquete_spatiale', 'Conquête Spatiale', 'Débloque le projet Conquête Spatiale (fusées, astronautes, missions)', 'projects', 2, 5, 'unlock_project_conquete_spatiale', 1),

    -- BRANCHE HOLDING (Leader, Capitaliste, Communiste déjà en place via UPDATE ; ajout des 4 suivants)
    ('holding_marketing', 'Marketing', '+10% production rép. holding par membre avec ce talent', 'holding', 1, 3, 'holding_prod_rep', 0.10),
    ('holding_vision_long_terme', 'Vision long terme', '+1% prod. globale holding par tranche de 7 jours d''existence', 'holding', 2, 0, 'holding_vision_long_terme', 0.01),
    ('holding_effet_reseau', 'Effet réseau', '+2% prod. globale holding par talent Holding différent actif dans la holding', 'holding', 2, 1, 'holding_effet_reseau', 0.02),
    ('holding_evenementiel', 'Évènementiel', '+20% gains personnels lors des événements holding réussis', 'holding', 2, 2, 'holding_event_personal', 0.20)
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      description = VALUES(description),
      branch = VALUES(branch),
      tier = VALUES(tier),
      position = VALUES(position),
      bonus_type = VALUES(bonus_type),
      bonus_value = VALUES(bonus_value)`
  );

  const [nodes] = await fastify.mysql.query('SELECT id, key_name FROM talent_nodes');
  const idByKey = Object.fromEntries(nodes.map((n) => [n.key_name, n.id]));

  const requirements = [
    ['prod_euro_2', 'prod_euro_1'],
    ['prod_skill_2', 'prod_skill_1'],
    ['prod_rep_2', 'prod_rep_1'],
    ['prod_global_1', 'prod_euro_2'],
    ['prod_global_1', 'prod_skill_2'],
    ['prod_global_1', 'prod_rep_2'],
    ['prod_exponential', 'prod_global_1'],
    ['project_cost_2', 'project_cost_1'],
    ['project_duration_2', 'project_duration_1'],
    ['research_efficiency', 'project_cost_2'],
    ['research_efficiency', 'project_duration_2'],
    ['project_double_reward', 'project_cost_2'],
    ['project_double_reward', 'project_duration_2'],
    ['mega_projects', 'research_efficiency'],
    ['mega_projects', 'project_double_reward'],
    ['chef_de_projets', 'project_cost_1'],
    ['chef_de_projets', 'project_duration_1'],
    ['contrats_mondiaux', 'project_cost_1'],
    ['contrats_mondiaux', 'project_duration_1'],
    ['cyber_doctrine', 'contrats_mondiaux'],
    ['conquete_spatiale', 'cyber_doctrine'],
  ];

  for (const [talentKey, requiredKey] of requirements) {
    const talentId = idByKey[talentKey];
    const requiredId = idByKey[requiredKey];
    if (talentId && requiredId) {
      await fastify.mysql.query(
        'INSERT INTO talent_node_requirements (talent_id, required_talent_id) VALUES (?, ?)',
        [talentId, requiredId]
      );
    }
  }

  fastify.log.info('Talent tree seeded');
}
