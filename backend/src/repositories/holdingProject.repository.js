import { getDb } from '../lib/getDb.js';
/**
 * Projets holding. Réutilise table projects.
 */

export async function getHoldingProjects(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    'SELECT project_id, level, started_at_ms, completed FROM holding_projects WHERE holding_id = ?',
    [holdingId]
  );
  return rows ?? [];
}

export async function getHoldingProjectByProjectId(
  fastify,
  holdingId,
  projectId
) {
  try {
    const [rows] = await getDb(fastify).query(
      'SELECT project_id, level, started_at_ms, completed, started_by_user_id, cost_euros_cents, cost_skill, cost_reputation FROM holding_projects WHERE holding_id = ? AND project_id = ?',
      [holdingId, projectId]
    );
    return rows[0] ?? null;
  } catch (e) {
    if (e.code !== 'ER_BAD_FIELD_ERROR') throw e;
    const [rows] = await getDb(fastify).query(
      'SELECT project_id, level, started_at_ms, completed FROM holding_projects WHERE holding_id = ? AND project_id = ?',
      [holdingId, projectId]
    );
    return rows[0] ?? null;
  }
}

/** Projet en cours (started_at_ms non null, completed = FALSE). */
export async function getInProgressHoldingProject(fastify, holdingId) {
  try {
    const [rows] = await getDb(fastify).query(
      `SELECT holding_id, project_id, level, started_at_ms, completed,
        started_by_user_id, cost_euros_cents, cost_skill, cost_reputation
       FROM holding_projects
       WHERE holding_id = ? AND completed = FALSE AND started_at_ms IS NOT NULL
       LIMIT 1`,
      [holdingId]
    );
    return rows[0] ?? null;
  } catch (e) {
    if (e.code !== 'ER_BAD_FIELD_ERROR') throw e;
    const [rows] = await getDb(fastify).query(
      `SELECT holding_id, project_id, level, started_at_ms, completed
       FROM holding_projects
       WHERE holding_id = ? AND completed = FALSE AND started_at_ms IS NOT NULL
       LIMIT 1`,
      [holdingId]
    );
    return rows[0] ?? null;
  }
}

export async function startHoldingProject(
  fastify,
  holdingId,
  projectId,
  startedByUserId,
  costEurosCents,
  costSkill,
  costReputation
) {
  const nowMs = Date.now();
  await getDb(fastify).query(
    `INSERT INTO holding_projects (holding_id, project_id, level, started_at_ms, completed)
     VALUES (?, ?, 0, ?, FALSE)
     ON DUPLICATE KEY UPDATE started_at_ms = VALUES(started_at_ms), completed = FALSE`,
    [holdingId, projectId, nowMs, nowMs]
  );
  try {
    await getDb(fastify).query(
      `UPDATE holding_projects SET
         started_by_user_id = ?,
         cost_euros_cents = ?,
         cost_skill = ?,
         cost_reputation = ?
       WHERE holding_id = ? AND project_id = ? AND completed = FALSE`,
      [startedByUserId ?? null, costEurosCents ?? null, costSkill ?? null, costReputation ?? null, holdingId, projectId]
    );
  } catch (e) {
    if (e.code !== 'ER_BAD_FIELD_ERROR') throw e;
  }
}

/** Annule le projet en cours : remet la ligne en "pas en cours" (sans incrémenter le level). */
export async function cancelHoldingProject(fastify, holdingId, projectId) {
  await getDb(fastify).query(
    'UPDATE holding_projects SET started_at_ms = NULL WHERE holding_id = ? AND project_id = ? AND completed = FALSE',
    [holdingId, projectId]
  );
  try {
    await getDb(fastify).query(
      `UPDATE holding_projects SET
         started_by_user_id = NULL,
         cost_euros_cents = NULL,
         cost_skill = NULL,
         cost_reputation = NULL
       WHERE holding_id = ? AND project_id = ? AND completed = FALSE`,
      [holdingId, projectId]
    );
  } catch (e) {
    if (e.code !== 'ER_BAD_FIELD_ERROR') throw e;
  }
}

export async function completeHoldingProject(
  fastify,
  holdingId,
  projectId
) {
  await getDb(fastify).query(
    'UPDATE holding_projects SET completed = TRUE, level = level + 1 WHERE holding_id = ? AND project_id = ?',
    [holdingId, projectId]
  );
}

/** Bonus des projets holding terminés (level > 0). */
export async function getCompletedHoldingProjectBonuses(
  fastify,
  holdingId
) {
  const [rows] = await getDb(fastify).query(
    `SELECT p.key_name, hp.level, p.bonus_type, p.bonus_value
     FROM holding_projects hp
     JOIN projects p ON p.id = hp.project_id
     WHERE hp.holding_id = ? AND hp.level > 0`,
    [holdingId]
  );
  return rows ?? [];
}
