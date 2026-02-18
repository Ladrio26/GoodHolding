import * as donationsController from '../controllers/donations.controller.js';

async function donationsRoutes(fastify) {
  fastify.get('/search', {
    preHandler: [fastify.authenticate],
    handler: donationsController.searchReceivers,
  });
  fastify.get('/limits', {
    preHandler: [fastify.authenticate],
    handler: donationsController.getLimits,
  });
  fastify.post('/execute', {
    preHandler: [fastify.authenticate],
    handler: donationsController.execute,
  });
}

export default donationsRoutes;
