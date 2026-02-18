/**
 * DB Master pour données admin/meta (audit log, rate limit, etc.)
 * Pas de données gameplay cross-server.
 */
import mysql from 'mysql2/promise';

let pool = null;

function getMasterConfig() {
  return {
    host: process.env.MYSQL_HOST || 'mysql',
    database: process.env.MYSQL_MASTER_DB || process.env.MYSQL_DATABASE || 'goodholding',
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || 'root',
  };
}

export async function getMasterPool() {
  if (pool) return pool;
  const cfg = getMasterConfig();
  pool = mysql.createPool({
    ...cfg,
    waitForConnections: true,
    connectionLimit: 5,
  });
  return pool;
}

export async function initMasterTables() {
  const p = await getMasterPool();
  await p.execute(`
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      admin_user_id INT NULL,
      action VARCHAR(100) NOT NULL,
      server_id_target VARCHAR(20) NULL,
      target_id VARCHAR(100) NULL,
      payload_json JSON NULL,
      ip VARCHAR(45) NULL,
      user_agent VARCHAR(500) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_created (created_at),
      INDEX idx_admin (admin_user_id)
    )
  `);
  await p.execute(`
    CREATE TABLE IF NOT EXISTS admin_rate_limits (
      id INT AUTO_INCREMENT PRIMARY KEY,
      rate_key VARCHAR(100) NOT NULL,
      count_val INT DEFAULT 1,
      window_start_ms BIGINT NOT NULL,
      UNIQUE KEY uk_rate_key (rate_key),
      INDEX idx_window (window_start_ms)
    )
  `);
  await p.execute(`
    CREATE TABLE IF NOT EXISTS platform_servers (
      server_id VARCHAR(20) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      db_host VARCHAR(255) NOT NULL,
      db_name VARCHAR(64) NOT NULL,
      db_user VARCHAR(64) NOT NULL,
      db_pass VARCHAR(255) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'online',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}
