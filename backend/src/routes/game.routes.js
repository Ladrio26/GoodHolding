import * as gameController from '../controllers/game.controller.js';

async function gameRoutes(fastify) {
  fastify.get('/state', {
    preHandler: [fastify.authenticate],
    handler: gameController.getState,
  });
  fastify.post('/spin', {
    preHandler: [fastify.authenticate],
    handler: gameController.spinWheel,
  });
}

export default gameRoutes;
