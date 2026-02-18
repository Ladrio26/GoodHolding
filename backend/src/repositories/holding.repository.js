import { getDb } from '../lib/getDb.js';
export async function createHolding(fastify, userId, name) {
  const [result] = await getDb(fastify).query(
    'INSERT INTO holdings (name, owner_user_id) VALUES (?, ?)',
    [name, userId]
  );
  const holdingId = result.insertId;
  await getDb(fastify).query(
    'INSERT INTO holding_members (user_id, holding_id, role, role_id, joined_at) VALUES (?, ?, ?, NULL, CURRENT_TIMESTAMP)',
    [userId, holdingId, 'owner']
  );
  const { createRole, getBrasDroitRoleId } = await import('./holdingRole.repository.js');
  const existingBrasDroit = await getBrasDroitRoleId(fastify, holdingId);
  if (!existingBrasDroit) {
    await createRole(fastify, holdingId, {
      name: 'Bras droit',
      can_manage_join_requests: 0,
      can_buy_upgrades: 0,
      can_exclude_member: 0,
      can_change_roles: 0,
      can_create_roles: 0,
    });
    const [rows] = await getDb(fastify).query(
      'SELECT id FROM holding_roles WHERE holding_id = ? AND name = ? ORDER BY id DESC LIMIT 1',
      [holdingId, 'Bras droit']
    );
    const newRoleId = rows?.[0]?.id;
    if (newRoleId) {
      await getDb(fastify).query(
        'UPDATE holding_roles SET is_bras_droit = 0 WHERE holding_id = ? AND id != ?',
        [holdingId, newRoleId]
      );
      await getDb(fastify).query(
        'UPDATE holding_roles SET is_bras_droit = 1 WHERE id = ?',
        [newRoleId]
      );
    }
    await createRole(fastify, holdingId, {
      name: 'Membre',
      can_manage_join_requests: 0,
      can_buy_upgrades: 0,
      can_exclude_member: 0,
      can_change_roles: 0,
      can_create_roles: 0,
    });
  }
  await getDb(fastify).query(
    'INSERT IGNORE INTO holding_event_history (holding_id, last_event_day, days_without_event) VALUES (?, NULL, 0)',
    [holdingId]
  );
  return holdingId;
}

export async function getUserHolding(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT h.id, h.name, h.owner_user_id, h.treasury_euros_cents, h.created_at,
       hm.role, hm.role_id, hm.contribution_percent, hm.joined_at, hr.name AS role_name
     FROM holding_members hm
     JOIN holdings h ON h.id = hm.holding_id
     LEFT JOIN holding_roles hr ON hr.id = hm.role_id
     WHERE hm.user_id = ? AND hm.left_at IS NULL LIMIT 1`,
    [userId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    ...row,
    my_role: row.role === 'owner' ? 'owner' : (row.role_name || 'member'),
  };
}

export async function addMember(fastify, userId, holdingId) {
  const [brasRows] = await getDb(fastify).query(
    'SELECT id FROM holding_roles WHERE holding_id = ? AND is_bras_droit = 1 LIMIT 1',
    [holdingId]
  );
  const brasDroitId = brasRows?.[0]?.id ?? null;
  let roleIdToAssign = brasDroitId;
  if (brasDroitId != null) {
    const [countRows] = await getDb(fastify).query(
      'SELECT COUNT(*) AS c FROM holding_members WHERE holding_id = ? AND role != ? AND role_id = ? AND left_at IS NULL',
      [holdingId, 'owner', brasDroitId]
    );
    const count = Number(countRows?.[0]?.c ?? 0);
    if (count >= 1) {
      const [otherRows] = await getDb(fastify).query(
        'SELECT id FROM holding_roles WHERE holding_id = ? AND id != ? ORDER BY id ASC LIMIT 1',
        [holdingId, brasDroitId]
      );
      roleIdToAssign = otherRows?.[0]?.id ?? null;
      if (roleIdToAssign == null) {
        const { createRole } = await import('./holdingRole.repository.js');
        await createRole(fastify, holdingId, {
          name: 'Membre',
          can_manage_join_requests: 0,
          can_buy_upgrades: 0,
          can_exclude_member: 0,
          can_change_roles: 0,
          can_create_roles: 0,
        });
        const [membreRows] = await getDb(fastify).query(
          'SELECT id FROM holding_roles WHERE holding_id = ? AND name = ? LIMIT 1',
          [holdingId, 'Membre']
        );
        roleIdToAssign = membreRows?.[0]?.id ?? brasDroitId;
      }
    }
  }

  const [existingRows] = await getDb(fastify).query(
    'SELECT 1 FROM holding_members WHERE user_id = ? AND holding_id = ? AND left_at IS NOT NULL LIMIT 1',
    [userId, holdingId]
  );
  if (existingRows?.length) {
    await getDb(fastify).query(
      'UPDATE holding_members SET left_at = NULL, role = ?, role_id = ?, joined_at = CURRENT_TIMESTAMP WHERE user_id = ? AND holding_id = ?',
      ['member', roleIdToAssign, userId, holdingId]
    );
  } else {
    await getDb(fastify).query(
      'INSERT INTO holding_members (user_id, holding_id, role, role_id, joined_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
      [userId, holdingId, 'member', roleIdToAssign]
    );
  }
}

export async function removeMember(fastify, userId) {
  await getDb(fastify).query(
    'DELETE FROM holding_members WHERE user_id = ?',
    [userId]
  );
}

/** Marque le membre comme parti (garde ses parts, ne compte plus comme membre actif). */
export async function setMemberLeft(fastify, userId) {
  await getDb(fastify).query(
    'UPDATE holding_members SET left_at = CURRENT_TIMESTAMP WHERE user_id = ? AND left_at IS NULL',
    [userId]
  );
}

export async function getHoldingMembers(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT hm.user_id, hm.holding_id, hm.role, hm.role_id, hm.contribution_percent, u.pseudo,
       hr.name AS role_name, hr.is_bras_droit
     FROM holding_members hm
     JOIN users u ON u.id = hm.user_id
     LEFT JOIN holding_roles hr ON hr.id = hm.role_id
     WHERE hm.holding_id = ? AND hm.left_at IS NULL
     ORDER BY hm.role = 'owner' DESC, hm.user_id ASC`,
    [holdingId]
  );
  return rows ?? [];
}

/** Anciens membres (left_at IS NOT NULL) avec investissement et % de parts. */
export async function getFormerHoldingMembers(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT hm.user_id, hm.holding_id, hm.left_at, u.pseudo
     FROM holding_members hm
     JOIN users u ON u.id = hm.user_id
     WHERE hm.holding_id = ? AND hm.left_at IS NOT NULL
     ORDER BY hm.left_at DESC`,
    [holdingId]
  );
  return rows ?? [];
}

export async function updateMemberRole(fastify, holdingId, userId, role) {
  if (!['member', 'admin'].includes(role)) {
    throw new Error('invalid role');
  }
  await getDb(fastify).query(
    'UPDATE holding_members SET role = ? WHERE holding_id = ? AND user_id = ? AND role != ?',
    [role, holdingId, userId, 'owner']
  );
}

export async function updateMemberRoleId(fastify, holdingId, userId, roleId) {
  await getDb(fastify).query(
    'UPDATE holding_members SET role_id = ? WHERE holding_id = ? AND user_id = ? AND role != ?',
    [roleId, holdingId, userId, 'owner']
  );
}

export async function setOwner(fastify, holdingId, newOwnerUserId) {
  await getDb(fastify).query(
    'UPDATE holdings SET owner_user_id = ? WHERE id = ?',
    [newOwnerUserId, holdingId]
  );
  await getDb(fastify).query(
    'UPDATE holding_members SET role = ?, role_id = NULL WHERE holding_id = ? AND user_id = ?',
    ['owner', holdingId, newOwnerUserId]
  );
}

export async function updateContributionPercent(fastify, userId, percent) {
  await getDb(fastify).query(
    'UPDATE holding_members SET contribution_percent = ? WHERE user_id = ?',
    [percent, userId]
  );
}

export async function getHoldingTreasury(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT treasury_euros_cents FROM holdings WHERE id = ? LIMIT 1',
    [holdingId]
  );
  return rows[0]?.treasury_euros_cents ?? 0;
}

export async function getHoldingPassiveTick(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT last_passive_tick_ms FROM holdings WHERE id = ? LIMIT 1',
    [holdingId]
  );
  return rows[0]?.last_passive_tick_ms ?? null;
}

export async function addToHoldingTreasury(fastify, holdingId, amountCents) {
  await getDb(fastify).query(
    'UPDATE holdings SET treasury_euros_cents = treasury_euros_cents + ? WHERE id = ?',
    [amountCents, holdingId]
  );
}

export async function addPassiveTreasuryAndUpdateTick(
  fastify,
  holdingId,
  passiveCentsPerSec,
  lastPassiveTickMs,
  nowMs
) {
  if (!passiveCentsPerSec || passiveCentsPerSec <= 0) return;
  const startMs = lastPassiveTickMs ?? nowMs - 60000;
  const deltaSec = Math.max(0, (nowMs - startMs) / 1000);
  const passiveCents = Math.floor(passiveCentsPerSec * deltaSec);
  if (passiveCents <= 0) return;
  await getDb(fastify).query(
    'UPDATE holdings SET treasury_euros_cents = treasury_euros_cents + ?, last_passive_tick_ms = ? WHERE id = ?',
    [passiveCents, nowMs, holdingId]
  );
}

export async function subtractFromHoldingTreasury(fastify, holdingId, amountCents) {
  await getDb(fastify).query(
    'UPDATE holdings SET treasury_euros_cents = treasury_euros_cents - ? WHERE id = ?',
    [amountCents, holdingId]
  );
}

export async function getHoldingMemberCount(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT COUNT(*) AS cnt FROM holding_members WHERE holding_id = ? AND (left_at IS NULL)',
    [holdingId]
  );
  return Number(rows[0]?.cnt ?? 0);
}

export async function getHoldingById(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, name, owner_user_id, treasury_euros_cents, created_at FROM holdings WHERE id = ? LIMIT 1',
    [holdingId]
  );
  return rows[0] ?? null;
}

/** Liste des id de toutes les holdings (pour le spawn quotidien 18h). */
export async function getAllHoldingIds(fastify) {
  const [rows] = await getDb(fastify).query('SELECT id FROM holdings ORDER BY id ASC');
  return (rows ?? []).map((r) => r.id);
}

export async function deleteHolding(fastify, holdingId) {
  await getDb(fastify).query('DELETE FROM holdings WHERE id = ?', [holdingId]);
}

export async function updateHoldingName(fastify, holdingId, newName) {
  await getDb(fastify).query(
    'UPDATE holdings SET name = ? WHERE id = ?',
    [newName.trim(), holdingId]
  );
}

export async function findHoldingByName(fastify, name) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, name FROM holdings WHERE name = ? LIMIT 1',
    [name]
  );
  return rows[0] ?? null;
}

export async function createJoinRequest(fastify, userId, holdingId) {
  await getDb(fastify).query(
    `INSERT INTO holding_join_requests (user_id, holding_id)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE holding_id = VALUES(holding_id)`,
    [userId, holdingId]
  );
}

export async function getJoinRequestsForHolding(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT r.id, r.user_id, r.holding_id, r.created_at, u.pseudo, u.email
     FROM holding_join_requests r
     JOIN users u ON u.id = r.user_id
     WHERE r.holding_id = ?
     ORDER BY r.created_at ASC`,
    [holdingId]
  );
  return rows;
}

export async function getJoinRequestsForUser(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT r.id, r.user_id, r.holding_id, r.created_at, h.name AS holding_name
     FROM holding_join_requests r
     JOIN holdings h ON h.id = r.holding_id
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC`,
    [userId]
  );
  return rows;
}

export async function deleteJoinRequest(fastify, requestId) {
  await getDb(fastify).query(
    'DELETE FROM holding_join_requests WHERE id = ?',
    [requestId]
  );
}

export async function deleteJoinRequestsForUser(fastify, userId) {
  await getDb(fastify).query(
    'DELETE FROM holding_join_requests WHERE user_id = ?',
    [userId]
  );
}

export async function getHoldingRanking(fastify) {
  const [rows] = await getDb(fastify).query(
    `SELECT
       h.id AS holding_id,
       h.name,
       SUM(COALESCE(c.total_euros_spent_cents, 0)) AS total_euros_spent_cents,
       SUM(COALESCE(c.total_skill_spent, 0)) AS total_skill_spent
     FROM holdings h
     JOIN holding_members hm ON hm.holding_id = h.id AND hm.left_at IS NULL
     JOIN companies c ON c.user_id = hm.user_id
     GROUP BY h.id, h.name
     ORDER BY (SUM(COALESCE(c.total_euros_spent_cents, 0)) / 100.0 + SUM(COALESCE(c.total_skill_spent, 0))) / 1000 DESC`
  );
  return rows;
}

/** Holdings où l'utilisateur a des parts (investissement), avec nom. */
export async function getHoldingsWhereUserHasInvestment(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT h.id AS holding_id, h.name AS holding_name
     FROM holding_investments hi
     JOIN holdings h ON h.id = hi.holding_id
     WHERE hi.user_id = ?
     ORDER BY h.name ASC`,
    [userId]
  );
  return rows ?? [];
}
