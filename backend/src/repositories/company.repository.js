import { getDb } from '../lib/getDb.js';
function getMysql(ctx, connection) {
  return connection ?? getDb(ctx);
}

export async function getCompanyByUserId(ctx, userId, connection = null) {
  const mysql = getMysql(ctx, connection);
  const [rows] = await mysql.query(
    'SELECT user_id, euros_cents, skill_points, reputation_points, reputation_accumulator, talent_points, tickets, last_ticket_regen_at_ms, total_spins, total_euros_spent_cents, total_skill_spent, last_tick_at_ms, last_daily_reward_ms, small_offices, medium_offices, large_offices, salle_pause_offices, cafeteria_offices, open_space_offices, talent_reset_count, last_notified_tickets, created_at FROM companies WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows[0] ?? null;
}

export async function updateCompanyAllResources(
  fastify,
  userId,
  eurosCents,
  skillPoints,
  reputationPoints,
  tickets
) {
  await getDb(fastify).query(
    'UPDATE companies SET euros_cents = ?, skill_points = ?, reputation_points = ?, tickets = ? WHERE user_id = ?',
    [eurosCents, skillPoints, reputationPoints, tickets, userId]
  );
}

export async function incrementTotalSpins(fastify, userId) {
  await getDb(fastify).query(
    'UPDATE companies SET total_spins = COALESCE(total_spins, 0) + 1 WHERE user_id = ?',
    [userId]
  );
}

export async function updateCompanyResources(
  fastify,
  userId,
  euros,
  skill,
  reputation,
  reputationAccumulator,
  lastTick,
  connection = null
) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query(
    'UPDATE companies SET euros_cents = ?, skill_points = ?, reputation_points = ?, reputation_accumulator = ?, last_tick_at_ms = ? WHERE user_id = ?',
    [euros, skill, reputation, reputationAccumulator ?? 0, lastTick, userId]
  );
}

/**
 * Met à jour les ressources et last_tick_at_ms uniquement si last_tick_at_ms n'a pas changé (tick atomique).
 * Évite le double crédit quand plusieurs requêtes tick en parallèle.
 * @returns {{ affectedRows: number }} pour vérifier si l'update a eu lieu (0 = un autre tick a déjà été appliqué).
 */
export async function updateCompanyResourcesIfTickUnchanged(
  fastify,
  userId,
  euros,
  skill,
  reputation,
  reputationAccumulator,
  newLastTickMs,
  expectedLastTickMs,
  connection = null
) {
  const mysql = connection ?? getDb(fastify);
  const [result] = await mysql.query(
    `UPDATE companies SET
      euros_cents = ?, skill_points = ?, reputation_points = ?, reputation_accumulator = ?, last_tick_at_ms = ?
     WHERE user_id = ? AND last_tick_at_ms = ?`,
    [euros, skill, reputation, reputationAccumulator ?? 0, newLastTickMs, userId, expectedLastTickMs]
  );
  return { affectedRows: result?.affectedRows ?? 0 };
}

export async function updateCompanyTalentPoints(fastify, userId, talentPoints) {
  await getDb(fastify).query(
    'UPDATE companies SET talent_points = ? WHERE user_id = ?',
    [talentPoints, userId]
  );
}

export async function updateCompanyForSpin(
  fastify,
  userId,
  eurosCents,
  skillPoints,
  tickets,
  lastTicketRegenAtMs
) {
  if (lastTicketRegenAtMs != null) {
    await getDb(fastify).query(
      'UPDATE companies SET euros_cents = ?, skill_points = ?, tickets = ?, last_ticket_regen_at_ms = ? WHERE user_id = ?',
      [eurosCents, skillPoints, tickets, lastTicketRegenAtMs, userId]
    );
  } else {
    await getDb(fastify).query(
      'UPDATE companies SET euros_cents = ?, skill_points = ?, tickets = ? WHERE user_id = ?',
      [eurosCents, skillPoints, tickets, userId]
    );
  }
}

/** Met à jour euros, skill, reputation, tickets pour un spin (inclut la réputation). */
export async function updateCompanyForSpinWithRep(
  fastify,
  userId,
  eurosCents,
  skillPoints,
  reputationPoints,
  tickets,
  lastTicketRegenAtMs
) {
  if (lastTicketRegenAtMs != null) {
    await getDb(fastify).query(
      'UPDATE companies SET euros_cents = ?, skill_points = ?, reputation_points = ?, tickets = ?, last_ticket_regen_at_ms = ? WHERE user_id = ?',
      [eurosCents, skillPoints, reputationPoints ?? 0, tickets, lastTicketRegenAtMs, userId]
    );
  } else {
    await getDb(fastify).query(
      'UPDATE companies SET euros_cents = ?, skill_points = ?, reputation_points = ?, tickets = ? WHERE user_id = ?',
      [eurosCents, skillPoints, reputationPoints ?? 0, tickets, userId]
    );
  }
}

export async function updateLastNotifiedTickets(fastify, userId, tickets) {
  await getDb(fastify).query(
    'UPDATE companies SET last_notified_tickets = ? WHERE user_id = ?',
    [tickets, userId]
  );
}

export async function updateCompanyTicketsAndDaily(
  fastify,
  userId,
  tickets,
  lastDailyRewardMs,
  lastTicketRegenAtMs
) {
  await getDb(fastify).query(
    'UPDATE companies SET tickets = ?, last_daily_reward_ms = ?, last_ticket_regen_at_ms = ? WHERE user_id = ?',
    [tickets, lastDailyRewardMs, lastTicketRegenAtMs ?? null, userId]
  );
}

export async function addSpent(fastify, userId, eurosCents = 0, skillPoints = 0) {
  if (eurosCents <= 0 && skillPoints <= 0) return;
  await getDb(fastify).query(
    `UPDATE companies SET 
      total_euros_spent_cents = COALESCE(total_euros_spent_cents, 0) + ?,
      total_skill_spent = COALESCE(total_skill_spent, 0) + ?
    WHERE user_id = ?`,
    [eurosCents, skillPoints, userId]
  );
}

/** Réduit les totaux de dépenses (ex. annulation de projet). Les valeurs ne descendent pas en dessous de 0. */
export async function subtractSpent(fastify, userId, eurosCents = 0, skillPoints = 0) {
  if (eurosCents <= 0 && skillPoints <= 0) return;
  await getDb(fastify).query(
    `UPDATE companies SET 
      total_euros_spent_cents = GREATEST(0, COALESCE(total_euros_spent_cents, 0) - ?),
      total_skill_spent = GREATEST(0, COALESCE(total_skill_spent, 0) - ?)
    WHERE user_id = ?`,
    [eurosCents, skillPoints, userId]
  );
}

/** Met à jour uniquement euros_cents et skill_points (ex. marché : pas de total_*_spent). */
export async function updateCompanyEurosAndSkill(fastify, userId, eurosCents, skillPoints, connection = null) {
  const mysql = getMysql(fastify, connection);
  await mysql.query(
    'UPDATE companies SET euros_cents = ?, skill_points = ? WHERE user_id = ?',
    [eurosCents, skillPoints, userId]
  );
}

/** Met à jour euros_cents, skill_points et reputation_points sans toucher à last_tick_at_ms. */
export async function updateCompanyEurosSkillRep(
  fastify,
  userId,
  eurosCents,
  skillPoints,
  reputationPoints,
  connection = null
) {
  const mysql = getMysql(fastify, connection);
  await mysql.query(
    'UPDATE companies SET euros_cents = ?, skill_points = ?, reputation_points = ? WHERE user_id = ?',
    [eurosCents, skillPoints, reputationPoints ?? 0, userId]
  );
}

const OFFICE_COLUMNS = {
  small: 'small_offices',
  medium: 'medium_offices',
  large: 'large_offices',
  salle_pause: 'salle_pause_offices',
  cafeteria: 'cafeteria_offices',
  open_space: 'open_space_offices',
};

export async function incrementOffice(fastify, userId, officeKey) {
  const col = OFFICE_COLUMNS[officeKey];
  if (!col) return;
  await getDb(fastify).query(
    `UPDATE companies SET ${col} = COALESCE(${col}, 0) + 1 WHERE user_id = ?`,
    [userId]
  );
}
