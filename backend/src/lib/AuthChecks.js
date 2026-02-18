/**
 * Vérifications d'authentification (banni, maintenance, etc.)
 */
import { getServerConfig } from '../config/servers.js';

export async function checkBanned(db, userId) {
  const [rows] = await db.query(
    'SELECT banned_at, is_admin FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  const u = rows?.[0];
  if (u?.banned_at) {
    const err = new Error('User banned');
    err.code = 'USER_BANNED';
    throw err;
  }
  return { isAdmin: !!u?.is_admin };
}

export function checkMaintenance(serverId, isAdmin) {
  const cfg = getServerConfig(serverId);
  if (cfg?.status === 'maintenance' && !isAdmin) {
    const err = new Error('Server maintenance');
    err.code = 'MAINTENANCE';
    throw err;
  }
}
