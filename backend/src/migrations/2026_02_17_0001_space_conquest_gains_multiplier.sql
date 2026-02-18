-- Ajoute space_conquest_gains_multiplier aux réglages serveur (défaut 0.5 = gains divisés par 2)
INSERT INTO server_settings (`key`, `value`) VALUES
  ('space_conquest_gains_multiplier', '0.5')
ON DUPLICATE KEY UPDATE `key` = `key`;
