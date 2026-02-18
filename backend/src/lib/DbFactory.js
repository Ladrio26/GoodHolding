/**
 * Factory DB - point unique de vérité pour les connexions MySQL.
 * Vérifie server_meta pour éviter mauvais mapping pool -> DB.
 * Supporte les serveurs statiques (config/servers.js) et dynamiques (platform_servers).
 */
import crypto from 'crypto';
import mysql from 'mysql2/promise';
import { getServerConfig, isServerIdValid } from '../config/servers.js';
import { getMasterPool } from './MasterDb.js';

const pools = new Map();
const verified = new Set();

function uuidV4() {
  return crypto.randomUUID();
}

async function verifyServerMeta(pool, serverId) {
  if (verified.has(serverId)) return;
  try {
    const [rows] = await pool.execute(
      'SELECT server_id FROM server_meta WHERE server_id = ? LIMIT 1',
      [serverId]
    );
    if (rows?.length > 0) {
      if (rows[0].server_id !== serverId) {
        console.error(`[DbFactory] CRITICAL: server_meta mismatch for pool ${serverId}`);
        throw new Error(`DB coherence failed: server_meta.server_id does not match ${serverId}`);
      }
    } else {
      const [allRows] = await pool.execute('SELECT server_id FROM server_meta LIMIT 1');
      if (allRows?.length > 0) {
        console.error(`[DbFactory] CRITICAL: server_meta exists but wrong server_id`);
        throw new Error(`DB coherence failed: server_meta points to different server`);
      }
      await pool.execute(
        'INSERT INTO server_meta (server_id, server_uuid) VALUES (?, ?)',
        [serverId, uuidV4()]
      );
    }
    verified.add(serverId);
  } catch (e) {
    if (e.code === 'ER_NO_SUCH_TABLE') {
      verified.add(serverId);
      return;
    }
    throw e;
  }
}

/** Charge la config d'un serveur dynamique depuis platform_servers. */
export async function getDynamicServerConfig(serverId) {
  const pool = await getMasterPool();
  const [rows] = await pool.execute(
    'SELECT server_id, name, db_host, db_name, db_user, db_pass, status FROM platform_servers WHERE server_id = ? LIMIT 1',
    [serverId]
  );
  const r = rows?.[0];
  if (!r) return null;
  return {
    name: r.name,
    db: {
      host: r.db_host,
      name: r.db_name,
      user: r.db_user,
      pass: r.db_pass,
    },
    status: r.status ?? 'online',
  };
}

/** Vérifie si un serverId est valide (config ou platform_servers). */
export async function isServerIdValidAsync(serverId) {
  if (typeof serverId !== 'string' || !serverId) return false;
  if (isServerIdValid(serverId)) return true;
  const dyn = await getDynamicServerConfig(serverId);
  return !!dyn;
}

/**
 * Retourne un pool MySQL pour le serveur donné.
 * @param {string} serverId - ID serveur (whitelist ou platform_servers)
 * @returns {Promise<import('mysql2/promise').Pool>}
 */
export async function getPoolForServer(serverId) {
  if (!serverId || typeof serverId !== 'string') {
    throw new Error(`Invalid server_id: ${serverId}`);
  }
  if (pools.has(serverId)) {
    return pools.get(serverId);
  }
  let config = getServerConfig(serverId);
  if (!config) {
    config = await getDynamicServerConfig(serverId);
    if (!config) throw new Error(`Invalid server_id: ${serverId}`);
  }
  const pool = mysql.createPool({
    host: config.db.host,
    database: config.db.name,
    user: config.db.user,
    password: config.db.pass,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  });
  pools.set(serverId, pool);
  await verifyServerMeta(pool, serverId);
  return pool;
}

/**
 * Exécute une requête sur le serveur donné.
 * Pour usage admin / migrations.
 */
export async function queryForServer(serverId, sql, params = []) {
  const pool = await getPoolForServer(serverId);
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Ferme tous les pools (graceful shutdown)
 */
export async function closeAllPools() {
  for (const [id, pool] of pools) {
    await pool.end();
    pools.delete(id);
  }
}
