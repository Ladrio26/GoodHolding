-- Rattrapage : Pensée optimale 24h sur s2 (si projet créé après la première migration)
UPDATE projects SET duration_sec = 86400 WHERE key_name = 'pensee_optimale';
