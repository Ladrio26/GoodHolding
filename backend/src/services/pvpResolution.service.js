import * as pvpRepository from '../repositories/pvp.repository.js';

/**
 * Résout les attaques PvP dont resolve_at <= now.
 * À appeler toutes les minutes (cron).
 * @param {import('fastify').FastifyInstance} fastify
 * @returns {Promise<{ resolved: string[] }>}
 */
export async function resolveDuePvpAttacks(fastify) {
  const resolved = [];
  let pending;
  try {
    pending = await pvpRepository.getPendingResolutions(fastify);
  } catch (e) {
    if (e.code === 'ER_NO_SUCH_TABLE') return { resolved: [] };
    throw e;
  }
  for (const attack of pending) {
    const prob = Number(attack.success_probability ?? 0.5);
    const success = Math.random() < prob;
    try {
      await pvpRepository.resolveAttack(fastify, attack.id, success);
      resolved.push(attack.id);
    } catch (err) {
      fastify.log.error(err, { attackId: attack.id }, 'pvp resolve attack error');
    }
  }
  return { resolved };
}
