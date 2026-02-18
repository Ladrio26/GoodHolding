import * as employeesController from '../controllers/employees.controller.js';

async function employeesRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: employeesController.list,
  });
  fastify.post('/hire', {
    preHandler: [fastify.authenticate],
    handler: employeesController.hire,
  });
}

export default employeesRoutes;
