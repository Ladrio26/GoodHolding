export async function getActiveByOwnerId(ctx, ownerId) {
  const [rows] = await getDb(ctx).query(
    'SELECT id, owner_id, rocket_id, duration_hours, astronauts_sent, start_at, end_at, status FROM missions WHERE owner_id = ? AND status = ? ORDER BY end_at ASC',
    [ownerId, 'active']
  );
  return rows ?? [];
}

export async function getResolvedByOwnerId(ctx, ownerId, limit = 50) {
  const [rows] = await getDb(ctx).query(
    'SELECT m.*, r.name AS rocket_name FROM missions m LEFT JOIN rockets r ON r.id = m.rocket_id WHERE m.owner_id = ? AND m.status = ? ORDER BY m.end_at DESC LIMIT ?',
    [ownerId, 'resolved', limit]
  );
  return rows ?? [];
}

export async function getActiveToResolve(ctx) {
  const now = Date.now();
  const [rows] = await getDb(ctx).query(
    `SELECT id, owner_id, rocket_id, zone_id, duration_hours, astronauts_sent, start_at, end_at, status,
            rocket_level_depart, rocket_value_depart, details_json FROM missions
     WHERE status = ? AND end_at <= ? AND zone_id IS NOT NULL`,
    ['active', now]
  );
  return rows ?? [];
}

import { getDb } from '../lib/getDb.js';

function getMysql(ctx, connection) {
  return connection ?? getDb(ctx);
}

export async function create(ctx, ownerId, rocketId, durationHours, astronautsSent, startAt, endAt, rocketLevelDepart, rocketValueDepart, connection = null, zoneId = null) {
  const mysql = getMysql(ctx, connection);
  const [result] = await mysql.query(
    `INSERT INTO missions (owner_id, rocket_id, duration_hours, astronauts_sent, start_at, end_at, status, rocket_level_depart, rocket_value_depart, zone_id)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
    [ownerId, rocketId, durationHours, astronautsSent, startAt, endAt, rocketLevelDepart, rocketValueDepart ?? 0, zoneId ?? null]
  );
  return result.insertId;
}

export async function addAstronaut(ctx, missionId, astronautId, connection = null) {
  const mysql = getMysql(ctx, connection);
  await mysql.query(
    'INSERT IGNORE INTO mission_astronauts (mission_id, astronaut_id) VALUES (?, ?)',
    [missionId, astronautId]
  );
}

export async function resolve(ctx, missionId, data, connection = null) {
  const mysql = getMysql(ctx, connection);
  await mysql.query(
    `UPDATE missions SET
      status = 'resolved',
      outcome = ?,
      event_id = ?,
      event_title = ?,
      event_description = ?,
      rocket_level_return = ?,
      rocket_value_return = ?,
      astronauts_lost = ?,
      astronauts_returned = ?,
      reward_eur = ?,
      reward_comp = ?,
      reward_rep = ?,
      wheel_tickets_rewarded = ?,
      details_json = ?,
      popup_id = ?,
      popup_text = ?
     WHERE id = ?`,
    [
      data.outcome,
      data.eventId ?? null,
      data.eventTitle ?? null,
      data.eventDescription ?? null,
      data.rocketLevelReturn ?? null,
      data.rocketValueReturn ?? null,
      data.astronautsLost ?? 0,
      data.astronautsReturned ?? 0,
      data.rewardEur ?? 0,
      data.rewardComp ?? 0,
      data.rewardRep ?? 0,
      data.wheelTicketsRewarded ?? 0,
      data.detailsJson ? JSON.stringify(data.detailsJson) : null,
      data.popupId ?? null,
      data.popupText ?? null,
      missionId,
    ]
  );
}

export async function getById(ctx, missionId) {
  const [rows] = await getDb(ctx).query(
    'SELECT * FROM missions WHERE id = ? LIMIT 1',
    [missionId]
  );
  return rows[0] ?? null;
}

export async function getAstronautIdsByMissionId(ctx, missionId) {
  const [rows] = await getDb(ctx).query(
    'SELECT astronaut_id FROM mission_astronauts WHERE mission_id = ?',
    [missionId]
  );
  return (rows ?? []).map((r) => r.astronaut_id);
}
