/**
 * Obtient le pool MySQL - strict, jamais de fallback silencieux.
 * - ctx pool (ctx.query) : retourne ctx
 * - ctx = request : exige ctx.db (authenticate l'a défini)
 * - ctx = fastify : exige ctx.mysql (init, seeds)
 */
export function getDb(ctx) {
  if (!ctx) throw new Error('getDb: context required');
  if (typeof ctx.query === 'function') return ctx;
  if (ctx.db) return ctx.db;
  if (ctx.mysql) return ctx.mysql;
  throw new Error('DB not initialized for request');
}
