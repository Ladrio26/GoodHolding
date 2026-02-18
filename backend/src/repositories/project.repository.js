import { getDb } from '../lib/getDb.js';
export async function getAllProjects(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, description, duration_sec, cost_euros_cents, cost_skill, cost_reputation, bonus_type, bonus_value FROM projects ORDER BY id'
  );
  return rows ?? [];
}

/** Niveau d’un projet par key_name pour un user (0 si absent). */
export async function getProjectLevelByKey(fastify, userId, projectKeyName) {
  const [rows] = await getDb(fastify).query(
    `SELECT cp.level FROM company_projects cp
     JOIN projects p ON p.id = cp.project_id AND p.key_name = ?
     WHERE cp.user_id = ? AND cp.level > 0`,
    [projectKeyName, userId]
  );
  return Number(rows?.[0]?.level ?? 0);
}

export async function getCompanyProjects(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT user_id, project_id, level, started_at_ms, completed FROM company_projects WHERE user_id = ?',
    [userId]
  );
  return rows;
}

export async function startProject(fastify, userId, projectId) {
  const nowMs = Date.now();
  await getDb(fastify).query(
    `INSERT INTO company_projects (user_id, project_id, level, started_at_ms, completed)
     VALUES (?, ?, 0, ?, FALSE)
     ON DUPLICATE KEY UPDATE started_at_ms = ?, completed = FALSE`,
    [userId, projectId, nowMs, nowMs]
  );
}

export async function completeProject(fastify, userId, projectId) {
  await getDb(fastify).query(
    'UPDATE company_projects SET completed = TRUE, level = level + 1 WHERE user_id = ? AND project_id = ?',
    [userId, projectId]
  );
}

export async function completeCurrentProject(fastify, userId) {
  const [result] = await getDb(fastify).query(
    'UPDATE company_projects SET completed = TRUE, level = level + 1 WHERE user_id = ? AND completed = FALSE',
    [userId]
  );
  return result.affectedRows > 0;
}

/**
 * Retourne les bonus de projets : niveau N quand le projet est complété OU en cours (on garde le bonus du niveau N pendant le dev du N+1).
 */
export async function getCompletedProjectBonuses(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT p.key_name, cp.level, p.bonus_type, p.bonus_value
     FROM company_projects cp
     JOIN projects p ON p.id = cp.project_id
     WHERE cp.user_id = ? AND cp.level > 0`,
    [userId]
  );
  return rows;
}

/** Nombre total de niveaux de projets complétés (tous projets confondus). */
export async function getTotalCompletedProjectLevels(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT COALESCE(SUM(level), 0) AS total FROM company_projects WHERE user_id = ? AND level > 0',
    [userId]
  );
  return Number(rows?.[0]?.total ?? 0);
}

/** Niveau du projet Conquête Spatiale pour l'utilisateur (0 si non fait). */
export async function getConqueteSpatialeLevel(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT cp.level FROM company_projects cp
     JOIN projects p ON p.id = cp.project_id AND p.key_name = 'conquete_spatiale'
     WHERE cp.user_id = ? AND cp.level > 0`,
    [userId]
  );
  return Number(rows?.[0]?.level ?? 0);
}

/** Niveau du projet Chef de projets pour l'utilisateur (0 si non fait). */
export async function getChefDeProjetsProjectLevel(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT cp.level FROM company_projects cp
     JOIN projects p ON p.id = cp.project_id AND p.key_name = 'chef_de_projets'
     WHERE cp.user_id = ? AND cp.level > 0`,
    [userId]
  );
  return Number(rows?.[0]?.level ?? 0);
}

export async function cancelProject(fastify, userId, projectId) {
  // Récupérer le niveau actuel avant annulation
  const [rows] = await getDb(fastify).query(
    'SELECT level FROM company_projects WHERE user_id = ? AND project_id = ? AND completed = FALSE',
    [userId, projectId]
  );
  const currentLevel = rows[0]?.level ?? 0;
  
  if (currentLevel === 0) {
    // Si niveau 0, on supprime la ligne (première fois qu'on lance)
    await getDb(fastify).query(
      'DELETE FROM company_projects WHERE user_id = ? AND project_id = ? AND completed = FALSE',
      [userId, projectId]
    );
  } else {
    // Si niveau > 0, on garde le niveau mais on remet completed = TRUE et started_at_ms = NULL
    await getDb(fastify).query(
      'UPDATE company_projects SET completed = TRUE, started_at_ms = NULL WHERE user_id = ? AND project_id = ? AND completed = FALSE',
      [userId, projectId]
    );
  }
}
