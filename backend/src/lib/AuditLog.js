/**
 * Journalisation des actions admin + événements sécurité
 */
import { getMasterPool } from './MasterDb.js';

/** Événements sécurité (serverSig invalid, admin denied, rate limit, etc.) */
export async function logSecurity(action, payload = {}) {
  try {
    const pool = await getMasterPool();
    await pool.execute(
      `INSERT INTO admin_audit_log (admin_user_id, action, server_id_target, target_id, payload_json, ip, user_agent)
       VALUES (NULL, ?, NULL, NULL, ?, ?, ?)`,
      [
        `security:${action}`,
        JSON.stringify(payload),
        payload.ip ?? null,
        payload.userAgent ? String(payload.userAgent).slice(0, 500) : null,
      ]
    );
  } catch (e) {
    console.error('AuditLog security error:', e);
  }
}

export async function log(data) {
  const {
    adminUserId = null,
    action,
    serverIdTarget = null,
    targetId = null,
    payloadJson = null,
    ip = null,
    userAgent = null,
  } = data;
  try {
    const pool = await getMasterPool();
    await pool.execute(
      `INSERT INTO admin_audit_log (admin_user_id, action, server_id_target, target_id, payload_json, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        adminUserId,
        action,
        serverIdTarget,
        targetId,
        payloadJson ? JSON.stringify(payloadJson) : null,
        ip,
        userAgent ? String(userAgent).slice(0, 500) : null,
      ]
    );
  } catch (e) {
    console.error('AuditLog error:', e);
  }
}
