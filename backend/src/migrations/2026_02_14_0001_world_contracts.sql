CREATE TABLE IF NOT EXISTS world_contracts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  reward_type VARCHAR(80) NOT NULL DEFAULT 'GLOBAL_PROD_MULT',
  reward_value DECIMAL(10,4) NOT NULL DEFAULT 0.20,
  start_at BIGINT NOT NULL,
  end_at BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_world_contracts_status_end (status, end_at)
);

CREATE TABLE IF NOT EXISTS world_contract_bids (
  id INT AUTO_INCREMENT PRIMARY KEY,
  contract_id INT NOT NULL,
  user_id INT NOT NULL,
  euros_invested DECIMAL(20,2) NOT NULL DEFAULT 0,
  skills_invested DECIMAL(20,2) NOT NULL DEFAULT 0,
  reputation_invested DECIMAL(20,2) NOT NULL DEFAULT 0,
  score_base DECIMAL(24,4) NOT NULL DEFAULT 0,
  score_effective DECIMAL(24,4) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bids_contract_user (contract_id, user_id),
  INDEX idx_bids_contract_score (contract_id, score_effective DESC),
  FOREIGN KEY (contract_id) REFERENCES world_contracts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS world_contract_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  contract_id INT NOT NULL,
  winner_user_id INT NULL,
  winner_pseudo_snapshot VARCHAR(120) NULL,
  winner_score_effective DECIMAL(24,4) NULL,
  reward_text_snapshot VARCHAR(500) NULL,
  ended_at BIGINT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_results_contract (contract_id),
  FOREIGN KEY (contract_id) REFERENCES world_contracts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS world_contract_player_stats (
  user_id INT PRIMARY KEY,
  wins_count INT NOT NULL DEFAULT 0,
  permanent_malus DECIMAL(5,4) NOT NULL DEFAULT 0,
  next_temp_malus DECIMAL(5,4) NOT NULL DEFAULT 0,
  temp_malus_contract_id INT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS player_buffs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  buff_type VARCHAR(80) NOT NULL DEFAULT 'GLOBAL_PROD_MULT',
  value DECIMAL(10,4) NOT NULL,
  start_at BIGINT NOT NULL,
  end_at BIGINT NOT NULL,
  source VARCHAR(80) NOT NULL DEFAULT 'WORLD_CONTRACT',
  source_ref_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_player_buffs_user_end (user_id, end_at),
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE
);
