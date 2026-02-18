import * as authController from '../controllers/auth.controller.js';

async function authRoutes(fastify) {
  fastify.post('/register', authController.register);
  fastify.post('/login', authController.login);
  fastify.post('/refresh', authController.refresh);
  fastify.post('/logout', authController.logout);
  fastify.post('/me/pseudo', {
    preHandler: [fastify.authenticate],
    handler: authController.updatePseudo,
  });
}

export default authRoutes;
