import { getDb } from '../lib/getDb.js';
export async function upsertSubscription(fastify, userId, sub) {
  const endpoint = String(sub.endpoint ?? '').slice(0, 512);
  const p256dh = String(sub.keys?.p256dh ?? '').slice(0, 255);
  const auth = String(sub.keys?.auth ?? '').slice(0, 255);
  if (!endpoint || !p256dh || !auth) return;
  await getDb(fastify).query(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE p256dh = VALUES(p256dh), auth = VALUES(auth)`,
    [userId, endpoint, p256dh, auth]
  );
}

export async function deleteSubscription(fastify, userId, endpoint) {
  const ep = String(endpoint ?? '').slice(0, 512);
  if (!ep) return;
  await getDb(fastify).query(
    'DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?',
    [userId, ep]
  );
}

export async function getUserSubscriptions(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT user_id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?',
    [userId]
  );
  return (rows ?? []).map((r) => ({
    endpoint: r.endpoint,
    keys: { p256dh: r.p256dh, auth: r.auth },
  }));
}

export async function getHoldingMemberSubscriptions(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT ps.user_id, ps.endpoint, ps.p256dh, ps.auth
     FROM push_subscriptions ps
     JOIN holding_members hm ON hm.user_id = ps.user_id AND hm.left_at IS NULL
     WHERE hm.holding_id = ?`,
    [holdingId]
  );
  const byUser = new Map();
  for (const r of rows ?? []) {
    const sub = { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } };
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
    byUser.get(r.user_id).push(sub);
  }
  return byUser;
}

export async function getAllSubscriptions(fastify, limit = 10000) {
  const [rows] = await getDb(fastify).query(
    'SELECT user_id, endpoint, p256dh, auth FROM push_subscriptions LIMIT ?',
    [limit]
  );
  const byUser = new Map();
  for (const r of rows ?? []) {
    const sub = { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } };
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
    byUser.get(r.user_id).push(sub);
  }
  return byUser;
}
