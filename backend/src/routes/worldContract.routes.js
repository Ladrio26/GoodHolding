import * as worldContractController from '../controllers/worldContract.controller.js';

export default async function worldContractRoutes(fastify) {
  fastify.get('/current', {
    preHandler: [fastify.authenticate],
    handler: worldContractController.current,
  });
  fastify.post('/invest', {
    preHandler: [fastify.authenticate],
    handler: worldContractController.invest,
  });
  fastify.get('/history', {
    preHandler: [fastify.authenticate],
    handler: worldContractController.history,
  });
}
