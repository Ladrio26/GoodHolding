import * as holdingController from '../controllers/holding.controller.js';
import * as holdingCompanyController from '../controllers/holdingCompany.controller.js';

async function holdingRoutes(fastify) {
  fastify.post('/create', {
    preHandler: [fastify.authenticate],
    handler: holdingController.create,
  });
  fastify.post('/join', {
    preHandler: [fastify.authenticate],
    handler: holdingController.join,
  });
  fastify.post('/leave', {
    preHandler: [fastify.authenticate],
    handler: holdingController.leave,
  });
  fastify.get('/me', {
    preHandler: [fastify.authenticate],
    handler: holdingController.me,
  });
  fastify.get('/ranking', {
    preHandler: [fastify.authenticate],
    handler: holdingController.ranking,
  });
  fastify.get('/join-requests', {
    preHandler: [fastify.authenticate],
    handler: holdingController.listJoinRequests,
  });
  fastify.get('/join-requests/me', {
    preHandler: [fastify.authenticate],
    handler: holdingController.myJoinRequests,
  });
  fastify.post('/join-requests/handle', {
    preHandler: [fastify.authenticate],
    handler: holdingController.handleJoinRequest,
  });
  fastify.post('/contribution', {
    preHandler: [fastify.authenticate],
    handler: holdingController.contribution,
  });
  fastify.get('/infrastructures', {
    preHandler: [fastify.authenticate],
    handler: holdingController.listInfrastructures,
  });
  fastify.post('/infrastructures/buy', {
    preHandler: [fastify.authenticate],
    handler: holdingController.buyInfrastructure,
  });
  fastify.get('/upgrades', {
    preHandler: [fastify.authenticate],
    handler: holdingController.listUpgrades,
  });
  fastify.post('/upgrades/buy', {
    preHandler: [fastify.authenticate],
    handler: holdingController.buyUpgrade,
  });
  fastify.post('/members/set-role', {
    preHandler: [fastify.authenticate],
    handler: holdingController.setMemberRole,
  });
  fastify.put('/members/:userId/role', {
    preHandler: [fastify.authenticate],
    handler: holdingController.setMemberRoleId,
  });
  fastify.post('/members/:userId/exclude', {
    preHandler: [fastify.authenticate],
    handler: holdingController.excludeMember,
  });
  fastify.get('/roles', {
    preHandler: [fastify.authenticate],
    handler: holdingController.listRoles,
  });
  fastify.post('/roles', {
    preHandler: [fastify.authenticate],
    handler: holdingController.createRole,
  });
  fastify.put('/roles/:id', {
    preHandler: [fastify.authenticate],
    handler: holdingController.updateRole,
  });
  fastify.delete('/roles/:id', {
    preHandler: [fastify.authenticate],
    handler: holdingController.deleteRole,
  });
  fastify.post('/rename', {
    preHandler: [fastify.authenticate],
    handler: holdingController.rename,
  });
  fastify.get('/shares', {
    preHandler: [fastify.authenticate],
    handler: holdingController.getShares,
  });
  fastify.get('/company/employees', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.listEmployees,
  });
  fastify.post('/company/employees/hire', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.hireEmployee,
  });
  fastify.get('/company/projects', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.listProjects,
  });
  fastify.post('/company/projects/start', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.startProject,
  });
  fastify.post('/company/projects/complete', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.completeProject,
  });
  fastify.post('/company/projects/cancel', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.cancelProject,
  });
  fastify.get('/company/offices', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.listOffices,
  });
  fastify.post('/company/offices/buy', {
    preHandler: [fastify.authenticate],
    handler: holdingCompanyController.buyOffice,
  });
  fastify.get('/event', {
    preHandler: [fastify.authenticate],
    handler: holdingController.eventGet,
  });
  fastify.post('/event/contribute', {
    preHandler: [fastify.authenticate],
    handler: holdingController.eventContribute,
  });
  fastify.get('/chat/messages', {
    preHandler: [fastify.authenticate],
    handler: holdingController.chatList,
  });
  fastify.post('/chat/messages', {
    preHandler: [fastify.authenticate],
    handler: holdingController.chatSend,
  });
}

export default holdingRoutes;
