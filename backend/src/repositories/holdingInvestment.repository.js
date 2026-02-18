import { getDb } from '../lib/getDb.js';
/**
 * Investissements des membres dans une holding (sink économique).
 * Valeur = euros + compétences + réputation (1:1:1).
 */

export async function addInvestment(fastify, holdingId, userId, eurosCents, skill, reputation) {
  await getDb(fastify).query(
    `INSERT INTO holding_investments
     (holding_id, user_id, invested_euros_cents, invested_skill, invested_reputation)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       invested_euros_cents = invested_euros_cents + VALUES(invested_euros_cents),
       invested_skill = invested_skill + VALUES(invested_skill),
       invested_reputation = invested_reputation + VALUES(invested_reputation)`,
    [holdingId, userId, eurosCents ?? 0, skill ?? 0, reputation ?? 0]
  );
}

/** Réduit l'investissement d'un membre (ex. annulation projet holding). Pas en dessous de 0. */
export async function subtractInvestment(fastify, holdingId, userId, eurosCents, skill, reputation) {
  if (eurosCents <= 0 && skill <= 0 && reputation <= 0) return;
  await getDb(fastify).query(
    `UPDATE holding_investments SET
       invested_euros_cents = GREATEST(0, COALESCE(invested_euros_cents, 0) - ?),
       invested_skill = GREATEST(0, COALESCE(invested_skill, 0) - ?),
       invested_reputation = GREATEST(0, COALESCE(invested_reputation, 0) - ?)
     WHERE holding_id = ? AND user_id = ?`,
    [eurosCents ?? 0, skill ?? 0, reputation ?? 0, holdingId, userId]
  );
}

export async function getHoldingInvestments(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT holding_id, user_id, invested_euros_cents, invested_skill, invested_reputation
     FROM holding_investments
     WHERE holding_id = ?`,
    [holdingId]
  );
  return rows ?? [];
}

export async function getTotalHoldingInvestmentValue(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT
       COALESCE(SUM(invested_euros_cents), 0) AS total_euros_cents,
       COALESCE(SUM(invested_skill), 0) AS total_skill,
       COALESCE(SUM(invested_reputation), 0) AS total_reputation
     FROM holding_investments
     WHERE holding_id = ?`,
    [holdingId]
  );
  const r = rows[0];
  const euros = Number(r?.total_euros_cents ?? 0) / 100;
  const skill = Number(r?.total_skill ?? 0);
  const rep = Number(r?.total_reputation ?? 0);
  return euros + skill + rep;
}

export async function getUserInvestment(fastify, holdingId, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT invested_euros_cents, invested_skill, invested_reputation
     FROM holding_investments
     WHERE holding_id = ? AND user_id = ?`,
    [holdingId, userId]
  );
  const r = rows[0];
  if (!r) return { eurosCents: 0, skill: 0, reputation: 0, value: 0 };
  const euros = Number(r.invested_euros_cents ?? 0) / 100;
  const skill = Number(r.invested_skill ?? 0);
  const rep = Number(r.invested_reputation ?? 0);
  return {
    eurosCents: r.invested_euros_cents ?? 0,
    skill,
    reputation: rep,
    value: euros + skill + rep,
  };
}
