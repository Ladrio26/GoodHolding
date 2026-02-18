#!/usr/bin/env node
/**
 * Migrations ultra-safe - applique sur tous les serveurs
 * Usage: node src/cli/migrate_all.js [--dry-run] [--allow-destructive]
 */
import { readdir, readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { getPoolForServer } from '../lib/DbFactory.js';
import SERVERS from '../config/servers.js';
import { getMasterPool } from '../lib/MasterDb.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, '../migrations');

const DESTRUCTIVE_PATTERNS = [
  /\bDROP\s+TABLE\b/i,
  /\bTRUNCATE\b/i,
  /\bDROP\s+COLUMN\b/i,
  /\bDROP\s+DATABASE\b/i,
];

function isDestructive(sql) {
  return DESTRUCTIVE_PATTERNS.some((p) => p.test(sql));
}

async function getMigrationFiles() {
  const files = await readdir(MIGRATIONS_DIR);
  return files.filter((f) => f.endsWith('.sql')).sort();
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

async function ensureSchemaMigrations(pool) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(255) PRIMARY KEY,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      checksum VARCHAR(64) NOT NULL
    )
  `);
}

async function getAppliedMigrations(pool) {
  try {
    const [rows] = await pool.execute('SELECT id, checksum FROM schema_migrations');
    return new Map((rows || []).map((r) => [r.id, r.checksum]));
  } catch {
    return new Map();
  }
}

async function runMigration(pool, id, sql, allowDestructive) {
  if (isDestructive(sql) && !allowDestructive) {
    throw new Error(`Migration ${id} contains destructive SQL. Use --allow-destructive`);
  }
  const statements = sql
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('--'));
  for (const stmt of statements) {
    if (isDestructive(stmt) && !allowDestructive) continue;
    try {
      await pool.execute(stmt + (stmt.endsWith(';') ? '' : ';'));
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME' || e.code === 'ER_DUP_COLNAME') {
        console.warn(`  [skip] ${id}: column exists`);
      } else throw e;
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const allowDestructive = args.includes('--allow-destructive');
  const strict = !args.includes('--no-strict');

  if (dryRun) console.log('[DRY RUN] Aucune modification appliquée\n');
  if (strict) console.log('[STRICT] Stop global si un serveur échoue\n');

  const files = await getMigrationFiles();
  const migrations = [];
  for (const f of files) {
    const id = f.replace('.sql', '');
    const content = await readFile(join(MIGRATIONS_DIR, f), 'utf-8');
    if (isDestructive(content) && !allowDestructive) {
      console.error(`[BLOQUÉ] Migration ${id} contient du SQL destructif. Use --allow-destructive`);
      process.exit(1);
    }
    migrations.push({ id, content, checksum: sha256(content) });
  }

  const configServerIds = Object.keys(SERVERS);
  const [dynamicRows] = await (await getMasterPool()).execute('SELECT server_id FROM platform_servers');
  const dynamicIds = (dynamicRows || []).map((r) => r.server_id);
  const serverIds = [...new Set([...configServerIds, ...dynamicIds])];
  for (const serverId of serverIds) {
    console.log(`\n=== Serveur ${serverId} ===`);
    const pool = await getPoolForServer(serverId);
    await ensureSchemaMigrations(pool);
    const applied = await getAppliedMigrations(pool);

    for (const { id, content, checksum } of migrations) {
      const existing = applied.get(id);
      if (existing) {
        if (existing !== checksum) {
          console.error(`  [ERREUR] ${id}: checksum mismatch - migration modifiée après application`);
          process.exit(1);
        }
        console.log(`  [ok] ${id} (déjà appliquée)`);
        continue;
      }

      if (dryRun) {
        console.log(`  [dry-run] appliquerait ${id}`);
        continue;
      }

      try {
        await runMigration(pool, id, content, allowDestructive);
        await pool.execute(
          'INSERT INTO schema_migrations (id, checksum) VALUES (?, ?)',
          [id, checksum]
        );
        console.log(`  [appliquée] ${id}`);
      } catch (e) {
        console.error(`  [ERREUR] ${id}:`, e.message);
        if (strict) process.exit(1);
      }
    }
  }

  // Correction Pensée optimale (évite les cas où migrations ont tourné avant seed)
  if (!dryRun) {
    try {
      const { runFixPenseeOptimale } = await import('./fix_pensee_optimale.js');
      await runFixPenseeOptimale();
    } catch (e) {
      console.warn('[fix_pensee_optimale]', e.message);
    }
  } else {
    console.log('\n[dry-run] fix_pensee_optimale serait exécuté');
  }

  console.log('\nMigrations terminées.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
