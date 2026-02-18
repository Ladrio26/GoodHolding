-- Colonnes additives PvP (aucune suppression)
-- Détection attaque par le défenseur (probabilité au lancement)
ALTER TABLE pvp_attacks ADD COLUMN detected TINYINT NOT NULL DEFAULT 0;
-- Blessure attaquant (30% en cas d'échec, 2h)
ALTER TABLE pvp_stats ADD COLUMN injured_until BIGINT NULL;
