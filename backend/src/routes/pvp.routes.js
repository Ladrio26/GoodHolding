import * as pvpController from '../controllers/pvp.controller.js';

async function pvpRoutes(fastify) {
  fastify.get('/status', {
    preHandler: [fastify.authenticate],
    handler: pvpController.status,
  });
  fastify.get('/targets', {
    preHandler: [fastify.authenticate],
    handler: pvpController.targets,
  });
  fastify.get('/history', {
    preHandler: [fastify.authenticate],
    handler: pvpController.history,
  });
  fastify.post('/attack', {
    preHandler: [fastify.authenticate],
    handler: pvpController.launchAttack,
  });
  fastify.get('/attack/:id', {
    preHandler: [fastify.authenticate],
    handler: pvpController.getAttack,
  });
  fastify.post('/attack/:id/invest', {
    preHandler: [fastify.authenticate],
    handler: pvpController.invest,
  });
}

export default pvpRoutes;
