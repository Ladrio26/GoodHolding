import * as achievementsController from '../controllers/achievements.controller.js';

async function achievementsRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: achievementsController.list,
  });
  fastify.post('/claim', {
    preHandler: [fastify.authenticate],
    handler: achievementsController.claim,
  });
}

export default achievementsRoutes;
