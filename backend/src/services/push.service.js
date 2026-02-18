/**
 * Service Web Push : envoi de notifications navigateur.
 * VAPID keys requises (env) — sinon envoi désactivé.
 */

import webpush from 'web-push';
import * as pushRepository from '../repositories/push.repository.js';

let vapidConfigured = false;

export function configureWebPush(env) {
  const { vapidPublicKey, vapidPrivateKey, vapidEmail } = env ?? {};
  if (vapidPublicKey && vapidPrivateKey) {
    try {
      webpush.setVapidDetails(
        vapidEmail || 'mailto:admin@example.com',
        vapidPublicKey,
        vapidPrivateKey
      );
      vapidConfigured = true;
    } catch (e) {
      console.warn('[push] VAPID configuration failed:', e.message);
    }
  } else {
    console.warn('[push] VAPID keys not configured — Web Push disabled');
  }
}

export function isPushEnabled() {
  return vapidConfigured;
}

async function sendToSubscription(fastify, subscription, payload, userId = null) {
  if (!vapidConfigured) return { ok: false, removed: false };
  try {
    const sub = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.keys?.p256dh,
        auth: subscription.keys?.auth,
      },
    };
    await webpush.sendNotification(sub, JSON.stringify(payload));
    fastify.log.info({ userId, tag: payload.tag }, 'push sent');
    return { ok: true, removed: false };
  } catch (err) {
    const statusCode = err?.statusCode ?? err?.response?.statusCode;
    if (statusCode === 404 || statusCode === 410 || statusCode === 410) {
      fastify.log.info({ userId, endpoint: subscription.endpoint?.slice(0, 50) }, 'push subscription invalid — cleanup');
      try {
        if (userId) {
          await pushRepository.deleteSubscription(fastify, userId, subscription.endpoint);
        }
      } catch (e) {
        fastify.log.warn(e, 'push cleanup delete failed');
      }
      return { ok: false, removed: true };
    }
    fastify.log.error(err, 'push send failed');
    return { ok: false, removed: false };
  }
}

export async function sendToUser(fastify, userId, payload) {
  if (!vapidConfigured) return;
  const subs = await pushRepository.getUserSubscriptions(fastify, userId);
  if (subs.length === 0) return;
  for (const sub of subs) {
    await sendToSubscription(fastify, sub, payload, userId);
  }
}

export async function sendToHolding(fastify, holdingId, payload) {
  if (!vapidConfigured) return;
  const byUser = await pushRepository.getHoldingMemberSubscriptions(fastify, holdingId);
  for (const [userId, subs] of byUser) {
    for (const sub of subs) {
      await sendToSubscription(fastify, sub, payload, userId);
    }
  }
}

export async function sendToAll(fastify, payload, limit = 10000) {
  if (!vapidConfigured) return;
  const byUser = await pushRepository.getAllSubscriptions(fastify, limit);
  for (const [userId, subs] of byUser) {
    for (const sub of subs) {
      await sendToSubscription(fastify, sub, payload, userId);
    }
  }
}
