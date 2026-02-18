/**
 * Contexte serveur verrouillé - Node.js (JWT-based).
 * Le serverId est stocké dans le JWT et ne doit jamais être fourni par GET/POST sur pages auth.
 * Signature HMAC optionnelle pour anti-falsification (si APP_SECRET défini).
 */
import crypto from 'crypto';
import { isServerIdValid } from '../config/servers.js';

const APP_SECRET = process.env.APP_SECRET || process.env.JWT_SECRET || 'DEV_SECRET';

/**
 * Génère la signature HMAC pour un serverId
 */
function signServerId(serverId) {
  return crypto.createHmac('sha256', APP_SECRET).update(serverId).digest('hex');
}

/**
 * Vérifie que la signature correspond au serverId
 */
function verifySignature(serverId, sig) {
  if (!sig) return false;
  try {
    const expected = signServerId(serverId);
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(sig, 'hex')
    );
  } catch {
    return false;
  }
}

/**
 * Valide et retourne le serverId depuis le payload JWT (request.user).
 * serverSig obligatoire - recalcul HMAC et rejet si mismatch.
 * @param {object} user - request.user (JWT payload)
 * @returns {string} serverId
 * @throws si absent ou invalide
 */
export function getServerFromRequest(user) {
  if (!user?.serverId) {
    throw new Error('Server context not set (missing serverId in token)');
  }
  const { serverId, serverSig } = user;
  if (!isServerIdValid(serverId)) {
    throw new Error('Invalid server_id in token');
  }
  if (!serverSig || !verifySignature(serverId, serverSig)) {
    throw new Error('Server signature verification failed');
  }
  return serverId;
}

/**
 * Version async : accepte aussi les serveurs dynamiques (platform_servers).
 */
export async function getServerFromRequestAsync(user) {
  if (!user?.serverId) {
    throw new Error('Server context not set (missing serverId in token)');
  }
  const { serverId, serverSig } = user;
  const { isServerIdValidAsync } = await import('./DbFactory.js');
  if (!(isServerIdValid(serverId) || (await isServerIdValidAsync(serverId)))) {
    throw new Error('Invalid server_id in token');
  }
  if (!serverSig || !verifySignature(serverId, serverSig)) {
    throw new Error('Server signature verification failed');
  }
  return serverId;
}

/**
 * Construit le payload sécurisé pour le JWT (login/register).
 */
export function buildServerPayload(serverId) {
  if (!isServerIdValid(serverId)) {
    throw new Error(`Invalid server_id: ${serverId}`);
  }
  return {
    serverId,
    serverSig: signServerId(serverId),
  };
}

/**
 * Version async : accepte aussi les serveurs dynamiques (platform_servers).
 */
export async function buildServerPayloadAsync(serverId) {
  const { isServerIdValidAsync } = await import('./DbFactory.js');
  if (!(isServerIdValid(serverId) || (await isServerIdValidAsync(serverId)))) {
    throw new Error(`Invalid server_id: ${serverId}`);
  }
  return {
    serverId,
    serverSig: signServerId(serverId),
  };
}
