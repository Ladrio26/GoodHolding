-- server_settings : réglages dynamiques par serveur
CREATE TABLE IF NOT EXISTS server_settings (
  `key` VARCHAR(100) PRIMARY KEY,
  `value` TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO server_settings (`key`, `value`) VALUES
  ('production_multiplier', '1'),
  ('project_speed_multiplier', '1'),
  ('event_frequency_multiplier', '1')
ON DUPLICATE KEY UPDATE `key` = `key`;
