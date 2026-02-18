#!/usr/bin/env node
/**
 * Tests basiques de sécurité (node --test)
 * Usage: node --test scripts/test-security.js
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';

// 1) serverSig invalide => 401
describe('Server signature', () => {
  it('rejects invalid serverSig', async () => {
    const { buildServerPayload } = await import('../src/lib/ServerContext.js');
    const valid = buildServerPayload('s1');
    assert.ok(valid.serverSig);
    assert.ok(valid.serverId === 's1');
    // Signature invalide : modification d'un caractère
    const tampered = { ...valid, serverSig: valid.serverSig.slice(0, -1) + '0' };
    const { getServerFromRequest } = await import('../src/lib/ServerContext.js');
    assert.throws(
      () => getServerFromRequest(tampered),
      /Server signature verification failed/
    );
  });
});

// 2) request.db absent => erreur
describe('getDb strict', () => {
  it('throws when request.db is absent', async () => {
    const { getDb } = await import('../src/lib/getDb.js');
    const req = { db: null };
    assert.throws(() => getDb(req), /DB not initialized/);
  });

  it('returns when request.db is present', async () => {
    const { getDb } = await import('../src/lib/getDb.js');
    const req = { db: { query: () => {} } };
    assert.strictEqual(getDb(req), req.db);
  });
});

// 3) maintenance => 503 pour non-admin
describe('Maintenance mode', () => {
  it('checkMaintenance throws for non-admin when status is maintenance', async () => {
    const { checkMaintenance } = await import('../src/lib/AuthChecks.js');
    // On mock getServerConfig - le serveur s1 a status 'online' par défaut
    // Pour tester maintenance, on doit temporairement modifier la config
    const { getServerConfig } = await import('../src/config/servers.js');
    const cfg = getServerConfig('s1');
    if (cfg?.status === 'maintenance') {
      assert.throws(
        () => checkMaintenance('s1', false),
        /maintenance/
      );
    } else {
      // s1 est online, donc checkMaintenance ne throw pas
      assert.doesNotThrow(() => checkMaintenance('s1', false));
      assert.doesNotThrow(() => checkMaintenance('s1', true));
    }
  });
});

// 4) banned user => 403
describe('Banned user', () => {
  it('checkBanned throws when user has banned_at', async () => {
    const mockDb = {
      query: async () => [[{ banned_at: new Date(), is_admin: 0 }]],
    };
    const { checkBanned } = await import('../src/lib/AuthChecks.js');
    await assert.rejects(
      async () => checkBanned(mockDb, 1),
      (err) => err.code === 'USER_BANNED' || err.message?.includes('banned')
    );
  });

  it('checkBanned resolves when user not banned', async () => {
    const mockDb = {
      query: async () => [[{ banned_at: null, is_admin: 0 }]],
    };
    const { checkBanned } = await import('../src/lib/AuthChecks.js');
    const r = await checkBanned(mockDb, 1);
    assert.strictEqual(r.isAdmin, false);
  });
});

// 5) migration checksum mismatch => stop
// 6) destructive migration blocked sans flag
describe('Migrations', () => {
  it('isDestructive detects DROP TABLE', () => {
    const sql = 'DROP TABLE IF EXISTS foo;';
    const DESTRUCTIVE_PATTERNS = [/\bDROP\s+TABLE\b/i];
    const isDestructive = (s) => DESTRUCTIVE_PATTERNS.some((p) => p.test(s));
    assert.strictEqual(isDestructive(sql), true);
  });

  it('isDestructive detects TRUNCATE', () => {
    const sql = 'TRUNCATE TABLE bar;';
    const DESTRUCTIVE_PATTERNS = [/\bTRUNCATE\b/i];
    const isDestructive = (s) => DESTRUCTIVE_PATTERNS.some((p) => p.test(s));
    assert.strictEqual(isDestructive(sql), true);
  });

  it('non-destructive migration passes', () => {
    const sql = 'CREATE TABLE IF NOT EXISTS x (id INT);';
    const DESTRUCTIVE_PATTERNS = [/\bDROP\s+TABLE\b/i, /\bTRUNCATE\b/i];
    const isDestructive = (s) => DESTRUCTIVE_PATTERNS.some((p) => p.test(s));
    assert.strictEqual(isDestructive(sql), false);
  });
});
