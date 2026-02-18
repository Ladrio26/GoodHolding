import Fastify from 'fastify';
import cors from '@fastify/cors';
import env from './config/env.js';
import * as pushService from './services/push.service.js';
import mysqlMultiPlugin from './plugins/mysqlMulti.js';
import jwtPlugin from './plugins/jwt.js';
import authRoutes from './routes/auth.routes.js';
import gameRoutes from './routes/game.routes.js';
import employeesRoutes from './routes/employees.routes.js';
import projectsRoutes from './routes/projects.routes.js';
import talentsRoutes from './routes/talents.routes.js';
import talentTreeRoutes from './routes/talentTree.routes.js';
import holdingRoutes from './routes/holding.routes.js';
import achievementsRoutes from './routes/achievements.routes.js';
import rankingRoutes from './routes/ranking.routes.js';
import officesRoutes from './routes/offices.routes.js';
import companiesRoutes from './routes/companies.routes.js';
import chatRoutes from './routes/chat.routes.js';
import marketRoutes from './routes/market.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import newsRoutes from './routes/news.routes.js';
import spaceConquestRoutes from './routes/spaceConquest.routes.js';
import worldContractRoutes from './routes/worldContract.routes.js';
import donationsRoutes from './routes/donations.routes.js';
import pvpRoutes from './routes/pvp.routes.js';
import { getServersListAsync } from './config/servers.js';

const fastify = Fastify({
  logger: {
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  },
  trustProxy: true,
});

const corsOrigin = env.corsOrigin.includes(',')
  ? env.corsOrigin.split(',').map((s) => s.trim())
  : [env.corsOrigin];

await fastify.register(cors, {
  origin: corsOrigin,
  credentials: true,
});
await fastify.register(mysqlMultiPlugin);
await fastify.register(jwtPlugin);

// Tables master (audit log, rate limits)
const { initMasterTables } = await import('./lib/MasterDb.js');
await initMasterTables();
pushService.configureWebPush(env);

const TOKEN_EXPIRES_IN = '30m';

fastify.decorate('authenticate', async function (request, reply) {
  try {
    await request.jwtVerify();
    const user = request.user;
    const { getServerFromRequestAsync } = await import('./lib/ServerContext.js');
    const serverId = await getServerFromRequestAsync(user);
    const payload = {
      userId: user.userId,
      email: user.email,
      pseudo: user.pseudo,
      activeCompanyId: user.activeCompanyId ?? null,
      serverId,
      serverSig: user.serverSig,
    };
    request.db = await fastify.getGameDb(serverId);
    const { checkBanned, checkMaintenance } = await import('./lib/AuthChecks.js');
    const { isAdmin } = await checkBanned(request.db, user.userId);
    payload.isAdmin = isAdmin;
    checkMaintenance(serverId, isAdmin);
    request.user = payload;
    const newToken = fastify.jwt.sign(payload, { expiresIn: TOKEN_EXPIRES_IN });
    reply.header('X-New-Access-Token', newToken);
  } catch (err) {
    if (err.message === 'Server signature verification failed') {
      const { logSecurity } = await import('./lib/AuditLog.js');
      await logSecurity('server_sig_invalid', {
        ip: request.ip,
        userAgent: request.headers?.['user-agent'],
        userId: request.user?.userId,
      });
    }
    if (err.code === 'USER_BANNED') {
      const { logSecurity } = await import('./lib/AuditLog.js');
      await logSecurity('banned_access_attempt', {
        ip: request.ip,
        userId: request.user?.userId,
      });
      return reply.status(403).send({ error: 'account_banned' });
    }
    if (err.code === 'MAINTENANCE') {
      return reply.status(503).send({ error: 'server_maintenance' });
    }
    return reply.status(401).send({ error: 'unauthorized' });
  }
});

fastify.get('/api/health', async () => {
  return { status: 'ok' };
});

fastify.get('/api/servers', async () => getServersListAsync());

await fastify.register(authRoutes, { prefix: '/api/auth' });
await fastify.register(gameRoutes, { prefix: '/api/game' });
await fastify.register(employeesRoutes, { prefix: '/api/employees' });
await fastify.register(projectsRoutes, { prefix: '/api/projects' });
await fastify.register(talentsRoutes, { prefix: '/api/talents' });
await fastify.register(talentTreeRoutes, { prefix: '/api/talent-tree' });
await fastify.register(holdingRoutes, { prefix: '/api/holding' });
await fastify.register(achievementsRoutes, { prefix: '/api/achievements' });
await fastify.register(rankingRoutes, { prefix: '/api/ranking' });
await fastify.register(officesRoutes, { prefix: '/api/offices' });
await fastify.register(companiesRoutes, { prefix: '/api/companies' });
await fastify.register(chatRoutes, { prefix: '/api/chat' });
await fastify.register(marketRoutes, { prefix: '/api/market' });
await fastify.register(notificationsRoutes, { prefix: '/api/notifications' });
await fastify.register(newsRoutes, { prefix: '/api/news' });
await fastify.register(spaceConquestRoutes, { prefix: '/api/space-conquest' });
await fastify.register(worldContractRoutes, { prefix: '/api/world-contract' });
await fastify.register(donationsRoutes, { prefix: '/api/donations' });
await fastify.register(pvpRoutes, { prefix: '/api/pvp' });

import adminRoutes from './admin/routes.js';
await fastify.register(adminRoutes, { prefix: '/api/admin' });

export default fastify;
