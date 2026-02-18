/**
 * Réglages dynamiques par serveur (table server_settings dans chaque BDD).
 * Cache en mémoire par requête.
 */
const cache = new Map(); // serverId -> { key -> value }

/**
 * Charge toutes les settings depuis la DB et met en cache.
 */
async function loadSettings(pool) {
  const [rows] = await pool.execute(
    'SELECT `key`, `value` FROM server_settings'
  );
  const map = new Map();
  for (const r of rows || []) {
    map.set(r.key, r.value);
  }
  return map;
}

/**
 * Obtient le cache ou charge depuis la DB.
 */
async function getCacheForPool(pool) {
  // Pas de cache par serverId car pool peut être partagé - on utilise un WeakMap par requête
  // Pour simplifier : recharger à chaque appel (ou cache court TTL)
  return loadSettings(pool);
}

export async function getFloat(pool, key, defaultVal = 1.0) {
  const settings = await getCacheForPool(pool);
  const v = settings.get(key);
  if (v === undefined || v === null) return defaultVal;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : defaultVal;
}

export async function getInt(pool, key, defaultVal = 1) {
  const settings = await getCacheForPool(pool);
  const v = settings.get(key);
  if (v === undefined || v === null) return defaultVal;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : defaultVal;
}

export async function getString(pool, key, defaultVal = '') {
  const settings = await getCacheForPool(pool);
  const v = settings.get(key);
  return v != null ? String(v) : defaultVal;
}

export async function set(pool, key, value) {
  await pool.execute(
    `INSERT INTO server_settings (\`key\`, \`value\`, updated_at) VALUES (?, ?, NOW())
     ON DUPLICATE KEY UPDATE \`value\` = VALUES(\`value\`), updated_at = NOW()`,
    [key, String(value)]
  );
  cache.clear();
}
