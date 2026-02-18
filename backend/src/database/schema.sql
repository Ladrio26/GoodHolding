-- Table users
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table companies (1 ligne par user)
CREATE TABLE IF NOT EXISTS companies (
  user_id INT PRIMARY KEY,
  euros_cents BIGINT NOT NULL DEFAULT 0,
  skill_points BIGINT NOT NULL DEFAULT 0,
  reputation_points BIGINT NOT NULL DEFAULT 0,
  talent_points INT DEFAULT 0,
  last_tick_at_ms BIGINT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_companies_user_id (user_id)
);

-- Types d'employés
CREATE TABLE IF NOT EXISTS employee_types (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key_name VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  hire_cost_cents INT NOT NULL,
  prod_euros_per_sec FLOAT NOT NULL,
  prod_skill_per_sec FLOAT DEFAULT 0,
  prod_reputation_per_sec FLOAT DEFAULT 0,
  INDEX idx_employee_types_key_name (key_name)
);

-- Employés par company
CREATE TABLE IF NOT EXISTS company_employees (
  user_id INT NOT NULL,
  employee_type_id INT NOT NULL,
  qty INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, employee_type_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (employee_type_id) REFERENCES employee_types(id) ON DELETE CASCADE
);

-- Projets
CREATE TABLE IF NOT EXISTS projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key_name VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  duration_sec INT NOT NULL,
  cost_euros_cents INT NOT NULL,
  cost_skill INT DEFAULT 0,
  cost_reputation INT DEFAULT 0,
  bonus_type VARCHAR(50) NOT NULL,
  bonus_value FLOAT NOT NULL
);

-- Projets par company (un seul en cours à la fois, level = nombre de fois terminé)
CREATE TABLE IF NOT EXISTS company_projects (
  user_id INT NOT NULL,
  project_id INT NOT NULL,
  level INT NOT NULL DEFAULT 1,
  started_at_ms BIGINT NULL,
  completed BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (user_id, project_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  INDEX idx_company_projects_user (user_id)
);

-- Talents (spécialisations V2)
CREATE TABLE IF NOT EXISTS talents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key_name VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  cost_points INT NOT NULL,
  bonus_type VARCHAR(50) NOT NULL,
  bonus_value FLOAT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_talents (
  user_id INT NOT NULL,
  talent_id INT NOT NULL,
  PRIMARY KEY (user_id, talent_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (talent_id) REFERENCES talents(id) ON DELETE CASCADE
);

-- Arbre de talents (talent tree)
CREATE TABLE IF NOT EXISTS talent_nodes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key_name VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  branch VARCHAR(50) NOT NULL,
  tier INT NOT NULL,
  position INT NOT NULL,
  bonus_type VARCHAR(50) NOT NULL,
  bonus_value FLOAT NOT NULL
);

CREATE TABLE IF NOT EXISTS talent_node_requirements (
  talent_id INT NOT NULL,
  required_talent_id INT NOT NULL,
  PRIMARY KEY (talent_id, required_talent_id),
  FOREIGN KEY (talent_id) REFERENCES talent_nodes(id) ON DELETE CASCADE,
  FOREIGN KEY (required_talent_id) REFERENCES talent_nodes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS company_talent_nodes (
  user_id INT NOT NULL,
  talent_id INT NOT NULL,
  PRIMARY KEY (user_id, talent_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (talent_id) REFERENCES talent_nodes(id) ON DELETE CASCADE
);

-- Paliers de production → talent points
CREATE TABLE IF NOT EXISTS talent_milestones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  production_required FLOAT NOT NULL,
  talent_points INT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_milestones (
  user_id INT NOT NULL,
  milestone_id INT NOT NULL,
  PRIMARY KEY (user_id, milestone_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (milestone_id) REFERENCES talent_milestones(id) ON DELETE CASCADE
);

-- Paliers production €/s → tickets
CREATE TABLE IF NOT EXISTS ticket_milestones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  production_required FLOAT NOT NULL,
  tickets_reward INT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_ticket_milestones (
  user_id INT NOT NULL,
  milestone_id INT NOT NULL,
  PRIMARY KEY (user_id, milestone_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (milestone_id) REFERENCES ticket_milestones(id) ON DELETE CASCADE
);

-- Holdings (guildes)
CREATE TABLE IF NOT EXISTS holdings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  owner_user_id INT NOT NULL,
  treasury_euros_cents BIGINT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS holding_members (
  user_id INT NOT NULL,
  holding_id INT NOT NULL,
  role VARCHAR(20) DEFAULT 'member',
  contribution_percent INT DEFAULT 0,
  PRIMARY KEY (user_id, holding_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
  INDEX idx_holding_members_holding (holding_id)
);

-- Upgrades achetables par la holding
CREATE TABLE IF NOT EXISTS holding_upgrades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key_name VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  base_cost_cents BIGINT NOT NULL,
  bonus_type VARCHAR(50) NOT NULL,
  bonus_value FLOAT NOT NULL
);

CREATE TABLE IF NOT EXISTS holding_purchased_upgrades (
  holding_id INT NOT NULL,
  upgrade_id INT NOT NULL,
  level INT DEFAULT 0,
  PRIMARY KEY (holding_id, upgrade_id),
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
  FOREIGN KEY (upgrade_id) REFERENCES holding_upgrades(id) ON DELETE CASCADE
);

-- Demandes pour rejoindre une holding
CREATE TABLE IF NOT EXISTS holding_join_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  holding_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user (user_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
);

-- Achievements
CREATE TABLE IF NOT EXISTS achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key_name VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  condition_type VARCHAR(50) NOT NULL,
  condition_value FLOAT NOT NULL,
  reward_euros_cents BIGINT DEFAULT 0,
  reward_skill FLOAT DEFAULT 0,
  reward_reputation FLOAT DEFAULT 0,
  reward_tickets INT DEFAULT 0,
  reward_talent_points INT DEFAULT 0,
  sort_order INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS company_achievements (
  user_id INT NOT NULL,
  achievement_id INT NOT NULL,
  PRIMARY KEY (user_id, achievement_id),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
);

-- Entreprise de holding (1 par holding)
CREATE TABLE IF NOT EXISTS holding_companies (
  holding_id INT PRIMARY KEY,
  last_tick_at_ms BIGINT,
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
);

-- Employés de l'entreprise holding
CREATE TABLE IF NOT EXISTS holding_employees (
  holding_id INT,
  employee_type_id INT,
  qty INT DEFAULT 0,
  PRIMARY KEY (holding_id, employee_type_id),
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
  FOREIGN KEY (employee_type_id) REFERENCES employee_types(id) ON DELETE CASCADE
);

-- Projets de l'entreprise holding
CREATE TABLE IF NOT EXISTS holding_projects (
  holding_id INT,
  project_id INT,
  level INT NOT NULL DEFAULT 0,
  started_at_ms BIGINT NULL,
  completed BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (holding_id, project_id),
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- Bureaux holding (réutilise OFFICE_CONFIG)
CREATE TABLE IF NOT EXISTS holding_office_purchases (
  holding_id INT NOT NULL,
  office_key VARCHAR(50) NOT NULL,
  qty INT NOT NULL DEFAULT 0,
  PRIMARY KEY (holding_id, office_key),
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
);

-- Investissements multi-ressources (sink économique)
CREATE TABLE IF NOT EXISTS holding_investments (
  holding_id INT,
  user_id INT,
  invested_euros_cents BIGINT DEFAULT 0,
  invested_skill DOUBLE DEFAULT 0,
  invested_reputation DOUBLE DEFAULT 0,
  PRIMARY KEY (holding_id, user_id),
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Infrastructures holding (ex: chaise)
CREATE TABLE IF NOT EXISTS holding_infrastructures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key_name VARCHAR(50) UNIQUE,
  name VARCHAR(100),
  cost_euros_cents BIGINT
);

-- Évènements holding (coopératifs)
CREATE TABLE IF NOT EXISTS holding_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  holding_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  difficulty INT NOT NULL DEFAULT 1,
  start_at_ms BIGINT NOT NULL,
  end_at_ms BIGINT NOT NULL,
  visible_until_ms BIGINT NOT NULL,
  active BOOLEAN DEFAULT TRUE,
  completed BOOLEAN DEFAULT FALSE,
  success BOOLEAN DEFAULT FALSE,
  target_euros BIGINT DEFAULT 0,
  target_skill DOUBLE DEFAULT 0,
  target_reputation DOUBLE DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
  INDEX idx_holding_events_holding_active (holding_id, active, completed)
);

CREATE TABLE IF NOT EXISTS holding_event_contributions (
  event_id INT NOT NULL,
  user_id INT NOT NULL,
  euros_cents BIGINT DEFAULT 0,
  skill DOUBLE DEFAULT 0,
  reputation DOUBLE DEFAULT 0,
  PRIMARY KEY (event_id, user_id),
  FOREIGN KEY (event_id) REFERENCES holding_events(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS holding_event_history (
  holding_id INT PRIMARY KEY,
  last_event_day DATE NULL,
  days_without_event INT DEFAULT 0,
  last_spawn_attempt_ms BIGINT NULL,
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
);

-- Bonus permanents holding (succès évènements)
CREATE TABLE IF NOT EXISTS holding_event_bonuses (
  holding_id INT NOT NULL,
  bonus_type VARCHAR(50) NOT NULL,
  value DOUBLE NOT NULL DEFAULT 0,
  PRIMARY KEY (holding_id, bonus_type),
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
);

-- Chat holding (entre membres d'une holding)
CREATE TABLE IF NOT EXISTS holding_chat_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  holding_id INT NOT NULL,
  user_id INT NOT NULL,
  message VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_holding_chat_holding_created (holding_id, created_at DESC)
);

-- Chat global
CREATE TABLE IF NOT EXISTS chat_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  message VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_chat_created (created_at DESC)
);
