/**
 * Plugin MySQL multi-serveurs.
 * Crée un pool par serveur (whitelist) et fournit getGameDb(serverId).
 * fastify.mysql reste le pool du premier serveur (s1) pour compatibilité initDb.
 */
import fp from 'fastify-plugin';
import { getPoolForServer } from '../lib/DbFactory.js';
import SERVERS from '../config/servers.js';

async function mysqlMultiPlugin(fastify) {
  const serverIds = Object.keys(SERVERS);
  const defaultServerId = serverIds[0] || 's1';

  fastify.decorate('getGameDb', async (serverId) => {
    return getPoolForServer(serverId);
  });

  fastify.decorate('getDefaultServerId', () => defaultServerId);

  // Pool par défaut = premier serveur (pour initDb, seeds, backward compat)
  const defaultPool = await getPoolForServer(defaultServerId);
  fastify.decorate('mysql', defaultPool);

  fastify.addHook('onClose', async () => {
    const { closeAllPools } = await import('../lib/DbFactory.js');
    await closeAllPools();
  });
}

export default fp(mysqlMultiPlugin, { name: 'mysql-multi' });
