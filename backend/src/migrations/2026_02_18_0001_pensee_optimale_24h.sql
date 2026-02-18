-- Pensée optimale : durée fixe 24h (86400 s) au lieu de 24 jours
UPDATE projects SET duration_sec = 86400 WHERE key_name = 'pensee_optimale';
