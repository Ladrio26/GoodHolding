import * as spaceConquestController from '../controllers/spaceConquest.controller.js';

async function spaceConquestRoutes(fastify) {
  fastify.get('/summary', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.summary,
  });
  fastify.get('/rockets', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.listRockets,
  });
  fastify.post('/rockets/build', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.buildRocket,
  });
  fastify.post('/rockets/rename', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.renameRocket,
  });
  fastify.post('/rockets/delete', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.deleteRocket,
  });
  fastify.post('/rockets/upgrade', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.upgradeRocket,
  });
  fastify.get('/rockets/upgrade-preview', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.upgradeRocketPreview,
  });
  fastify.get('/astronauts', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.listAstronauts,
  });
  fastify.post('/astronauts/hire', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.hireAstronaut,
  });
  fastify.get('/astronauts/hire-preview', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.hireAstronautPreview,
  });
  fastify.get('/zones', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.getZones,
  });
  fastify.get('/shop', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.getShop,
  });
  fastify.post('/shop/buy', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.buyShopOffer,
  });
  fastify.post('/missions/launch', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.launchMission,
  });
  fastify.post('/missions/cancel', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.cancelMission,
  });
  fastify.get('/missions/launch-preview', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.launchMissionPreview,
  });
  fastify.get('/missions/history', {
    preHandler: [fastify.authenticate],
    handler: spaceConquestController.missionHistory,
  });
}

export default spaceConquestRoutes;
