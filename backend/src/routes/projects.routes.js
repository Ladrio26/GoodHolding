import * as projectsController from '../controllers/projects.controller.js';

async function projectsRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: projectsController.list,
  });
  fastify.post('/start', {
    preHandler: [fastify.authenticate],
    handler: projectsController.start,
  });
  fastify.post('/cancel', {
    preHandler: [fastify.authenticate],
    handler: projectsController.cancel,
  });
}

export default projectsRoutes;
