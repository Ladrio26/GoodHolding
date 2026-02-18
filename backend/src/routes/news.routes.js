import * as pushService from '../services/push.service.js';

export default async function newsRoutes(fastify) {
  fastify.post('/publish', {
    preHandler: [
      async (request, reply) => {
        const token = request.headers['x-admin-token'] || request.headers['authorization']?.replace(/^Bearer\s+/i, '');
        const adminToken = process.env.ADMIN_TOKEN;
        if (!adminToken || token !== adminToken) {
          return reply.status(403).send({ error: 'forbidden' });
        }
      },
    ],
    handler: async (request, reply) => {
      const { title, body } = request.body ?? {};
      if (!title) {
        return reply.status(400).send({ error: 'title required' });
      }
      const [result] = await fastify.mysql.query(
        'INSERT INTO news (title, body) VALUES (?, ?)',
        [title, body || '']
      );
      const newsId = result.insertId;
      await pushService.sendToAll(fastify, {
        title: '📰 Nouvelle news',
        body: title,
        url: '/news',
        tag: 'news',
        data: { newsId },
      });
      return reply.status(201).send({ id: newsId, title, published: true });
    },
  });
}
