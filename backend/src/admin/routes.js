/**
 * Routes Admin - préfixe /admin
 * Aucun lien depuis le site public.
 */
import { getPoolForServer, isServerIdValidAsync } from '../lib/DbFactory.js';
import SERVERS from '../config/servers.js';
import {
  adminAuth,
  adminRateLimit,
  adminCsrfPost,
  adminSecurityHeaders,
  getCsrfToken,
} from './middleware.js';
import { log } from '../lib/AuditLog.js';
import { getMasterPool } from '../lib/MasterDb.js';

async function adminRoutes(fastify) {
  fastify.addHook('preHandler', adminSecurityHeaders);

  fastify.get('/csrf', {
    preHandler: [fastify.authenticate],
    handler: async (request, reply) => {
      if (!request.user?.isAdmin) return reply.status(403).send({ error: 'forbidden' });
      return reply.send({ csrf: getCsrfToken() });
    },
  });

  fastify.get('/', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit],
    handler: async (request, reply) => {
      const serverEntries = [...Object.entries(SERVERS)];
      const [dynRows] = await (await getMasterPool()).execute(
        'SELECT server_id, name, status FROM platform_servers'
      );
      for (const r of dynRows || []) {
        if (!(r.server_id in SERVERS)) {
          serverEntries.push([r.server_id, { name: r.name, status: r.status ?? 'online' }]);
        }
      }
      const servers = [];
      for (const [id, cfg] of serverEntries) {
        try {
          const pool = await getPoolForServer(id);
          const [[uc]] = await pool.execute('SELECT COUNT(*) as c FROM users');
          const [[ec]] = await pool.execute('SELECT COALESCE(SUM(euros_cents),0) as c FROM companies');
          servers.push({
            id,
            name: cfg.name,
            status: cfg.status,
            usersCount: uc?.c ?? 0,
            totalEuros: ec?.c ?? 0,
          });
        } catch (e) {
          servers.push({ id, name: cfg.name, status: 'error', error: e.message });
        }
      }
      return reply.send({ servers });
    },
  });

  fastify.post('/servers/create', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit, adminCsrfPost],
    handler: async (request, reply) => {
      const { server_id: serverIdInput, name, db_name } = request.body || {};
      if (!name || !db_name) {
        return reply.status(400).send({ error: 'name and db_name required' });
      }
      if (!/^[a-zA-Z0-9_]{1,64}$/.test(db_name)) {
        return reply.status(400).send({ error: 'db_name: 1-64 chars, alphanumeric, underscore' });
      }
      const masterPool = await getMasterPool();
      let server_id;
      if (serverIdInput && String(serverIdInput).trim()) {
        server_id = String(serverIdInput).trim();
        if (!/^[a-z0-9_]{2,20}$/.test(server_id)) {
          return reply.status(400).send({ error: 'server_id: 2-20 chars, lowercase, numbers, underscore' });
        }
        if (server_id in SERVERS) {
          return reply.status(400).send({ error: 'server_id already exists in config' });
        }
        const [[existing]] = await masterPool.execute(
          'SELECT 1 FROM platform_servers WHERE server_id = ? LIMIT 1',
          [server_id]
        );
        if (existing) return reply.status(400).send({ error: 'server_id already exists' });
      } else {
        const configIds = Object.keys(SERVERS);
        const [dynRows] = await masterPool.execute('SELECT server_id FROM platform_servers');
        const dynIds = (dynRows || []).map((r) => r.server_id);
        const allIds = new Set([...configIds, ...dynIds]);
        let n = 2;
        while (allIds.has('s' + n)) n++;
        server_id = 's' + n;
      }

      const host = process.env.MYSQL_HOST || 'mysql';
      const user = process.env.MYSQL_USER || 'root';
      const pass = process.env.MYSQL_PASSWORD ?? 'root';

      try {
        await masterPool.execute(`CREATE DATABASE IF NOT EXISTS \`${db_name}\``);
      } catch (e) {
        return reply.status(500).send({ error: 'create_db_failed', message: e.message });
      }

      await masterPool.execute(
        `INSERT INTO platform_servers (server_id, name, db_host, db_name, db_user, db_pass, status) VALUES (?, ?, ?, ?, ?, ?, 'online')`,
        [server_id, name, host, db_name, user, pass]
      );

      const pool = await getPoolForServer(server_id);
      const { initDb } = await import('../database/initDb.js');
      const { seedEmployees } = await import('../database/seedEmployees.js');
      const { seedProjects } = await import('../database/seedProjects.js');
      const { seedTalents } = await import('../database/seedTalents.js');
      const { seedTalentTree } = await import('../database/seedTalentTree.js');
      const { seedMilestones } = await import('../database/seedMilestones.js');
      const { seedTicketMilestones } = await import('../database/seedTicketMilestones.js');
      const { seedAchievements } = await import('../database/seedAchievements.js');
      const { seedHoldingUpgrades } = await import('../database/seedHoldingUpgrades.js');
      const { seedSpaceEvents } = await import('../database/seedSpaceEvents.js');

      const mockFastify = { mysql: pool, log: { info: () => {}, warn: () => {}, error: () => {} } };
      try {
        await initDb(mockFastify, { serverId: server_id });
        await seedEmployees(mockFastify);
        await seedProjects(mockFastify);
        await seedSpaceEvents(mockFastify);
        await seedTalents(mockFastify);
        await seedTalentTree(mockFastify);
        await seedMilestones(mockFastify);
        await seedTicketMilestones(mockFastify);
        await seedAchievements(mockFastify);
        await seedHoldingUpgrades(mockFastify);
      } catch (e) {
        return reply.status(500).send({ error: 'init_failed', message: e.message });
      }

      await log({
        adminUserId: request.user.userId,
        action: 'create_server',
        serverIdTarget: server_id,
        targetId: db_name,
        payloadJson: { name, db_host: host, db_name },
        ip: request.ip,
        userAgent: request.headers?.['user-agent'],
      });
      return reply.send({ ok: true, serverId: server_id });
    },
  });

  fastify.get('/servers', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit],
    handler: async (request, reply) => {
      const { serverId } = request.query;
      if (!serverId) return reply.status(400).send({ error: 'serverId required' });
      if (!(serverId in SERVERS) && !(await isServerIdValidAsync(serverId))) {
        return reply.status(400).send({ error: 'invalid serverId' });
      }
      const pool = await getPoolForServer(serverId);
      const [rows] = await pool.execute('SELECT `key`, `value` FROM server_settings');
      return reply.send({ settings: rows ?? [] });
    },
  });

  fastify.post('/servers/:serverId/settings', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit, adminCsrfPost],
    handler: async (request, reply) => {
      const { serverId } = request.params;
      const { key, value } = request.body || {};
      if (!serverId || !key) return reply.status(400).send({ error: 'serverId and key required' });
      if (!(serverId in SERVERS) && !(await isServerIdValidAsync(serverId))) {
        return reply.status(400).send({ error: 'invalid serverId' });
      }
      const pool = await getPoolForServer(serverId);
      await pool.execute(
        'INSERT INTO server_settings (`key`, `value`, updated_at) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE `value`=VALUES(`value`), updated_at=NOW()',
        [key, String(value ?? '')]
      );
      await log({
        adminUserId: request.user.userId,
        action: 'update_setting',
        serverIdTarget: serverId,
        targetId: key,
        payloadJson: { value },
        ip: request.ip,
        userAgent: request.headers?.['user-agent'],
      });
      return reply.send({ ok: true });
    },
  });

  fastify.get('/users', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit],
    handler: async (request, reply) => {
      const { serverId, q } = request.query;
      if (!serverId) return reply.status(400).send({ error: 'serverId required' });
      if (!(serverId in SERVERS) && !(await isServerIdValidAsync(serverId))) {
        return reply.status(400).send({ error: 'invalid serverId' });
      }
      const pool = await getPoolForServer(serverId);
      let rows;
      if (q && String(q).trim().length >= 2) {
        const pattern = '%' + String(q).trim().replace(/[%_\\]/g, '\\$&') + '%';
        [rows] = await pool.execute(
          'SELECT u.id, u.pseudo, u.email, u.created_at, u.banned_at, u.is_admin FROM users u WHERE u.pseudo LIKE ? OR u.email LIKE ? LIMIT 50',
          [pattern, pattern]
        );
      } else {
        [rows] = await pool.execute(
          'SELECT id, pseudo, email, created_at, banned_at, is_admin FROM users ORDER BY id DESC LIMIT 50'
        );
      }
      return reply.send({ users: rows ?? [] });
    },
  });

  fastify.get('/users/:userId/detail', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit],
    handler: async (request, reply) => {
      const { serverId } = request.query;
      const { userId } = request.params;
      if (!serverId || !userId) return reply.status(400).send({ error: 'serverId and userId required' });
      if (!(serverId in SERVERS) && !(await isServerIdValidAsync(serverId))) {
        return reply.status(400).send({ error: 'invalid serverId' });
      }
      const pool = await getPoolForServer(serverId);
      const uid = parseInt(userId, 10);
      if (isNaN(uid)) return reply.status(400).send({ error: 'invalid userId' });
      const [[u]] = await pool.execute(
        'SELECT id, pseudo, email, created_at, banned_at, is_admin FROM users WHERE id = ? LIMIT 1',
        [uid]
      );
      if (!u) return reply.status(404).send({ error: 'user not found' });
      const [[c]] = await pool.execute(
        'SELECT euros_cents, skill_points, reputation_points, tickets FROM companies WHERE user_id = ? LIMIT 1',
        [uid]
      );
      const [[h]] = await pool.execute(
        `SELECT h.name FROM holding_members hm JOIN holdings h ON h.id = hm.holding_id WHERE hm.user_id = ? AND hm.left_at IS NULL LIMIT 1`,
        [uid]
      );
      const [emps] = await pool.execute(
        `SELECT et.key_name, et.name, COALESCE(SUM(ce.qty), 0) AS qty
         FROM companies_owned co
         LEFT JOIN company_employees ce ON ce.company_id = co.id
         LEFT JOIN employee_types et ON et.id = ce.employee_type_id
         WHERE co.user_id = ?
         GROUP BY et.id, et.key_name, et.name`,
        [uid]
      );
      const employees = (emps ?? []).filter((e) => e.key_name).reduce((acc, e) => {
        acc[e.key_name] = { name: e.name, qty: Number(e.qty ?? 0) };
        return acc;
      }, {});
      return reply.send({
        user: u,
        resources: c ? {
          euros: Math.floor((c.euros_cents ?? 0) / 100),
          eurosCents: c.euros_cents ?? 0,
          skill: c.skill_points ?? 0,
          reputation: c.reputation_points ?? 0,
          tickets: c.tickets ?? 0,
        } : null,
        holdingName: h?.name ?? null,
        employees: employees,
      });
    },
  });

  fastify.post('/users/:serverId/:userId/action', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit, adminCsrfPost],
    handler: async (request, reply) => {
      const { serverId, userId } = request.params;
      const { action, value } = request.body || {};
      if (!serverId || !userId || !action) return reply.status(400).send({ error: 'serverId, userId, action required' });
      if (!(serverId in SERVERS) && !(await isServerIdValidAsync(serverId))) {
        return reply.status(400).send({ error: 'invalid serverId' });
      }
      const pool = await getPoolForServer(serverId);
      const uid = parseInt(userId, 10);
      if (action === 'ban') {
        await pool.execute('UPDATE users SET banned_at = NOW() WHERE id = ?', [uid]);
      } else if (action === 'unban') {
        await pool.execute('UPDATE users SET banned_at = NULL WHERE id = ?', [uid]);
      } else if (action === 'add_tickets' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET tickets = COALESCE(tickets,0) + ? WHERE user_id = ?',
          [value, uid]
        );
      } else if (action === 'add_euros' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET euros_cents = COALESCE(euros_cents,0) + ? WHERE user_id = ?',
          [value * 100, uid]
        );
      } else if (action === 'add_skill' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET skill_points = COALESCE(skill_points,0) + ? WHERE user_id = ?',
          [value, uid]
        );
      } else if (action === 'add_reputation' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET reputation_points = COALESCE(reputation_points,0) + ? WHERE user_id = ?',
          [value, uid]
        );
      } else if (action === 'remove_tickets' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET tickets = GREATEST(0, COALESCE(tickets,0) - ?) WHERE user_id = ?',
          [value, uid]
        );
      } else if (action === 'remove_euros' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET euros_cents = GREATEST(0, COALESCE(euros_cents,0) - ?) WHERE user_id = ?',
          [value * 100, uid]
        );
      } else if (action === 'remove_skill' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET skill_points = GREATEST(0, COALESCE(skill_points,0) - ?) WHERE user_id = ?',
          [value, uid]
        );
      } else if (action === 'remove_reputation' && typeof value === 'number') {
        await pool.execute(
          'UPDATE companies SET reputation_points = GREATEST(0, COALESCE(reputation_points,0) - ?) WHERE user_id = ?',
          [value, uid]
        );
      } else if (action === 'set_admin') {
        await pool.execute('UPDATE users SET is_admin = ? WHERE id = ?', [value ? 1 : 0, uid]);
      } else {
        return reply.status(400).send({ error: 'invalid action' });
      }
      await log({
        adminUserId: request.user.userId,
        action: `user_${action}`,
        serverIdTarget: serverId,
        targetId: String(userId),
        payloadJson: { value },
        ip: request.ip,
        userAgent: request.headers?.['user-agent'],
      });
      return reply.send({ ok: true });
    },
  });

  fastify.get('/migrations', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit],
    handler: async (request, reply) => {
      const { readdir, readFile } = await import('fs/promises');
      const { join, dirname } = await import('path');
      const { fileURLToPath } = await import('url');
      const { createHash } = await import('crypto');
      const __dirname = dirname(fileURLToPath(import.meta.url));
      const MIGRATIONS_DIR = join(__dirname, '../migrations');

      const files = await readdir(MIGRATIONS_DIR);
      const migrationFiles = files.filter((f) => f.endsWith('.sql')).sort();

      const configIds = Object.keys(SERVERS);
      const [dynRows] = await (await getMasterPool()).execute('SELECT server_id FROM platform_servers');
      const dynIds = (dynRows || []).map((r) => r.server_id);
      const allIds = [...new Set([...configIds, ...dynIds])];
      const result = {};
      for (const serverId of allIds) {
        try {
          const pool = await getPoolForServer(serverId);
          const [rows] = await pool.execute('SELECT id, checksum, executed_at FROM schema_migrations');
          const applied = new Map((rows ?? []).map((r) => [r.id, { checksum: r.checksum, executed_at: r.executed_at }]));
          const migrations = [];
          for (const f of migrationFiles) {
            const id = f.replace('.sql', '');
            const content = await readFile(join(MIGRATIONS_DIR, f), 'utf-8');
            const checksum = createHash('sha256').update(content).digest('hex');
            const a = applied.get(id);
            migrations.push({
              id,
              applied: !!a,
              checksum: a?.checksum,
              executed_at: a?.executed_at,
              currentChecksum: checksum,
              mismatch: a && a.checksum !== checksum,
            });
          }
          result[serverId] = { migrations };
        } catch (e) {
          result[serverId] = { error: e.message };
        }
      }
      return reply.send(result);
    },
  });

  fastify.get('/logs', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit],
    handler: async (request, reply) => {
      const { limit = 100, offset = 0 } = request.query;
      const pool = await getMasterPool();
      const [rows] = await pool.execute(
        'SELECT id, admin_user_id, action, server_id_target, target_id, payload_json, ip, created_at FROM admin_audit_log ORDER BY id DESC LIMIT ? OFFSET ?',
        [Math.min(parseInt(limit, 10) || 100, 500), Math.max(0, parseInt(offset, 10) || 0)]
      );
      return reply.send({ logs: rows ?? [] });
    },
  });

  fastify.post('/migrations/run', {
    preHandler: [fastify.authenticate, adminAuth, adminRateLimit, adminCsrfPost],
    handler: async (request, reply) => {
      const { spawn } = await import('child_process');
      const { join, dirname } = await import('path');
      const { fileURLToPath } = await import('url');
      const __dirname = dirname(fileURLToPath(import.meta.url));
      const scriptPath = join(__dirname, '../cli/migrate_all.js');

      const { dryRun = true, allowDestructive = false, confirmDestructive } = request.body || {};
      if (allowDestructive && confirmDestructive !== 'I UNDERSTAND THE RISK') {
        return reply.status(400).send({
          error: 'Destructive migrations require confirmDestructive: "I UNDERSTAND THE RISK"',
        });
      }

      const args = [];
      if (dryRun) args.push('--dry-run');
      if (allowDestructive) args.push('--allow-destructive');

      await log({
        adminUserId: request.user.userId,
        action: 'migrations_run',
        serverIdTarget: null,
        targetId: null,
        payloadJson: { dryRun, allowDestructive },
        ip: request.ip,
        userAgent: request.headers?.['user-agent'],
      });

      return new Promise((resolve, reject) => {
        const proc = spawn('node', [scriptPath, ...args], {
          cwd: join(__dirname, '../..'),
          env: { ...process.env },
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        proc.stdout?.on('data', (d) => { stdout += d.toString(); });
        proc.stderr?.on('data', (d) => { stderr += d.toString(); });
        proc.on('close', (code) => {
          if (code === 0) {
            resolve(reply.send({ ok: true, stdout, stderr }));
          } else {
            resolve(reply.status(500).send({
              error: 'migration_failed',
              exitCode: code,
              stdout,
              stderr,
            }));
          }
        });
        proc.on('error', (err) => {
          resolve(reply.status(500).send({
            error: 'spawn_failed',
            message: err.message,
          }));
        });
      });
    },
  });
}

export default adminRoutes;
