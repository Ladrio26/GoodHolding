import { getDb } from '../lib/getDb.js';
const EVENT_NAMES = [
  "Appel d'offres gouvernemental",
  'Fusion surprise',
  "Rachat d'un concurrent",
  'Levée de fonds éclair',
  'Crise médiatique',
  'Audit externe urgent',
  'Lancement produit mondial',
  'Faille de sécurité critique',
  'Conférence internationale',
  "Contrat d'exclusivité",
  'Campagne marketing massive',
  'Migration cloud urgente',
  'Partenariat stratégique',
  'IPO imminente',
  'Bug critique en production',
  'Projet secret classifié',
  "Demande d'un client géant",
  'Refonte complète du SI',
  'Procès commercial inattendu',
  'Acquisition hostile',
];

export function pickRandomEventName() {
  return EVENT_NAMES[Math.floor(Math.random() * EVENT_NAMES.length)];
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export async function getHoldingEventHistory(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT holding_id, last_event_day, days_without_event, last_spawn_attempt_ms FROM holding_event_history WHERE holding_id = ? LIMIT 1',
    [holdingId]
  );
  return rows[0] ?? null;
}

export async function upsertHoldingEventHistory(fastify, holdingId, lastEventDay, daysWithoutEvent) {
  await getDb(fastify).query(
    `INSERT INTO holding_event_history (holding_id, last_event_day, days_without_event)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE last_event_day = VALUES(last_event_day), days_without_event = VALUES(days_without_event)`,
    [holdingId, lastEventDay, daysWithoutEvent]
  );
}

/** Enregistre une tentative de spawn (une max par tranche de 24h). */
export async function setLastSpawnAttemptMs(fastify, holdingId, nowMs) {
  await getDb(fastify).query(
    `INSERT INTO holding_event_history (holding_id, last_event_day, days_without_event, last_spawn_attempt_ms)
     VALUES (?, NULL, 0, ?)
     ON DUPLICATE KEY UPDATE last_spawn_attempt_ms = VALUES(last_spawn_attempt_ms)`,
    [holdingId, nowMs]
  );
}

export function isWithin24hOfLastSpawnAttempt(history, nowMs) {
  const last = history?.last_spawn_attempt_ms != null ? Number(history.last_spawn_attempt_ms) : null;
  if (last == null) return false;
  return nowMs - last < TWENTY_FOUR_HOURS_MS;
}

/**
 * Réserve l'exécution du spawn 18h pour la date Paris donnée (une seule fois par jour, toutes instances confondues).
 * @param {object} fastify
 * @param {string} dateStr - date au format YYYY-MM-DD (Paris)
 * @returns {Promise<boolean>} true si ce process a obtenu le droit de lancer le spawn (insert réussi), false si un autre process l'a déjà fait
 */
export async function tryClaim18hSpawnForDate(fastify, dateStr) {
  const nowMs = Date.now();
  const [result] = await getDb(fastify).query(
    'INSERT IGNORE INTO holding_spawn_18h_done (spawn_date_paris, executed_at_ms) VALUES (?, ?)',
    [dateStr, nowMs]
  );
  return (result?.affectedRows ?? 0) === 1;
}

export async function incrementDaysWithoutEvent(fastify, holdingId) {
  await getDb(fastify).query(
    'UPDATE holding_event_history SET days_without_event = days_without_event + 1 WHERE holding_id = ?',
    [holdingId]
  );
}

export async function getActiveEventForHolding(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT id, holding_id, name, difficulty, start_at_ms, end_at_ms, visible_until_ms, active, completed, success,
            target_euros, target_skill, target_reputation, created_at
     FROM holding_events
     WHERE holding_id = ? AND active = TRUE AND completed = FALSE
     ORDER BY id DESC LIMIT 1`,
    [holdingId]
  );
  return rows[0] ?? null;
}

export async function getVisibleEventForHolding(fastify, holdingId, nowMs) {
  const [rows] = await getDb(fastify).query(
    `SELECT id, holding_id, name, difficulty, start_at_ms, end_at_ms, visible_until_ms, active, completed, success,
            target_euros, target_skill, target_reputation, created_at
     FROM holding_events
     WHERE holding_id = ? AND visible_until_ms > ?
     ORDER BY id DESC LIMIT 1`,
    [holdingId, nowMs]
  );
  return rows[0] ?? null;
}

export async function createEvent(fastify, event) {
  const [result] = await getDb(fastify).query(
    `INSERT INTO holding_events (holding_id, name, difficulty, start_at_ms, end_at_ms, visible_until_ms,
      active, completed, success, target_euros, target_skill, target_reputation)
     VALUES (?, ?, ?, ?, ?, ?, TRUE, FALSE, FALSE, ?, ?, ?)`,
    [
      event.holdingId,
      event.name,
      event.difficulty,
      event.startAtMs,
      event.endAtMs,
      event.visibleUntilMs,
      event.targetEuros ?? 0,
      event.targetSkill ?? 0,
      event.targetReputation ?? 0,
    ]
  );
  return result.insertId;
}

export async function getEventById(fastify, eventId, holdingId = null) {
  let sql =
    'SELECT id, holding_id, name, difficulty, start_at_ms, end_at_ms, visible_until_ms, active, completed, success, target_euros, target_skill, target_reputation, created_at FROM holding_events WHERE id = ?';
  const params = [eventId];
  if (holdingId != null) {
    sql += ' AND holding_id = ?';
    params.push(holdingId);
  }
  sql += ' LIMIT 1';
  const [rows] = await getDb(fastify).query(sql, params);
  return rows[0] ?? null;
}

export async function getEventContributions(fastify, eventId) {
  const [rows] = await getDb(fastify).query(
    `SELECT c.event_id, c.user_id, c.euros_cents, c.skill, c.reputation, u.pseudo
     FROM holding_event_contributions c
     JOIN users u ON u.id = c.user_id
     WHERE c.event_id = ?
     ORDER BY (c.euros_cents + c.skill * 100 + c.reputation * 100) DESC`,
    [eventId]
  );
  return rows ?? [];
}

export async function getOrCreateContribution(fastify, eventId, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT event_id, user_id, euros_cents, skill, reputation FROM holding_event_contributions WHERE event_id = ? AND user_id = ? LIMIT 1',
    [eventId, userId]
  );
  return rows[0] ?? null;
}

export async function addContribution(fastify, eventId, userId, eurosCents = 0, skill = 0, reputation = 0) {
  await getDb(fastify).query(
    `INSERT INTO holding_event_contributions (event_id, user_id, euros_cents, skill, reputation)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       euros_cents = euros_cents + VALUES(euros_cents),
       skill = skill + VALUES(skill),
       reputation = reputation + VALUES(reputation)`,
    [eventId, userId, eurosCents, skill, reputation]
  );
}

export async function setEventNotified(fastify, eventId) {
  await getDb(fastify).query(
    'UPDATE holding_events SET notified = 1 WHERE id = ?',
    [eventId]
  );
}

export async function completeEvent(fastify, eventId, success) {
  await getDb(fastify).query(
    'UPDATE holding_events SET completed = TRUE, success = ?, active = FALSE WHERE id = ?',
    [!!success, eventId]
  );
}

/**
 * Marque l'événement comme complété uniquement s'il ne l'est pas déjà (évite double application des récompenses).
 * @returns {Promise<boolean>} true si c'est cette requête qui a marqué l'event complété, false si déjà complété
 */
export async function completeEventIfNotCompleted(fastify, eventId, success) {
  const [result] = await getDb(fastify).query(
    'UPDATE holding_events SET completed = TRUE, success = ?, active = FALSE WHERE id = ? AND (completed = FALSE OR completed = 0)',
    [!!success, eventId]
  );
  return (result?.affectedRows ?? 0) > 0;
}

export async function getEventBonuses(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT bonus_type, value FROM holding_event_bonuses WHERE holding_id = ?',
    [holdingId]
  );
  return rows ?? [];
}

export async function addEventBonus(fastify, holdingId, bonusType, value) {
  await getDb(fastify).query(
    `INSERT INTO holding_event_bonuses (holding_id, bonus_type, value)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE value = value + VALUES(value)`,
    [holdingId, bonusType, value]
  );
}

export async function insertEventReward(fastify, eventId, userId, eurosCents, skill, reputation) {
  await getDb(fastify).query(
    `INSERT INTO holding_event_rewards (event_id, user_id, euros_cents, skill, reputation)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE euros_cents = VALUES(euros_cents), skill = VALUES(skill), reputation = VALUES(reputation)`,
    [eventId, userId, eurosCents, skill, reputation]
  );
}

export async function getEventRewardForUser(fastify, eventId, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT euros_cents, skill, reputation FROM holding_event_rewards WHERE event_id = ? AND user_id = ? LIMIT 1',
    [eventId, userId]
  );
  return rows[0] ?? null;
}
