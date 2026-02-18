import * as marketController from '../controllers/market.controller.js';

async function marketRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: marketController.list,
  });
  fastify.post('/create', {
    preHandler: [fastify.authenticate],
    handler: marketController.create,
  });
  fastify.post('/buy', {
    preHandler: [fastify.authenticate],
    handler: marketController.buy,
  });
  fastify.post('/cancel', {
    preHandler: [fastify.authenticate],
    handler: marketController.cancel,
  });
  fastify.get('/history', {
    preHandler: [fastify.authenticate],
    handler: marketController.history,
  });
}

export default marketRoutes;
