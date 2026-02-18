import * as chatRepository from '../repositories/chat.repository.js';

export async function list(request, reply) {
  const limit = Math.min(parseInt(request.query?.limit, 10) || 100, 200);
  const beforeId = request.query?.before ? parseInt(request.query.before, 10) : null;
  const messages = await chatRepository.getRecentMessages(request, limit, beforeId);
  return { messages };
}

export async function send(request, reply) {
  const { userId } = request.user;
  const { message } = request.body || {};
  const id = await chatRepository.insertMessage(request, userId, message);
  if (id == null) {
    return reply.status(400).send({ error: 'message required (max 500 chars)' });
  }
  return reply.status(201).send({ id });
}
