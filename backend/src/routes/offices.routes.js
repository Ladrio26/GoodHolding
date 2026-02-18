import * as officesController from '../controllers/offices.controller.js';

async function officesRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: officesController.list,
  });
  fastify.post('/buy', {
    preHandler: [fastify.authenticate],
    handler: officesController.buy,
  });
}

export default officesRoutes;
