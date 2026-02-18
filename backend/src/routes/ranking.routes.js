import * as rankingController from '../controllers/ranking.controller.js';

async function rankingRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: rankingController.list,
  });
}

export default rankingRoutes;
