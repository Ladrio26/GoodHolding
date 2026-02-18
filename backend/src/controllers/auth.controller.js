import bcrypt from 'bcrypt';
import * as userRepository from '../repositories/user.repository.js';
import * as companiesOwnedRepository from '../repositories/companiesOwned.repository.js';
import * as refreshTokenRepository from '../repositories/refreshToken.repository.js';
import { isServerIdValid, getServerConfig } from '../config/servers.js';
import { isServerIdValidAsync, getDynamicServerConfig } from '../lib/DbFactory.js';
import { buildServerPayload, buildServerPayloadAsync } from '../lib/ServerContext.js';

const ACCESS_TOKEN_EXPIRES_IN = '30m';

function getClientMeta(request) {
  return {
    ip: request.ip,
    userAgent: request.headers?.['user-agent'],
  };
}

export async function register(request, reply) {
  const { email, password, pseudo, server_id } = request.body || {};
  if (!email || !password) {
    return reply.code(400).send({ error: 'email and password required' });
  }
  if (!server_id || !(isServerIdValid(server_id) || (await isServerIdValidAsync(server_id)))) {
    return reply.code(400).send({ error: 'server_id required and must be valid' });
  }
  const serverConfig = getServerConfig(server_id) ?? (await getDynamicServerConfig(server_id));
  if (serverConfig?.status === 'maintenance') {
    return reply.code(503).send({ error: 'server maintenance, registration disabled' });
  }
  if (serverConfig?.status === 'offline') {
    return reply.code(503).send({ error: 'server offline' });
  }

  const pseudoTrimmed = pseudo ? String(pseudo).trim() : null;
  if (!pseudoTrimmed) {
    return reply.code(400).send({ error: 'pseudo required' });
  }

  const db = await request.server.getGameDb(server_id);

  const existing = await userRepository.findUserByEmail(db, email);
  if (existing) {
    return reply.code(409).send({ error: 'email already registered' });
  }
  const existingPseudo = await userRepository.findUserByPseudo(db, pseudoTrimmed);
  if (existingPseudo) {
    return reply.code(409).send({ error: 'pseudo already taken' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const userId = await userRepository.createUser(db, email, passwordHash, pseudoTrimmed, server_id);
  await userRepository.createCompanyForUser(db, userId);

  const firstCompany = await companiesOwnedRepository.getFirstByUserId(db, userId);
  const serverPayload = await buildServerPayloadAsync(server_id);
  const payload = {
    userId,
    email,
    pseudo: pseudoTrimmed,
    activeCompanyId: firstCompany?.id ?? null,
    isAdmin: false,
    ...serverPayload,
  };
  const accessToken = request.server.jwt.sign(payload, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
  const refreshToken = refreshTokenRepository.createToken();
  const { ip, userAgent } = getClientMeta(request);
  await refreshTokenRepository.create(db, userId, refreshToken, ip, userAgent);

  return reply.code(201).send({
    accessToken,
    refreshToken,
    expiresIn: 1800,
  });
}

export async function login(request, reply) {
  const { pseudo, password, server_id } = request.body || {};
  if (!server_id || !(isServerIdValid(server_id) || (await isServerIdValidAsync(server_id)))) {
    return reply.code(400).send({ error: 'server_id required and must be valid' });
  }
  const serverConfig = getServerConfig(server_id) ?? (await getDynamicServerConfig(server_id));
  if (serverConfig?.status === 'offline') {
    return reply.code(503).send({ error: 'server offline' });
  }

  const pseudoTrimmed = pseudo ? String(pseudo).trim() : '';
  if (!pseudoTrimmed || !password) {
    return reply.code(400).send({ error: 'pseudo and password required' });
  }

  const db = await request.server.getGameDb(server_id);

  const user = await userRepository.findUserByPseudo(db, pseudoTrimmed);
  if (!user) {
    return reply.code(401).send({ error: 'invalid credentials' });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return reply.code(401).send({ error: 'invalid credentials' });
  }

  if (serverConfig?.status === 'maintenance' && !user.is_admin) {
    return reply.code(503).send({ error: 'server maintenance' });
  }

  const firstCompany = await companiesOwnedRepository.getFirstByUserId(db, user.id);
  const serverPayload = await buildServerPayloadAsync(server_id);
  const payload = {
    userId: user.id,
    email: user.email,
    pseudo: user.pseudo || null,
    activeCompanyId: firstCompany?.id ?? null,
    isAdmin: !!user.is_admin,
    ...serverPayload,
  };
  const accessToken = request.server.jwt.sign(payload, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
  const refreshToken = refreshTokenRepository.createToken();
  const { ip, userAgent } = getClientMeta(request);
  await refreshTokenRepository.create(db, user.id, refreshToken, ip, userAgent);

  return reply.send({
    accessToken,
    refreshToken,
    expiresIn: 1800,
  });
}

export async function refresh(request, reply) {
  const { refresh_token, server_id } = request.body || {};
  if (!refresh_token || !server_id || !(isServerIdValid(server_id) || (await isServerIdValidAsync(server_id)))) {
    return reply.code(400).send({ error: 'refresh_token and server_id required' });
  }
  const db = await request.server.getGameDb(server_id);
  const userId = await refreshTokenRepository.findAndRevoke(db, refresh_token);
  if (!userId) {
    return reply.code(401).send({ error: 'invalid or expired refresh token' });
  }
  const [users] = await db.query(
    'SELECT id, email, pseudo, banned_at, is_admin FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  const user = users?.[0];
  if (!user || user.banned_at) {
    return reply.code(403).send({ error: 'account_banned' });
  }
  const firstCompany = await companiesOwnedRepository.getFirstByUserId(db, userId);
  const serverPayload = await buildServerPayloadAsync(server_id);
  const payload = {
    userId: user.id,
    email: user.email,
    pseudo: user.pseudo || null,
    activeCompanyId: firstCompany?.id ?? null,
    isAdmin: !!user.is_admin,
    ...serverPayload,
  };
  const accessToken = request.server.jwt.sign(payload, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
  const newRefreshToken = refreshTokenRepository.createToken();
  const { ip, userAgent } = getClientMeta(request);
  await refreshTokenRepository.create(db, userId, newRefreshToken, ip, userAgent);

  return reply.send({
    accessToken,
    refreshToken: newRefreshToken,
    expiresIn: 1800,
  });
}

export async function logout(request, reply) {
  const { refresh_token, server_id } = request.body || {};
  if (refresh_token && server_id && (isServerIdValid(server_id) || (await isServerIdValidAsync(server_id)))) {
    try {
      const db = await request.server.getGameDb(server_id);
      await refreshTokenRepository.findAndRevoke(db, refresh_token);
    } catch {
      /* ignore */
    }
  }
  return reply.send({ ok: true });
}

export async function updatePseudo(request, reply) {
  const { userId } = request.user || {};
  const { pseudo } = request.body || {};
  const db = request.db;

  const pseudoTrimmed = pseudo ? String(pseudo).trim() : '';
  if (!userId) {
    return reply.code(401).send({ error: 'unauthorized' });
  }
  if (!pseudoTrimmed) {
    return reply.code(400).send({ error: 'pseudo required' });
  }

  const existing = await userRepository.findUserByPseudo(db, pseudoTrimmed);
  if (existing && existing.id !== userId) {
    return reply.code(409).send({ error: 'pseudo already taken' });
  }

  await userRepository.updateUserPseudo(db, userId, pseudoTrimmed);

  return reply.send({ pseudo: pseudoTrimmed });
}
