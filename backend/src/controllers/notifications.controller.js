import * as pushRepository from '../repositories/push.repository.js';
import * as pushService from '../services/push.service.js';
import env from '../config/env.js';

export async function getVapidPublicKey(request, reply) {
  const key = pushService.isPushEnabled() ? env.vapidPublicKey : null;
  return reply.send({ publicKey: key });
}

export async function subscribe(request, reply) {
  const { userId } = request.user;
  const { endpoint, keys } = request.body ?? {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return reply.status(400).send({ error: 'endpoint and keys.p256dh, keys.auth required' });
  }
  await pushRepository.upsertSubscription(request, userId, { endpoint, keys });
  return reply.status(201).send({ subscribed: true });
}

export async function unsubscribe(request, reply) {
  const { userId } = request.user;
  const { endpoint } = request.body ?? {};
  if (!endpoint) {
    return reply.status(400).send({ error: 'endpoint required' });
  }
  await pushRepository.deleteSubscription(request, userId, endpoint);
  return reply.send({ unsubscribed: true });
}

export async function getStatus(request, reply) {
  const { userId } = request.user;
  const subs = await pushRepository.getUserSubscriptions(request, userId);
  return reply.send({
    enabled: subs.length > 0,
    subscriptionsCount: subs.length,
  });
}
