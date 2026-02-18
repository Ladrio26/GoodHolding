import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import env from '../config/env.js';

async function jwtPlugin(fastify) {
  await fastify.register(jwt, {
    secret: env.jwtSecret,
    cookie: {
      cookieName: 'token',
      signed: false,
    },
    verify: {
      // Priorité : en-tête Authorization (Bearer) puis cookie (pour compatibilité)
      extractToken: (request) => {
        const authHeader = request.headers?.authorization;
        if (authHeader && /^Bearer\s+/i.test(authHeader)) {
          return authHeader.slice(7).trim();
        }
        const cookieName = 'token';
        const cookieHeader = request.headers?.cookie;
        if (cookieHeader) {
          const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${cookieName}=([^;]*)`));
          if (match) return decodeURIComponent(match[1].trim());
        }
        return null;
      },
    },
  });
}

export default fp(jwtPlugin);
