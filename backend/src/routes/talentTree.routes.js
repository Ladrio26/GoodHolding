import * as talentTreeController from '../controllers/talentTree.controller.js';

async function talentTreeRoutes(fastify) {
  fastify.get('/', {
    onRequest: [fastify.authenticate],
    handler: talentTreeController.getTree,
  });
  fastify.post('/buy', {
    onRequest: [fastify.authenticate],
    handler: talentTreeController.buy,
  });
  fastify.post('/reset', {
    onRequest: [fastify.authenticate],
    handler: talentTreeController.reset,
  });
}

export default talentTreeRoutes;
