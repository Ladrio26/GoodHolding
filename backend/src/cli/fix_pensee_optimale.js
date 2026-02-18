#!/usr/bin/env node
/**
 * Corrige duration_sec du projet Pensée optimale sur tous les serveurs.
 * S'exécute aussi automatiquement à la fin de migrate_all.js
 * Usage: node src/cli/fix_pensee_optimale.js
 */
import { getPoolForServer } from '../lib/DbFactory.js';
import SERVERS from '../config/servers.js';
import { getMasterPool } from '../lib/MasterDb.js';

const TARGET_DURATION_SEC = 86400; // 24h
const PROJECT_KEY = 'pensee_optimale';

export async function runFixPenseeOptimale() {
  const configServerIds = Object.keys(SERVERS);
  const [dynamicRows] = await (await getMasterPool()).execute('SELECT server_id FROM platform_servers');
  const dynamicIds = (dynamicRows || []).map((r) => r.server_id);
  const serverIds = [...new Set([...configServerIds, ...dynamicIds])];

  console.log(`\n=== Correction Pensée optimale (duration_sec=${TARGET_DURATION_SEC}) ===`);
  for (const serverId of serverIds) {
    try {
      const pool = await getPoolForServer(serverId);
      const [result] = await pool.execute(
        'UPDATE projects SET duration_sec = ? WHERE key_name = ?',
        [TARGET_DURATION_SEC, PROJECT_KEY]
      );
      const rows = result?.affectedRows ?? 0;
      if (rows > 0) {
        console.log(`  [${serverId}] corrigé (${rows} ligne${rows > 1 ? 's' : ''})`);
      } else {
        console.log(`  [${serverId}] ok (déjà à jour ou projet absent)`);
      }
    } catch (e) {
      console.warn(`  [${serverId}] erreur:`, e.message);
    }
  }
  console.log('Correction terminée.\n');
}

if (process.argv[1]?.includes('fix_pensee_optimale')) {
  runFixPenseeOptimale().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
