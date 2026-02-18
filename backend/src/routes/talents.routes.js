import * as talentsController from '../controllers/talents.controller.js';

async function talentsRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: talentsController.list,
  });
  fastify.post('/buy', {
    preHandler: [fastify.authenticate],
    handler: talentsController.buy,
  });
  fastify.post('/reset', {
    preHandler: [fastify.authenticate],
    handler: talentsController.reset,
  });
}

export default talentsRoutes;
