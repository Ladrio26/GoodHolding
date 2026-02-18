export async function seedAchievements(fastify) {
  await fastify.mysql.query(
    `INSERT INTO achievements (
      key_name,
      name,
      description,
      condition_type,
      condition_value,
      reward_euros_cents,
      reward_skill,
      reward_reputation,
      reward_tickets,
      reward_talent_points,
      sort_order
    ) VALUES
      ('employees_1', 'Premier Employé', '1 employé', 'employee_count', 1, 500000, 0, 0, 0, 0, 1),
      ('employees_5', 'Equipe de 5', '5 employés', 'employee_count', 5, 500000, 0, 0, 0, 0, 2),
      ('production_5', 'Production 1000 €/h', 'Production 1000 €/h', 'production_per_sec', 1000.0 / 3600.0, 500000, 0, 0, 0, 0, 3),
      ('production_2000', 'Production 2000 €/h', 'Production 2000 €/h', 'production_per_sec', 2000.0 / 3600.0, 500000, 1000, 0, 0, 1, 4),
      ('first_project', 'Premier Projet', 'Lancer un projet', 'project_started', 1, 500000, 0, 0, 0, 0, 5),
      ('join_holding', 'Holding', 'Rejoindre une holding', 'holding_joined', 1, 500000, 2000, 0, 0, 0, 6),
      ('buy_talent', 'Première spécialisation', 'Acheter une spécialisation', 'talent_bought', 1, 0, 0, 0, 2, 0, 7),
      ('employees_20', 'Equipe de 20', '20 employés', 'employee_count', 20, 1000000, 2000, 20, 0, 0, 8),
      ('hire_marketing', 'Embaucher un Responsable Marketing', 'Avoir au moins 1 Responsable Marketing', 'employee_marketing', 1, 0, 0, 30, 0, 0, 9),
      ('employees_50', 'Equipe de 50', '50 employés', 'employee_count', 50, 2000000, 5000, 0, 0, 0, 10),
      ('employees_250', 'Equipe de 250', '250 employés', 'employee_count', 250, 50000000, 250000, 0, 0, 0, 27),
      ('employees_500', 'Equipe de 500', '500 employés', 'employee_count', 500, 1000000000, 5000000, 0, 0, 0, 28),
      ('skill_prod_500', 'Production 500 comp./h', 'Production 500 comp./h', 'skill_production_per_sec', 500.0 / 3600.0, 500000, 1000, 0, 0, 0, 11),
      ('production_10000', 'Production 10 000 €/h', 'Production 10 000 €/h', 'production_per_sec', 10000.0 / 3600.0, 2500000, 5000, 0, 0, 1, 12),
      ('skill_prod_2000', 'Production 2000 comp./h', 'Production 2000 comp./h', 'skill_production_per_sec', 2000.0 / 3600.0, 500000, 2000, 0, 0, 1, 13),
      ('production_500', 'Production 50 000 €/h', 'Production 50 000 €/h', 'production_per_sec', 50000.0 / 3600.0, 15000000, 10000, 1000, 0, 0, 14),
      ('wheel_10_spins', '10 Spins', '10 spins roue', 'wheel_spins', 10, 0, 0, 0, 5, 0, 15),
      ('skill_prod_5000', 'Production 5000 comp./h', 'Production 5000 comp./h', 'skill_production_per_sec', 5000.0 / 3600.0, 2000000, 5000, 0, 0, 0, 16),
      ('production_100000', 'Production 100 000 €/h', 'Production 100 000 €/h', 'production_per_sec', 100000.0 / 3600.0, 25000000, 25000, 0, 0, 1, 17),
      ('skill_prod_10000', 'Atteindre 10 000 comp/h', 'Production 10 000 comp./h', 'skill_production_per_sec', 10000.0 / 3600.0, 5000000, 10000, 0, 0, 1, 18),
      ('wheel_20_spins', '20 Spins', '20 spins à la roue', 'wheel_spins', 20, 0, 0, 0, 5, 1, 19),
      ('ranking_top_5', 'Top 5 du classement', 'Être dans les 5 premiers du classement', 'ranking_top', 5, 0, 0, 0, 5, 1, 20),
      ('ranking_top_10', 'Top 10 du classement', 'Être dans les 10 premiers du classement', 'ranking_top', 10, 2500000, 5000, 0, 0, 0, 21),
      ('ranking_top_20', 'Top 20 du classement', 'Être dans les 20 premiers du classement', 'ranking_top', 20, 1500000, 2500, 0, 0, 0, 22),
      ('companies_2', 'Avoir 2 entreprises', 'Posséder 2 entreprises', 'company_count', 2, 1000000, 5000, 0, 0, 1, 23),
      ('companies_3', 'Avoir 3 entreprises', 'Posséder 3 entreprises', 'company_count', 3, 5000000, 25000, 0, 0, 1, 24),
      ('companies_4', 'Avoir 4 entreprises', 'Posséder 4 entreprises', 'company_count', 4, 25000000, 125000, 0, 0, 1, 25),
      ('companies_5', 'Avoir 5 entreprises', 'Posséder 5 entreprises', 'company_count', 5, 100000000, 500000, 0, 0, 1, 26),

      -- PROJETS (mid/late)
      ('projects_5', 'Industrie en marche', 'Avoir terminé au moins 5 projets', 'projects_completed_count', 5, 2000000, 5000, 0, 0, 0, 30),
      ('chef_projets_10', 'Chef de projets certifié', 'Avoir terminé au moins 10 niveaux du projet Chef de projets', 'project_chef_de_projets_level', 10, 0, 0, 0, 2, 1, 31),
      ('projects_10', 'Optimisation continue', 'Avoir terminé 10 projets', 'projects_completed_count', 10, 5000000, 15000, 0, 0, 0, 32),
      ('projects_25', 'Expert en planification', 'Avoir terminé 25 projets', 'projects_completed_count', 25, 0, 50000, 0, 0, 1, 33),

      -- HOLDING (personnel / long terme)
      ('holding_member_7d', 'Membre actif', 'Être membre d''une holding depuis 7 jours consécutifs', 'holding_member_days', 7, 10000000, 500000, 0, 0, 0, 40),
      ('holding_talents_3', 'Holding organisée', 'Posséder au moins 3 talents Holding différents', 'holding_talents_count', 3, 0, 0, 0, 3, 1, 41),
      ('talent_vision_long_terme', 'Vision collective', 'Débloquer le talent Vision long terme', 'talent_holding_vision', 1, 0, 25000, 0, 0, 0, 42),
      ('holding_effet_reseau_10', 'Réseau structuré', 'Atteindre au moins +10% de bonus via Effet réseau', 'holding_effet_reseau_percent', 0.10, 0, 0, 250, 5, 0, 43),

      -- SOCIAL / CHAT
      ('holding_chat_1', 'Prendre la parole', 'Envoyer 1 message dans le chat de holding', 'holding_chat_messages', 1, 5000, 0, 0, 0, 0, 50),
      ('holding_chat_5', 'Motiver les équipes', 'Envoyer 5 messages dans le chat de holding', 'holding_chat_messages', 5, 0, 2000, 0, 0, 0, 51),
      ('holding_chat_during_event', 'Voix de la holding', 'Envoyer un message pendant un événement de holding actif', 'holding_chat_during_event', 1, 0, 0, 0, 1, 0, 52),

      -- ACTION SIMPLIFIÉE
      ('holding_buy_chair', 'Améliorer le confort', 'Acheter une chaise de bureau pour l''entreprise Holding', 'holding_bought_chair', 1, 5000, 0, 0, 0, 0, 55),

      -- PRODUCTION (mid/late)
      ('production_250k', 'Machine industrielle', 'Atteindre 250 000 €/h', 'production_per_sec', 250000 / 3600, 5000000, 0, 0, 0, 1, 60),
      ('production_1m', 'Empire économique', 'Atteindre 1 000 000 €/h', 'production_per_sec', 1000000 / 3600, 0, 250000, 0, 10, 0, 61),
      ('skill_prod_50k', 'Cerveau collectif', 'Atteindre 50 000 comp./h', 'skill_production_per_sec', 50000 / 3600, 0, 0, 1000, 0, 1, 62),

      -- MULTI-ENTREPRISES
      ('companies_2_50', 'Réseau d''entreprises', 'Posséder 2 entreprises ayant au moins 50 employés chacune', 'companies_with_50_employees', 2, 1500000, 50000, 0, 0, 0, 70),
      ('companies_3_active', 'Écosystème avancé', 'Posséder 3 entreprises actives', 'company_count', 3, 0, 0, 0, 5, 1, 71),

      -- MÉTA JOUEUR
      ('talents_10', 'Spécialiste', 'Débloquer 10 talents au total', 'talent_bought', 10, 0, 0, 0, 5, 0, 80),
      ('talents_15', 'Architecte', 'Débloquer 15 talents au total', 'talent_bought', 15, 0, 0, 0, 0, 1, 81),
      ('talent_branch_complete', 'Visionnaire', 'Débloquer tous les talents d''une même branche', 'talent_branch_complete', 1, 0, 0, 2500, 0, 0, 82)
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      description = VALUES(description),
      condition_type = VALUES(condition_type),
      condition_value = VALUES(condition_value),
      reward_euros_cents = VALUES(reward_euros_cents),
      reward_skill = VALUES(reward_skill),
      reward_reputation = VALUES(reward_reputation),
      reward_tickets = VALUES(reward_tickets),
      reward_talent_points = VALUES(reward_talent_points),
      sort_order = VALUES(sort_order)`
  );
  fastify.log.info('Achievements seeded');
}
