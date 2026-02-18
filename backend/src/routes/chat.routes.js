import * as chatController from '../controllers/chat.controller.js';

async function chatRoutes(fastify) {
  fastify.get('/messages', {
    preHandler: [fastify.authenticate],
    handler: chatController.list,
  });
  fastify.post('/messages', {
    preHandler: [fastify.authenticate],
    handler: chatController.send,
  });
}

export default chatRoutes;
