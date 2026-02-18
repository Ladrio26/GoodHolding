/**
 * Rate limit - fenêtre glissante simple (stockage mémoire)
 * En prod, utiliser admin_rate_limits en DB pour persistance
 */
const store = new Map(); // key -> { count, windowStart }

export function check(config, key) {
  const { window_sec, max } = config;
  const now = Date.now();
  const windowMs = window_sec * 1000;
  const rec = store.get(key);
  if (!rec) {
    store.set(key, { count: 1, windowStart: now });
    return { allowed: true, remaining: max - 1 };
  }
  if (now - rec.windowStart > windowMs) {
    store.set(key, { count: 1, windowStart: now });
    return { allowed: true, remaining: max - 1 };
  }
  rec.count++;
  const allowed = rec.count <= max;
  return { allowed, remaining: Math.max(0, max - rec.count) };
}
