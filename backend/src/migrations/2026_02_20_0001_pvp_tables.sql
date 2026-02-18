-- Tables PvP (additif, aucune suppression)
CREATE TABLE IF NOT EXISTS pvp_stats (
  user_id INT PRIMARY KEY,
  pvp_score INT NOT NULL DEFAULT 1000,
  attacks_won INT NOT NULL DEFAULT 0,
  attacks_lost INT NOT NULL DEFAULT 0,
  total_reputation_stolen INT NOT NULL DEFAULT 0,
  total_reputation_lost INT NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pvp_attacks (
  id VARCHAR(36) PRIMARY KEY,
  attacker_id INT NOT NULL,
  defender_id INT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  started_at BIGINT NOT NULL,
  resolve_at BIGINT NOT NULL,
  attack_power_snapshot DECIMAL(24,4) NOT NULL,
  defense_power_snapshot DECIMAL(24,4) NOT NULL,
  attacker_spend INT NOT NULL DEFAULT 0,
  defender_spend INT NOT NULL DEFAULT 0,
  success_probability DECIMAL(10,4) NOT NULL,
  result VARCHAR(20) NULL,
  reputation_stolen INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pvp_attacks_defender (defender_id),
  INDEX idx_pvp_attacks_attacker (attacker_id),
  INDEX idx_pvp_attacks_resolve_at (resolve_at),
  FOREIGN KEY (attacker_id) REFERENCES companies(user_id) ON DELETE CASCADE,
  FOREIGN KEY (defender_id) REFERENCES companies(user_id) ON DELETE CASCADE
);

-- Catégorie projets (cyber) : colonne additive
ALTER TABLE projects ADD COLUMN category VARCHAR(50) NULL;

-- Feature flag PvP (désactivé par défaut)
INSERT INTO server_settings (`key`, `value`) VALUES ('enable_pvp', '0') ON DUPLICATE KEY UPDATE `key` = `key`;
