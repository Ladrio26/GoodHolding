import * as notificationsController from '../controllers/notifications.controller.js';

export default async function notificationsRoutes(fastify) {
  fastify.get('/vapidPublicKey', notificationsController.getVapidPublicKey);
  fastify.post('/subscribe', {
    preHandler: [fastify.authenticate],
    handler: notificationsController.subscribe,
  });
  fastify.post('/unsubscribe', {
    preHandler: [fastify.authenticate],
    handler: notificationsController.unsubscribe,
  });
  fastify.get('/status', {
    preHandler: [fastify.authenticate],
    handler: notificationsController.getStatus,
  });
}
