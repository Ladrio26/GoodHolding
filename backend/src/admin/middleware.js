/**
 * Middleware admin : RBAC + IP + Rate limit + CSRF + headers sécurité
 */
import { createToken, validateToken } from '../lib/Csrf.js';
import { check } from '../lib/RateLimit.js';
import { logSecurity } from '../lib/AuditLog.js';
import securityConfig from '../config/security.js';

export async function adminAuth(request, reply) {
  try {
    await request.jwtVerify();
  } catch {
    await logSecurity('admin_unauthorized', {
      ip: request.ip,
      userAgent: request.headers?.['user-agent'],
    });
    return reply.status(401).send({ error: 'unauthorized' });
  }
  const user = request.user;
  if (!user?.isAdmin) {
    await logSecurity('admin_forbidden', {
      ip: request.ip,
      userId: user?.userId,
    });
    return reply.status(403).send({ error: 'forbidden' });
  }
  const allowedIps = securityConfig.admin?.allowed_ips ?? [];
  if (allowedIps.length > 0 && !allowedIps.includes(request.ip)) {
    await logSecurity('admin_ip_blocked', { ip: request.ip });
    return reply.status(403).send({ error: 'forbidden' });
  }
}

export function adminRateLimit(request, reply, done) {
  const key = `admin:${request.ip}:${request.user?.userId ?? 'anon'}`;
  const cfg = securityConfig.admin?.rate_limit ?? { window_sec: 60, max: 30 };
  const { allowed, remaining } = check(cfg, key);
  reply.header('X-RateLimit-Remaining', remaining);
  if (!allowed) {
    logSecurity('admin_rate_limit', { ip: request.ip, key });
    reply.status(429).send({ error: 'rate_limit_exceeded' });
    return;
  }
  done();
}

export function adminCsrfPost(request, reply, done) {
  const token = request.headers['x-csrf-token'] || request.body?._csrf;
  if (!validateToken(token, false)) {
    logSecurity('admin_csrf_failed', { ip: request.ip });
    reply.status(403).send({ error: 'invalid_csrf' });
    return;
  }
  done();
}

export function adminSecurityHeaders(request, reply, done) {
  reply.header('X-Frame-Options', 'DENY');
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('Referrer-Policy', 'no-referrer');
  reply.header('Content-Security-Policy', "default-src 'self'");
  done();
}

export function getCsrfToken() {
  return createToken();
}
