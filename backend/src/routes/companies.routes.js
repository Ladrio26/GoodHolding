import * as companiesController from '../controllers/companies.controller.js';

async function companiesRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    handler: companiesController.list,
  });
  fastify.post('/create', {
    preHandler: [fastify.authenticate],
    handler: companiesController.create,
  });
  fastify.post('/switch', {
    preHandler: [fastify.authenticate],
    handler: companiesController.switchCompany,
  });
  fastify.patch('/:companyId/rename', {
    preHandler: [fastify.authenticate],
    handler: companiesController.rename,
  });
}

export default companiesRoutes;
