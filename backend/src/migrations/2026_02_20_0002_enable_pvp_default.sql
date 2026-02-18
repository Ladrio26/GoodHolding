-- Active le classement PvP par défaut (additif, pas destructif)
INSERT INTO server_settings (`key`, `value`) VALUES ('enable_pvp', '1')
ON DUPLICATE KEY UPDATE `value` = '1';
