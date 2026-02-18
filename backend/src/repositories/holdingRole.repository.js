import { getDb } from '../lib/getDb.js';
/**
 * Rôles personnalisés des holdings (Bras droit + rôles créés par le propriétaire).
 */

export async function createRole(fastify, holdingId, data) {
  const {
    name,
    can_manage_join_requests = 0,
    can_buy_upgrades = 0,
    can_exclude_member = 0,
    can_change_roles = 0,
    can_create_roles = 0,
  } = data ?? {};
  const [result] = await getDb(fastify).query(
    `INSERT INTO holding_roles (
      holding_id, name,
      can_manage_join_requests, can_buy_upgrades, can_exclude_member,
      can_change_roles, can_create_roles, is_bras_droit
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      holdingId,
      (name || '').trim(),
      can_manage_join_requests ? 1 : 0,
      can_buy_upgrades ? 1 : 0,
      can_exclude_member ? 1 : 0,
      can_change_roles ? 1 : 0,
      can_create_roles ? 1 : 0,
    ]
  );
  return result.insertId;
}

export async function getRolesByHolding(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT id, holding_id, name,
       can_manage_join_requests, can_buy_upgrades, can_exclude_member,
       can_change_roles, can_create_roles, is_bras_droit
     FROM holding_roles WHERE holding_id = ? ORDER BY is_bras_droit DESC, name ASC`,
    [holdingId]
  );
  return rows ?? [];
}

export async function getRoleById(fastify, roleId, holdingId = null) {
  let sql = 'SELECT * FROM holding_roles WHERE id = ?';
  const params = [roleId];
  if (holdingId != null) {
    sql += ' AND holding_id = ?';
    params.push(holdingId);
  }
  const [rows] = await getDb(fastify).query(sql, params);
  return rows?.[0] ?? null;
}

export async function updateRole(fastify, roleId, holdingId, data) {
  const r = await getRoleById(fastify, roleId, holdingId);
  if (!r) return false;
  if (r.is_bras_droit) {
    // On peut seulement mettre à jour le nom et les perms, pas supprimer
  }
  const {
    name,
    can_manage_join_requests,
    can_buy_upgrades,
    can_exclude_member,
    can_change_roles,
    can_create_roles,
  } = data ?? {};
  const updates = [];
  const params = [];
  if (name !== undefined) {
    updates.push('name = ?');
    params.push(String(name).trim());
  }
  if (can_manage_join_requests !== undefined) {
    updates.push('can_manage_join_requests = ?');
    params.push(can_manage_join_requests ? 1 : 0);
  }
  if (can_buy_upgrades !== undefined) {
    updates.push('can_buy_upgrades = ?');
    params.push(can_buy_upgrades ? 1 : 0);
  }
  if (can_exclude_member !== undefined) {
    updates.push('can_exclude_member = ?');
    params.push(can_exclude_member ? 1 : 0);
  }
  if (can_change_roles !== undefined) {
    updates.push('can_change_roles = ?');
    params.push(can_change_roles ? 1 : 0);
  }
  if (can_create_roles !== undefined) {
    updates.push('can_create_roles = ?');
    params.push(can_create_roles ? 1 : 0);
  }
  if (updates.length === 0) return true;
  params.push(roleId, holdingId);
  await getDb(fastify).query(
    `UPDATE holding_roles SET ${updates.join(', ')} WHERE id = ? AND holding_id = ?`,
    params
  );
  return true;
}

export async function deleteRole(fastify, roleId, holdingId) {
  const r = await getRoleById(fastify, roleId, holdingId);
  if (!r) return false;
  if (r.is_bras_droit) return false; // ne jamais supprimer le Bras droit
  const [result] = await getDb(fastify).query(
    'DELETE FROM holding_roles WHERE id = ? AND holding_id = ?',
    [roleId, holdingId]
  );
  if (result.affectedRows > 0) {
    const brasDroit = (await getRolesByHolding(fastify, holdingId)).find(
      (x) => x.is_bras_droit
    );
    if (brasDroit) {
      await getDb(fastify).query(
        'UPDATE holding_members SET role_id = ? WHERE holding_id = ? AND role_id = ?',
        [brasDroit.id, holdingId, roleId]
      );
    }
  }
  return result.affectedRows > 0;
}

export async function getBrasDroitRoleId(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id FROM holding_roles WHERE holding_id = ? AND is_bras_droit = 1 LIMIT 1',
    [holdingId]
  );
  return rows?.[0]?.id ?? null;
}
