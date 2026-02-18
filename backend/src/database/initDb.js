import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function initDb(fastify, options = {}) {
  const { serverId = 's1' } = options;
  const schemaPath = join(__dirname, 'schema.sql');
  const sql = await readFile(schemaPath, 'utf-8');
  const statements = sql
    .split(/;\s*\n/)
    .map((s) =>
      s
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter((s) => s.length > 0 && s.includes('CREATE'));

  for (const statement of statements) {
    await fastify.mysql.query(statement + ';');
  }

  await fastify.mysql.query(`
    CREATE TABLE IF NOT EXISTS server_settings (
      \`key\` VARCHAR(100) PRIMARY KEY,
      \`value\` TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await fastify.mysql.query(`
    INSERT INTO server_settings (\`key\`, \`value\`) VALUES
      ('production_multiplier', '1'),
      ('project_speed_multiplier', '1'),
      ('event_frequency_multiplier', '1'),
      ('space_conquest_gains_multiplier', '0.5')
    ON DUPLICATE KEY UPDATE \`key\` = \`key\`
  `);

  await fastify.mysql.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(255) PRIMARY KEY,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      checksum VARCHAR(64) NOT NULL
    )
  `);

  await fastify.mysql.query(`
    CREATE TABLE IF NOT EXISTS server_meta (
      server_id VARCHAR(20) PRIMARY KEY,
      server_uuid CHAR(36) NOT NULL
    )
  `);
  await fastify.mysql.query(
    'INSERT IGNORE INTO server_meta (server_id, server_uuid) VALUES (?, UUID())',
    [serverId]
  );

  try {
    await fastify.mysql.query(
      'ALTER TABLE employee_types ADD COLUMN prod_skill_per_sec FLOAT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE employee_types ADD COLUMN prod_reputation_per_sec FLOAT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN talent_points INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holdings ADD COLUMN treasury_euros_cents BIGINT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holdings ADD COLUMN last_passive_tick_ms BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_members ADD COLUMN contribution_percent INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN tickets INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN last_ticket_at_ms BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN last_daily_reward_ms BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN total_spins INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN total_euros_spent_cents BIGINT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN total_skill_spent BIGINT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE users ADD COLUMN pseudo VARCHAR(80) NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE users ADD COLUMN server_id VARCHAR(20) NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE users ADD COLUMN is_admin TINYINT(1) DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE users ADD COLUMN banned_at DATETIME NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  await fastify.mysql.query(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT NOT NULL,
      token_hash CHAR(64) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expires_at TIMESTAMP NOT NULL,
      revoked_at TIMESTAMP NULL,
      user_agent VARCHAR(500) NULL,
      ip VARCHAR(45) NULL,
      INDEX idx_user_id (user_id),
      UNIQUE KEY uk_token_hash (token_hash)
    )
  `);
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN small_offices INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN medium_offices INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN large_offices INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN salle_pause_offices INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN cafeteria_offices INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN open_space_offices INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE projects ADD COLUMN description VARCHAR(255) NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE company_projects ADD COLUMN level INT NOT NULL DEFAULT 1'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE projects ADD COLUMN cost_skill INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE projects ADD COLUMN cost_reputation INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN reputation_accumulator DOUBLE DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN last_ticket_regen_at_ms BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE achievements ADD COLUMN reward_talent_points INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE achievements ADD COLUMN sort_order INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN talent_reset_count INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  // Tables arbre de talents (pour DB existantes sans schema à jour)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS talent_nodes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        key_name VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        branch VARCHAR(50) NOT NULL,
        tier INT NOT NULL,
        position INT NOT NULL,
        bonus_type VARCHAR(50) NOT NULL,
        bonus_value FLOAT NOT NULL
      )`
    );
  } catch (e) {
    if (e.code !== 'ER_TABLE_EXISTS_ERROR') throw e;
  }
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS talent_node_requirements (
        talent_id INT NOT NULL,
        required_talent_id INT NOT NULL,
        PRIMARY KEY (talent_id, required_talent_id),
        FOREIGN KEY (talent_id) REFERENCES talent_nodes(id) ON DELETE CASCADE,
        FOREIGN KEY (required_talent_id) REFERENCES talent_nodes(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    if (e.code !== 'ER_TABLE_EXISTS_ERROR' && e.errno !== 1215) throw e;
  }
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS company_talent_nodes (
        user_id INT NOT NULL,
        talent_id INT NOT NULL,
        PRIMARY KEY (user_id, talent_id),
        FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
        FOREIGN KEY (talent_id) REFERENCES talent_nodes(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    if (e.code !== 'ER_TABLE_EXISTS_ERROR' && e.errno !== 1215) throw e;
  }

  // Mise à jour du coût des upgrades de holding : 10 000 € (au lieu de 1 000 000 €)
  try {
    await fastify.mysql.query(
      "UPDATE holding_upgrades SET base_cost_cents = 1000000 WHERE base_cost_cents = 100000000"
    );
  } catch (e) {
    // ignorer si table vide ou colonne absente
  }

  // Suppression de l'upgrade "Gain talent"
  try {
    await fastify.mysql.query(
      "DELETE FROM holding_purchased_upgrades WHERE upgrade_id IN (SELECT id FROM holding_upgrades WHERE key_name = 'talent_gain')"
    );
    await fastify.mysql.query(
      "DELETE FROM holding_upgrades WHERE key_name = 'talent_gain'"
    );
  } catch (e) {
    // ignorer si tables absentes
  }

  // --- Entreprise de Holding + Investissements ---
  for (const stmt of [
    `CREATE TABLE IF NOT EXISTS holding_companies (
      holding_id INT PRIMARY KEY,
      last_tick_at_ms BIGINT,
      FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS holding_employees (
      holding_id INT,
      employee_type_id INT,
      qty INT DEFAULT 0,
      PRIMARY KEY (holding_id, employee_type_id),
      FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
      FOREIGN KEY (employee_type_id) REFERENCES employee_types(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS holding_projects (
      holding_id INT,
      project_id INT,
      level INT NOT NULL DEFAULT 0,
      started_at_ms BIGINT NULL,
      completed BOOLEAN DEFAULT FALSE,
      PRIMARY KEY (holding_id, project_id),
      FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS holding_investments (
      holding_id INT,
      user_id INT,
      invested_euros_cents BIGINT DEFAULT 0,
      invested_skill DOUBLE DEFAULT 0,
      invested_reputation DOUBLE DEFAULT 0,
      PRIMARY KEY (holding_id, user_id),
      FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS holding_infrastructures (
      id INT AUTO_INCREMENT PRIMARY KEY,
      key_name VARCHAR(50) UNIQUE,
      name VARCHAR(100),
      cost_euros_cents BIGINT
    )`,
  ]) {
    try {
      await fastify.mysql.query(stmt);
    } catch (e) {
      if (e.code !== 'ER_TABLE_EXISTS_ERROR' && e.errno !== 1215) fastify.log.warn(e, 'Create holding table');
    }
  }
  // Migration : toutes les holdings existantes obtiennent leur entreprise
  try {
    await fastify.mysql.query(
      `INSERT IGNORE INTO holding_companies (holding_id, last_tick_at_ms)
       SELECT id, UNIX_TIMESTAMP() * 1000 FROM holdings`
    );
  } catch (e) {
    // ignorer si table absente
  }
  // Seed : infrastructures holding (catalogue)
  try {
    await fastify.mysql.query(
      `INSERT IGNORE INTO holding_infrastructures (key_name, name, cost_euros_cents)
       VALUES
       ('office_chair', 'Chaise de bureau', 100000),
       ('pen', 'Stylos', 1000),
       ('coffee_machine', 'Machines à café', 30000),
       ('green_plant', 'Plantes vertes', 5000),
       ('cactus', 'Cactus', 5000),
       ('poster_johnny', 'Poster de Johnny Halliday', 2500)`
    );
  } catch (e) {
    // ignorer
  }

  // holding_infrastructures : colonne cost_skill pour coûts en compétences
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_infrastructures ADD COLUMN cost_skill INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_infrastructures cost_skill');
  }

  // Seed : infrastructures avec coût € et/ou compétences
  try {
    await fastify.mysql.query(
      `INSERT IGNORE INTO holding_infrastructures (key_name, name, cost_euros_cents, cost_skill)
       VALUES
       ('mur_porteur', 'Mur porteur', 1000000, 1000),
       ('climatisation', 'Climatisation', 1000000, 0),
       ('spa', 'SPA', 5000000, 10000),
       ('salle_cinema', 'Salle de cinéma', 10000000, 0),
       ('restaurant_gastro', 'Restaurant Gastronomique', 25000000, 0),
       ('piscine_olympique', 'Piscine Olympique', 100000000, 100000)`
    );
  } catch (e) {
    // ignorer
  }

  // Achats par holding (compteur par type d'infrastructure)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_infrastructure_purchases (
        holding_id INT NOT NULL,
        infrastructure_key_name VARCHAR(50) NOT NULL,
        qty INT NOT NULL DEFAULT 0,
        PRIMARY KEY (holding_id, infrastructure_key_name),
        FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    if (e.code !== 'ER_TABLE_EXISTS_ERROR') fastify.log.warn(e, 'holding_infrastructure_purchases');
  }

  // holding_projects : colonne level pour bonus projets
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_projects ADD COLUMN level INT NOT NULL DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_projects level');
  }
  // holding_projects : qui a lancé le projet et coûts (pour annulation)
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_projects ADD COLUMN started_by_user_id INT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_projects started_by_user_id');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_projects ADD COLUMN cost_euros_cents BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_projects cost_euros_cents');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_projects ADD COLUMN cost_skill BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_projects cost_skill');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_projects ADD COLUMN cost_reputation BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_projects cost_reputation');
  }

  // holding_office_purchases : bureaux holding (réutilise OFFICE_CONFIG)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_office_purchases (
        holding_id INT NOT NULL,
        office_key VARCHAR(50) NOT NULL,
        qty INT NOT NULL DEFAULT 0,
        PRIMARY KEY (holding_id, office_key),
        FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    if (e.code !== 'ER_TABLE_EXISTS_ERROR') fastify.log.warn(e, 'holding_office_purchases');
  }

  // Table chat (pour DB existantes sans schema à jour)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS chat_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        message VARCHAR(500) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_chat_created (created_at DESC)
      )`
    );
  } catch (e) {
    // ignorer si erreur (ex. table déjà existante)
  }

  // Tables évènements holding
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_events (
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
      )`
    );
  } catch (e) {}
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_event_contributions (
        event_id INT NOT NULL,
        user_id INT NOT NULL,
        euros_cents BIGINT DEFAULT 0,
        skill DOUBLE DEFAULT 0,
        reputation DOUBLE DEFAULT 0,
        PRIMARY KEY (event_id, user_id),
        FOREIGN KEY (event_id) REFERENCES holding_events(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {}
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_event_rewards (
        event_id INT NOT NULL,
        user_id INT NOT NULL,
        euros_cents BIGINT DEFAULT 0,
        skill DOUBLE DEFAULT 0,
        reputation DOUBLE DEFAULT 0,
        PRIMARY KEY (event_id, user_id),
        FOREIGN KEY (event_id) REFERENCES holding_events(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {}
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_event_history (
        holding_id INT PRIMARY KEY,
        last_event_day DATE NULL,
        days_without_event INT DEFAULT 0,
        FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {}
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_event_bonuses (
        holding_id INT NOT NULL,
        bonus_type VARCHAR(50) NOT NULL,
        value DOUBLE NOT NULL DEFAULT 0,
        PRIMARY KEY (holding_id, bonus_type),
        FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {}
  // Initialiser holding_event_history pour holdings existantes
  try {
    await fastify.mysql.query(
      `INSERT IGNORE INTO holding_event_history (holding_id, last_event_day, days_without_event)
       SELECT id, NULL, 0 FROM holdings`
    );
  } catch (e) {}

  // Table chat holding (messages entre membres d'une holding)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_chat_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        holding_id INT NOT NULL,
        user_id INT NOT NULL,
        message VARCHAR(500) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_holding_chat_holding_created (holding_id, created_at DESC)
      )`
    );
  } catch (e) {
    // ignorer si erreur
  }

  // Table marché (offres d'échange euros ↔ compétences)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS market_offers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        seller_user_id INT NOT NULL,
        offer_type ENUM('sell_euros','sell_skill') NOT NULL,
        amount_euros_cents BIGINT DEFAULT 0,
        amount_skill FLOAT DEFAULT 0,
        price_euros_cents BIGINT DEFAULT 0,
        price_skill FLOAT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_market_created (created_at),
        INDEX idx_market_type (offer_type),
        FOREIGN KEY (seller_user_id) REFERENCES companies(user_id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    // ignorer si erreur (ex. table déjà existante)
  }

  // Historique des transactions marché (achats/ventes réalisés)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS market_transactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        buyer_user_id INT NOT NULL,
        seller_user_id INT NOT NULL,
        offer_type ENUM('sell_euros','sell_skill') NOT NULL,
        amount_euros_cents BIGINT DEFAULT 0,
        amount_skill FLOAT DEFAULT 0,
        price_euros_cents BIGINT DEFAULT 0,
        price_skill FLOAT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_mt_buyer (buyer_user_id, created_at),
        INDEX idx_mt_seller (seller_user_id, created_at)
      )`
    );
  } catch (e) {
    // ignorer si erreur
  }

  // Objectifs terminés mais non récupérés (avant clic sur "Valider")
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS company_achievement_pending (
        user_id INT NOT NULL,
        achievement_id INT NOT NULL,
        PRIMARY KEY (user_id, achievement_id),
        FOREIGN KEY (user_id) REFERENCES companies(user_id) ON DELETE CASCADE,
        FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    // ignorer si erreur (ex. table déjà existante)
  }

  // --- Multi-entreprises : companies_owned + migration employés ---
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS companies_owned (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        profitability_multiplier FLOAT NOT NULL DEFAULT 1.0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        small_offices INT NOT NULL DEFAULT 0,
        medium_offices INT NOT NULL DEFAULT 0,
        large_offices INT NOT NULL DEFAULT 0,
        salle_pause_offices INT NOT NULL DEFAULT 0,
        cafeteria_offices INT NOT NULL DEFAULT 0,
        open_space_offices INT NOT NULL DEFAULT 0,
        INDEX idx_companies_owned_user (user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    if (e.code !== 'ER_TABLE_EXISTS_ERROR' && e.errno !== 1215) throw e;
  }
  // Colonnes bureaux sur companies_owned (si table créée sans)
  for (const col of ['small_offices', 'medium_offices', 'large_offices', 'salle_pause_offices', 'cafeteria_offices', 'open_space_offices']) {
    try {
      await fastify.mysql.query(
        `ALTER TABLE companies_owned ADD COLUMN ${col} INT NOT NULL DEFAULT 0`
      );
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
    }
  }
  // Première entreprise par joueur (ceux qui ont une row companies)
  try {
    await fastify.mysql.query(
      `INSERT INTO companies_owned (user_id, name, profitability_multiplier, small_offices, medium_offices, large_offices, salle_pause_offices, cafeteria_offices, open_space_offices)
       SELECT c.user_id, 'Entreprise principale', 1.0,
              COALESCE(c.small_offices, 0), COALESCE(c.medium_offices, 0), COALESCE(c.large_offices, 0),
              COALESCE(c.salle_pause_offices, 0), COALESCE(c.cafeteria_offices, 0), COALESCE(c.open_space_offices, 0)
       FROM companies c
       WHERE NOT EXISTS (SELECT 1 FROM companies_owned co WHERE co.user_id = c.user_id)`
    );
  } catch (e) {
    // ignorer si doublon ou colonnes manquantes
  }
  // company_employees : ajout company_id
  try {
    await fastify.mysql.query(
      'ALTER TABLE company_employees ADD COLUMN company_id INT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
  // Remplir company_id depuis la première entreprise du joueur
  try {
    await fastify.mysql.query(
      `UPDATE company_employees ce
       INNER JOIN (SELECT user_id, MIN(id) AS id FROM companies_owned GROUP BY user_id) co ON co.user_id = ce.user_id
       SET ce.company_id = co.id
       WHERE ce.company_id IS NULL`
    );
  } catch (e) {
    // ignorer si colonne user_id déjà supprimée
  }
  // Rendre company_id obligatoire puis supprimer user_id (migration one-shot)
  try {
    const [rows] = await fastify.mysql.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'company_employees' AND COLUMN_NAME = 'user_id'"
    );
    if (rows && rows.length > 0) {
      await fastify.mysql.query('ALTER TABLE company_employees MODIFY company_id INT NOT NULL');
      const [fks] = await fastify.mysql.query(
        "SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'company_employees' AND COLUMN_NAME = 'user_id' AND REFERENCED_TABLE_NAME IS NOT NULL"
      );
      for (const fk of fks || []) {
        await fastify.mysql.query(`ALTER TABLE company_employees DROP FOREIGN KEY ${fk.CONSTRAINT_NAME}`);
      }
      await fastify.mysql.query('ALTER TABLE company_employees DROP PRIMARY KEY');
      await fastify.mysql.query('ALTER TABLE company_employees DROP COLUMN user_id');
      await fastify.mysql.query('ALTER TABLE company_employees ADD PRIMARY KEY (company_id, employee_type_id)');
      await fastify.mysql.query(
        'ALTER TABLE company_employees ADD CONSTRAINT fk_company_employees_company FOREIGN KEY (company_id) REFERENCES companies_owned(id) ON DELETE CASCADE'
      );
    }
  } catch (e) {
    if (e.code !== 'ER_CANT_DROP_FIELD' && e.code !== 'ER_DUP_KEYNAME' && e.errno !== 1215) fastify.log.warn(e, 'Migration company_employees');
  }

  // Web Push : table push_subscriptions
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS push_subscriptions (
        user_id INT NOT NULL,
        endpoint VARCHAR(512) NOT NULL,
        p256dh VARCHAR(255) NOT NULL,
        auth VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, endpoint),
        INDEX idx_push_sub_user (user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    fastify.log.warn(e, 'Create push_subscriptions');
  }

  // Companies : colonnes pour anti-spam notifications
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN last_notified_tickets INT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'companies last_notified_tickets');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN last_notified_holding_event_id BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'companies last_notified_holding_event_id');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE companies ADD COLUMN last_notified_news_id BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'companies last_notified_news_id');
  }

  // holding_events : colonne notified (éviter doublons push)
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_events ADD COLUMN notified TINYINT DEFAULT 0'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_events notified');
  }

  // holding_event_history : une tentative de spawn max par tranche de 24h
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_event_history ADD COLUMN last_spawn_attempt_ms BIGINT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_event_history last_spawn_attempt_ms');
  }

  // Garde-fou spawn 18h : une seule exécution du spawn quotidien par jour (toutes holdings), même avec plusieurs instances
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_spawn_18h_done (
        spawn_date_paris VARCHAR(10) PRIMARY KEY,
        executed_at_ms BIGINT NOT NULL
      )`
    );
  } catch (e) {
    fastify.log.warn(e, 'Create holding_spawn_18h_done table');
  }

  // Table news (pour publish admin + push)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS news (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        body TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_news_created (created_at DESC)
      )`
    );
  } catch (e) {
    fastify.log.warn(e, 'Create news table');
  }

  // Rôles personnalisés holding (Bras droit + rôles créés par le propriétaire)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS holding_roles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        holding_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        can_manage_join_requests TINYINT(1) NOT NULL DEFAULT 0,
        can_buy_upgrades TINYINT(1) NOT NULL DEFAULT 0,
        can_exclude_member TINYINT(1) NOT NULL DEFAULT 0,
        can_change_roles TINYINT(1) NOT NULL DEFAULT 0,
        can_create_roles TINYINT(1) NOT NULL DEFAULT 0,
        is_bras_droit TINYINT(1) NOT NULL DEFAULT 0,
        FOREIGN KEY (holding_id) REFERENCES holdings(id) ON DELETE CASCADE,
        INDEX idx_holding_roles_holding (holding_id)
      )`
    );
  } catch (e) {
    if (e.code !== 'ER_TABLE_EXISTS_ERROR') fastify.log.warn(e, 'holding_roles');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_members ADD COLUMN role_id INT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_members role_id');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_members ADD COLUMN joined_at TIMESTAMP NULL DEFAULT NULL'
    );
    await fastify.mysql.query(
      'UPDATE holding_members SET joined_at = CURRENT_TIMESTAMP WHERE joined_at IS NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_members joined_at');
  }
  try {
    await fastify.mysql.query(
      'ALTER TABLE holding_members ADD COLUMN left_at TIMESTAMP NULL DEFAULT NULL'
    );
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') fastify.log.warn(e, 'holding_members left_at');
  }
  // Migration : créer le rôle "Bras droit" pour chaque holding et l'assigner aux non-owners.
  // On ne supprime ni ne modifie aucune colonne existante de holding_members (role, contribution_percent
  // restent inchangés). On ajoute uniquement role_id. Le rôle "Bras droit" reçoit par défaut les
  // mêmes droits que l'ancien rôle "admin" (demandes + upgrades) pour préserver le comportement.
  try {
    const [holdings] = await fastify.mysql.query('SELECT id FROM holdings');
    for (const h of holdings || []) {
      const [existing] = await fastify.mysql.query(
        'SELECT id FROM holding_roles WHERE holding_id = ? AND is_bras_droit = 1 LIMIT 1',
        [h.id]
      );
      let roleId = existing?.[0]?.id;
      if (!roleId) {
        await fastify.mysql.query(
          'UPDATE holding_roles SET is_bras_droit = 0 WHERE holding_id = ?',
          [h.id]
        );
        const [ins] = await fastify.mysql.query(
          `INSERT INTO holding_roles (
            holding_id, name, is_bras_droit,
            can_manage_join_requests, can_buy_upgrades, can_exclude_member, can_change_roles, can_create_roles
          ) VALUES (?, 'Bras droit', 1, 1, 1, 0, 0, 0)`,
          [h.id]
        );
        roleId = ins.insertId;
      }
      // Attribue le rôle Bras droit uniquement aux membres qui n'ont pas encore de role_id
      // (première migration ou nouveau membre avant fix). Ne jamais écraser un role_id existant.
      await fastify.mysql.query(
        `UPDATE holding_members SET role_id = ? WHERE holding_id = ? AND role != 'owner' AND role_id IS NULL`,
        [roleId, h.id]
      );
    }
  } catch (e) {
    fastify.log.warn(e, 'holding_roles migration');
  }

  // Migration : initialiser la rentabilité des entreprises existantes (principale 100 %, première non principale 80 %, autres 100 %)
  try {
    const [users] = await fastify.mysql.query(
      'SELECT DISTINCT user_id FROM companies_owned'
    );
    for (const row of users || []) {
      const userId = row.user_id;
      const [companies] = await fastify.mysql.query(
        'SELECT id, profitability_multiplier FROM companies_owned WHERE user_id = ? ORDER BY id ASC',
        [userId]
      );
      const n = companies?.length ?? 0;
      if (n === 0) continue;
      const updates = [];
      if (n === 1) {
        updates.push({ id: companies[0].id, mult: 1.0 });
      } else if (n === 2) {
        updates.push({ id: companies[0].id, mult: 1.0 });
        updates.push({ id: companies[1].id, mult: 0.8 });
      } else {
        for (let i = 0; i < n - 2; i++) {
          updates.push({ id: companies[i].id, mult: 1.0 });
        }
        updates.push({ id: companies[n - 2].id, mult: 0.8 });
        updates.push({ id: companies[n - 1].id, mult: 0.7 });
      }
      for (const u of updates) {
        await fastify.mysql.query(
          'UPDATE companies_owned SET profitability_multiplier = ? WHERE id = ?',
          [u.mult, u.id]
        );
      }
    }
  } catch (e) {
    fastify.log.warn(e, 'rentability migration');
  }

  // Conquête Spatiale : tables rockets, astronauts, space_events, missions, mission_astronauts
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS space_events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        outcome ENUM('intact','damaged','catastrophe') NOT NULL,
        title VARCHAR(120) NOT NULL,
        description TEXT,
        sort_order INT DEFAULT 0,
        INDEX idx_space_events_outcome (outcome)
      )`
    );
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS rockets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        owner_id INT NOT NULL,
        name VARCHAR(100) NOT NULL DEFAULT 'Fusée',
        upgrade_level INT NOT NULL DEFAULT 1,
        euro_spent_total BIGINT NOT NULL DEFAULT 0,
        status ENUM('available','in_mission','destroyed') NOT NULL DEFAULT 'available',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES companies(user_id) ON DELETE CASCADE,
        INDEX idx_rockets_owner (owner_id),
        INDEX idx_rockets_status (status)
      )`
    );
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS astronauts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        owner_id INT NOT NULL,
        name VARCHAR(80) NULL,
        status ENUM('alive','assigned','dead','missing') NOT NULL DEFAULT 'alive',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES companies(user_id) ON DELETE CASCADE,
        INDEX idx_astronauts_owner (owner_id),
        INDEX idx_astronauts_status (owner_id, status)
      )`
    );
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS missions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        owner_id INT NOT NULL,
        rocket_id INT NOT NULL,
        duration_hours INT NOT NULL,
        astronauts_sent INT NOT NULL DEFAULT 0,
        start_at BIGINT NOT NULL,
        end_at BIGINT NOT NULL,
        status ENUM('active','resolved') NOT NULL DEFAULT 'active',
        outcome ENUM('intact','damaged','catastrophe') NULL,
        event_id INT NULL,
        event_title VARCHAR(120) NULL,
        event_description TEXT NULL,
        rocket_level_depart INT NULL,
        rocket_level_return INT NULL,
        rocket_value_depart BIGINT NULL,
        rocket_value_return BIGINT NULL,
        astronauts_lost INT DEFAULT 0,
        astronauts_returned INT DEFAULT 0,
        reward_eur BIGINT DEFAULT 0,
        reward_comp BIGINT DEFAULT 0,
        reward_rep BIGINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES companies(user_id) ON DELETE CASCADE,
        FOREIGN KEY (rocket_id) REFERENCES rockets(id) ON DELETE CASCADE,
        FOREIGN KEY (event_id) REFERENCES space_events(id) ON DELETE SET NULL,
        INDEX idx_missions_owner (owner_id),
        INDEX idx_missions_end_status (end_at, status)
      )`
    );
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS mission_astronauts (
        mission_id INT NOT NULL,
        astronaut_id INT NOT NULL,
        PRIMARY KEY (mission_id, astronaut_id),
        FOREIGN KEY (mission_id) REFERENCES missions(id) ON DELETE CASCADE,
        FOREIGN KEY (astronaut_id) REFERENCES astronauts(id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    fastify.log.warn(e, 'conquete_spatiale tables');
  }

  // Rework Conquête Spatiale V2 : nouvelles tables et colonnes (non destructif)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS space_daily_zones (
        date_key VARCHAR(10) PRIMARY KEY,
        zones_json LONGTEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    );
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS space_shop_state (
        owner_id INT PRIMARY KEY,
        refresh_at BIGINT NOT NULL DEFAULT 0,
        cost_multiplier DOUBLE NOT NULL DEFAULT 1,
        offers_json LONGTEXT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES companies(user_id) ON DELETE CASCADE
      )`
    );
  } catch (e) {
    fastify.log.warn(e, 'space_daily_zones / space_shop_state');
  }

  try {
    await fastify.mysql.query(
      `ALTER TABLE astronauts ADD COLUMN rarity VARCHAR(20) NOT NULL DEFAULT 'common'`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'astronauts rarity');
  }
  try {
    await fastify.mysql.query(
      `ALTER TABLE astronauts ADD COLUMN perk_id VARCHAR(64) NULL`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'astronauts perk_id');
  }
  try {
    await fastify.mysql.query(
      `ALTER TABLE astronauts ADD COLUMN flaw_id VARCHAR(64) NULL`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'astronauts flaw_id');
  }

  try {
    await fastify.mysql.query(
      `ALTER TABLE missions ADD COLUMN zone_id VARCHAR(32) NULL`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'missions zone_id');
  }
  try {
    await fastify.mysql.query(
      `ALTER TABLE missions ADD COLUMN wheel_tickets_rewarded INT NOT NULL DEFAULT 0`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'missions wheel_tickets_rewarded');
  }
  try {
    await fastify.mysql.query(
      `ALTER TABLE missions ADD COLUMN details_json JSON NULL`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'missions details_json');
  }
  try {
    await fastify.mysql.query(
      `ALTER TABLE missions MODIFY COLUMN outcome ENUM('intact','damaged','catastrophe','lost') NULL`
    );
  } catch (e) {
    fastify.log.warn(e, 'missions outcome enum');
  }
  try {
    await fastify.mysql.query(
      `ALTER TABLE missions ADD COLUMN popup_id VARCHAR(64) NULL`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'missions popup_id');
  }
  try {
    await fastify.mysql.query(
      `ALTER TABLE missions ADD COLUMN popup_text VARCHAR(500) NULL`
    );
  } catch (e) {
    if (!String(e.message || e).includes('Duplicate column')) fastify.log.warn(e, 'missions popup_text');
  }

  // Migration : astronautes existants sans traits → common + perk déterministe
  try {
    const [astros] = await fastify.mysql.query(
      'SELECT id, owner_id FROM astronauts WHERE perk_id IS NULL OR perk_id = ""'
    );
    const commonPerkIds = ['ingenieur', 'collecteur', 'mediatique', 'technicien', 'prudent', 'operateur_efficace'];
    for (const a of astros || []) {
      const seed = (a.owner_id * 10000 + a.id) % 100000;
      const idx = seed % commonPerkIds.length;
      const perkId = commonPerkIds[idx];
      await fastify.mysql.query(
        'UPDATE astronauts SET rarity = ?, perk_id = ?, flaw_id = COALESCE(flaw_id, NULL) WHERE id = ?',
        ['common', perkId, a.id]
      );
    }
  } catch (e) {
    fastify.log.warn(e, 'astronauts backfill traits');
  }

  // Dons entre joueurs
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS donations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        donor_id INT NOT NULL,
        receiver_id INT NOT NULL,
        amount_euro BIGINT NOT NULL DEFAULT 0,
        amount_comp BIGINT NOT NULL DEFAULT 0,
        amount_rep BIGINT NOT NULL DEFAULT 0,
        amount_euro_received BIGINT NOT NULL DEFAULT 0,
        amount_comp_received BIGINT NOT NULL DEFAULT 0,
        amount_rep_received BIGINT NOT NULL DEFAULT 0,
        tax_euro BIGINT NOT NULL DEFAULT 0,
        tax_comp BIGINT NOT NULL DEFAULT 0,
        tax_rep BIGINT NOT NULL DEFAULT 0,
        created_at BIGINT NOT NULL,
        FOREIGN KEY (donor_id) REFERENCES companies(user_id) ON DELETE CASCADE,
        FOREIGN KEY (receiver_id) REFERENCES companies(user_id) ON DELETE CASCADE,
        INDEX idx_donations_donor (donor_id),
        INDEX idx_donations_receiver (receiver_id),
        INDEX idx_donations_created (created_at),
        INDEX idx_donations_donor_receiver_time (donor_id, receiver_id, created_at)
      )`
    );
  } catch (e) {
    fastify.log.warn(e, 'donations table');
  }

  // Migration : nerf bonus projets (descriptions et bonus_value)
  try {
    await fastify.mysql.query(
      `UPDATE projects SET description = 'Réduit de 2% les coûts actuels d''embauche de tous les employés', bonus_value = 0.02 WHERE key_name = 'recrutement_optimise'`
    );
    await fastify.mysql.query(
      `UPDATE projects SET description = 'Augmente de 1% la production globale', bonus_value = 0.01 WHERE key_name = 'formation_interne'`
    );
    await fastify.mysql.query(
      `UPDATE projects SET description = 'Augmente de 2% la production globale de réputation', bonus_value = 0.02 WHERE key_name = 'marketing_digital'`
    );
    await fastify.mysql.query(
      `UPDATE projects SET description = 'Augmente la production totale des commerciaux de 1%', bonus_value = 0.01 WHERE key_name = 'seminaire_commercial'`
    );
    await fastify.mysql.query(
      `UPDATE projects SET description = 'Augmente la production totale des ingénieurs de 1%', bonus_value = 0.01 WHERE key_name = 'seminaire_ingenieur'`
    );
  } catch (e) {
    fastify.log.warn(e, 'projects nerf migration');
  }

  // Table pour ne faire les migrations one-shot qu'une seule fois (éviter de perdre fusées/astronautes à chaque redémarrage)
  try {
    await fastify.mysql.query(
      `CREATE TABLE IF NOT EXISTS _applied_migrations (
        name VARCHAR(128) PRIMARY KEY,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    );
    // Marquer les deux migrations destructives comme déjà appliquées pour ne plus jamais les relancer
    await fastify.mysql.query(
      "INSERT IGNORE INTO _applied_migrations (name) VALUES ('rockets_reset_one_shot'), ('astronauts_reset_one_shot')"
    );
  } catch (e) {
    fastify.log.warn(e, '_applied_migrations create');
  }

  // Migration one-shot : supprimer toutes les fusées, rembourser les euros (NE S'EXÉCUTE QU'UNE FOIS)
  try {
    const [rows] = await fastify.mysql.query(
      "SELECT 1 AS done FROM _applied_migrations WHERE name = 'rockets_reset_one_shot' LIMIT 1"
    );
    if (!rows || rows.length === 0) {
      const [rows] = await fastify.mysql.query(
        'SELECT owner_id, SUM(COALESCE(euro_spent_total, 0)) AS total_cents FROM rockets GROUP BY owner_id'
      );
      for (const row of rows || []) {
        const ownerId = row.owner_id;
        const totalCents = Number(row.total_cents ?? 0);
        if (totalCents <= 0) continue;
        await fastify.mysql.query(
          `UPDATE companies SET
            euros_cents = euros_cents + ?,
            total_euros_spent_cents = GREATEST(0, COALESCE(total_euros_spent_cents, 0) - ?)
           WHERE user_id = ?`,
          [totalCents, totalCents, ownerId]
        );
      }
      await fastify.mysql.query("UPDATE astronauts SET status = 'alive' WHERE status = 'assigned'");
      await fastify.mysql.query('DELETE FROM rockets');
      await fastify.mysql.query("INSERT IGNORE INTO _applied_migrations (name) VALUES ('rockets_reset_one_shot')");
    }
  } catch (e) {
    fastify.log.warn(e, 'rockets reset migration');
  }

  // Migration one-shot : supprimer tous les astronautes, rembourser compétences (NE S'EXÉCUTE QU'UNE FOIS)
  try {
    const [astroRowsCheck] = await fastify.mysql.query(
      "SELECT 1 AS done FROM _applied_migrations WHERE name = 'astronauts_reset_one_shot' LIMIT 1"
    );
    if (!astroRowsCheck || astroRowsCheck.length === 0) {
      const [astroRows] = await fastify.mysql.query(
        'SELECT owner_id, COUNT(*) AS cnt FROM astronauts GROUP BY owner_id'
      );
      for (const row of astroRows || []) {
        const ownerId = row.owner_id;
        const n = Number(row.cnt ?? 0);
        if (n <= 0) continue;
        const refund = 10000 * (Math.pow(2, n) - 1);
        await fastify.mysql.query(
          `UPDATE companies SET
            skill_points = COALESCE(skill_points, 0) + ?,
            total_skill_spent = GREATEST(0, COALESCE(total_skill_spent, 0) - ?)
           WHERE user_id = ?`,
          [refund, refund, ownerId]
        );
      }
      await fastify.mysql.query('DELETE FROM astronauts');
      await fastify.mysql.query("INSERT IGNORE INTO _applied_migrations (name) VALUES ('astronauts_reset_one_shot')");
    }
  } catch (e) {
    fastify.log.warn(e, 'astronauts reset migration');
  }

  // Migration one-shot : chercheurs uniquement sur entreprise principale — supprimer des secondaires, rembourser, retirer score
  try {
    const [check] = await fastify.mysql.query(
      "SELECT 1 AS done FROM _applied_migrations WHERE name = 'researchers_main_company_only' LIMIT 1"
    );
    if (!check || check.length === 0) {
      const [[researcherType]] = await fastify.mysql.query(
        "SELECT id FROM employee_types WHERE key_name = 'researcher' LIMIT 1"
      );
      if (researcherType?.id) {
        const researcherTypeId = researcherType.id;
        const [secondaryRows] = await fastify.mysql.query(
          `SELECT co.id AS company_id, co.user_id, COALESCE(ce.qty, 0) AS qty
           FROM companies_owned co
           LEFT JOIN company_employees ce ON ce.company_id = co.id AND ce.employee_type_id = ?
           WHERE co.id NOT IN (SELECT * FROM (SELECT MIN(id) FROM companies_owned GROUP BY user_id) AS t)
           AND COALESCE(ce.qty, 0) > 0`,
          [researcherTypeId]
        );
        for (const row of secondaryRows || []) {
          const companyId = row.company_id;
          const userId = row.user_id;
          const qty = Number(row.qty ?? 0);
          if (qty <= 0) continue;
          const totalEurosCents = 100000 * (Math.pow(2, qty) - 1);
          const totalSkill = 300 * (Math.pow(2, qty) - 1);
          await fastify.mysql.query(
            `UPDATE companies SET
             euros_cents = COALESCE(euros_cents, 0) + ?,
             skill_points = COALESCE(skill_points, 0) + ?
             WHERE user_id = ?`,
            [totalEurosCents, totalSkill, userId]
          );
          await fastify.mysql.query(
            `UPDATE companies SET
             total_euros_spent_cents = GREATEST(0, COALESCE(total_euros_spent_cents, 0) - ?),
             total_skill_spent = GREATEST(0, COALESCE(total_skill_spent, 0) - ?)
             WHERE user_id = ?`,
            [totalEurosCents, totalSkill, userId]
          );
          await fastify.mysql.query(
            'DELETE FROM company_employees WHERE company_id = ? AND employee_type_id = ?',
            [companyId, researcherTypeId]
          );
        }
      }
      await fastify.mysql.query("INSERT IGNORE INTO _applied_migrations (name) VALUES ('researchers_main_company_only')");
    }
  } catch (e) {
    fastify.log.warn(e, 'researchers_main_company_only migration');
  }

  fastify.log.info('Database ready');
}
