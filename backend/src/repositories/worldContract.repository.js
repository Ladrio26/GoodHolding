import { getDb } from '../lib/getDb.js';

export async function getActiveContract(ctx) {
  const [rows] = await getDb(ctx).query(
    "SELECT id, name, reward_type, reward_value, reward_text_snapshot, start_at, end_at, status FROM world_contracts WHERE status = 'active' ORDER BY id DESC LIMIT 1"
  );
  return rows[0] ?? null;
}

export async function getContractById(ctx, contractId) {
  const [rows] = await getDb(ctx).query(
    'SELECT id, name, reward_type, reward_value, reward_text_snapshot, start_at, end_at, status FROM world_contracts WHERE id = ? LIMIT 1',
    [contractId]
  );
  return rows[0] ?? null;
}

export async function createContract(ctx, name, rewardType, rewardValue, rewardTextSnapshot, startAt, endAt, connection = null) {
  const mysql = connection ?? getDb(ctx);
  const [r] = await mysql.query(
    `INSERT INTO world_contracts (name, reward_type, reward_value, reward_text_snapshot, start_at, end_at, status)
     VALUES (?, ?, ?, ?, ?, ?, 'active')`,
    [name, rewardType, rewardValue, rewardTextSnapshot ?? null, startAt, endAt]
  );
  return r.insertId;
}

export async function setContractEnded(ctx, contractId, connection = null) {
  const mysql = connection ?? getDb(ctx);
  await mysql.query("UPDATE world_contracts SET status = 'ended' WHERE id = ?", [contractId]);
}

export async function getBidByContractAndUser(ctx, contractId, userId) {
  const [rows] = await getDb(ctx).query(
    'SELECT * FROM world_contract_bids WHERE contract_id = ? AND user_id = ? LIMIT 1',
    [contractId, userId]
  );
  return rows[0] ?? null;
}

export async function upsertBid(ctx, contractId, userId, eurosInvested, skillsInvested, reputationInvested, scoreBase, scoreEffective, connection = null) {
  const mysql = connection ?? getDb(ctx);
  await mysql.query(
    `INSERT INTO world_contract_bids (contract_id, user_id, euros_invested, skills_invested, reputation_invested, score_base, score_effective)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       euros_invested = VALUES(euros_invested),
       skills_invested = VALUES(skills_invested),
       reputation_invested = VALUES(reputation_invested),
       score_base = VALUES(score_base),
       score_effective = VALUES(score_effective)`,
    [contractId, userId, eurosInvested, skillsInvested, reputationInvested, scoreBase, scoreEffective]
  );
}

export async function getBidsTotals(ctx, contractId) {
  const [rows] = await getDb(ctx).query(
    `SELECT
       COALESCE(SUM(euros_invested), 0) AS total_euros,
       COALESCE(SUM(skills_invested), 0) AS total_skills,
       COALESCE(SUM(reputation_invested), 0) AS total_reputation
     FROM world_contract_bids WHERE contract_id = ?`,
    [contractId]
  );
  return rows[0] ?? { total_euros: 0, total_skills: 0, total_reputation: 0 };
}

export async function getTopBids(ctx, contractId, limit = 3) {
  const [rows] = await getDb(ctx).query(
    'SELECT user_id, score_effective FROM world_contract_bids WHERE contract_id = ? ORDER BY score_effective DESC, updated_at ASC LIMIT ?',
    [contractId, limit]
  );
  return rows ?? [];
}

export async function getWinnerCandidate(ctx, contractId) {
  const [rows] = await getDb(ctx).query(
    `SELECT b.user_id, b.score_effective, b.updated_at
     FROM world_contract_bids b
     WHERE b.contract_id = ?
     ORDER BY b.score_effective DESC, b.updated_at ASC, b.user_id ASC
     LIMIT 1`,
    [contractId]
  );
  return rows[0] ?? null;
}

export async function insertResult(ctx, contractId, winnerUserId, winnerPseudo, winnerScore, rewardText, endedAt, connection = null) {
  const mysql = connection ?? getDb(ctx);
  const [r] = await mysql.query(
    `INSERT INTO world_contract_results (contract_id, winner_user_id, winner_pseudo_snapshot, winner_score_effective, reward_text_snapshot, ended_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [contractId, winnerUserId, winnerPseudo, winnerScore, rewardText, endedAt]
  );
  return r.insertId;
}

export async function getPlayerStats(ctx, userId) {
  const [rows] = await getDb(ctx).query(
    'SELECT user_id, wins_count, permanent_malus, next_temp_malus, temp_malus_contract_id FROM world_contract_player_stats WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows[0] ?? null;
}

export async function upsertPlayerStats(ctx, userId, winsCount, permanentMalus, nextTempMalus, tempMalusContractId, connection = null) {
  const mysql = connection ?? getDb(ctx);
  await mysql.query(
    `INSERT INTO world_contract_player_stats (user_id, wins_count, permanent_malus, next_temp_malus, temp_malus_contract_id)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       wins_count = VALUES(wins_count),
       permanent_malus = VALUES(permanent_malus),
       next_temp_malus = VALUES(next_temp_malus),
       temp_malus_contract_id = VALUES(temp_malus_contract_id)`,
    [userId, winsCount, permanentMalus, nextTempMalus, tempMalusContractId]
  );
}

export async function getResultsHistory(ctx, limit = 50, offset = 0) {
  const [rows] = await getDb(ctx).query(
    `SELECT r.id, r.contract_id, r.winner_user_id, r.winner_pseudo_snapshot, r.winner_score_effective, r.reward_text_snapshot, r.ended_at,
            c.name AS contract_name, c.start_at, c.end_at
     FROM world_contract_results r
     JOIN world_contracts c ON c.id = r.contract_id
     ORDER BY r.ended_at DESC
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  return rows ?? [];
}

export async function addPlayerBuff(ctx, userId, buffType, value, startAt, endAt, source, sourceRefId, connection = null) {
  const mysql = connection ?? getDb(ctx);
  await mysql.query(
    `INSERT INTO player_buffs (user_id, buff_type, value, start_at, end_at, source, source_ref_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, buffType, value, startAt, endAt, source, sourceRefId]
  );
}

/**
 * Ajoute un buff ou refresh la fin si le joueur a déjà un buff actif du même type (pas de stack multiplicatif).
 */
export async function addOrRefreshPlayerBuff(ctx, userId, buffType, value, startAt, endAt, source, sourceRefId, connection = null) {
  const mysql = connection ?? getDb(ctx);
  const [existing] = await mysql.query(
    'SELECT id FROM player_buffs WHERE user_id = ? AND buff_type = ? AND end_at > ? LIMIT 1',
    [userId, buffType, startAt]
  );
  if (existing?.length > 0) {
    await mysql.query(
      'UPDATE player_buffs SET end_at = ?, value = ?, source = ?, source_ref_id = ? WHERE id = ?',
      [endAt, value, source, sourceRefId ?? null, existing[0].id]
    );
    return;
  }
  await mysql.query(
    `INSERT INTO player_buffs (user_id, buff_type, value, start_at, end_at, source, source_ref_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, buffType, value, startAt, endAt, source, sourceRefId]
  );
}

export async function getActiveBuffsForUser(ctx, userId, nowMs) {
  const [rows] = await getDb(ctx).query(
    'SELECT id, buff_type, value, start_at, end_at, source, source_ref_id FROM player_buffs WHERE user_id = ? AND end_at > ?',
    [userId, nowMs]
  );
  return rows ?? [];
}

/** Dernière victoire Contrat Mondial pour affichage badge (pseudo, reward, date). */
export async function getLastWinByUser(ctx, userId) {
  const [rows] = await getDb(ctx).query(
    `SELECT r.winner_pseudo_snapshot AS pseudo, r.reward_text_snapshot AS reward_text, r.ended_at, c.name AS contract_name
     FROM world_contract_results r
     JOIN world_contracts c ON c.id = r.contract_id
     WHERE r.winner_user_id = ?
     ORDER BY r.ended_at DESC LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
}

/** Pour le classement : dernière victoire par joueur (user_id, pseudo, reward_text, ended_at, contract_name). */
export async function getLastWinsByUserIds(ctx, userIds) {
  if (!userIds.length) return [];
  const placeholders = userIds.map(() => '?').join(',');
  const [rows] = await getDb(ctx).query(
    `SELECT r.winner_user_id AS user_id, r.winner_pseudo_snapshot AS pseudo, r.reward_text_snapshot AS reward_text, r.ended_at, c.name AS contract_name
     FROM world_contract_results r
     JOIN world_contracts c ON c.id = r.contract_id
     INNER JOIN (
       SELECT winner_user_id, MAX(ended_at) AS max_ended FROM world_contract_results WHERE winner_user_id IN (${placeholders}) GROUP BY winner_user_id
     ) latest ON r.winner_user_id = latest.winner_user_id AND r.ended_at = latest.max_ended
     WHERE r.winner_user_id IN (${placeholders})`,
    [...userIds, ...userIds]
  );
  return rows ?? [];
}
