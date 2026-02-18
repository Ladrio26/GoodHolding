-- Colonnes users : server_id (informatif), is_admin
-- Le runner gère ER_DUP_FIELDNAME pour éviter erreur si déjà appliqué
ALTER TABLE users ADD COLUMN server_id VARCHAR(20) NULL;
ALTER TABLE users ADD COLUMN is_admin TINYINT(1) DEFAULT 0;
