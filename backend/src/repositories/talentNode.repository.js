import { getDb } from '../lib/getDb.js';
export async function getAllTalentNodes(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, key_name, name, description, branch, tier, position, bonus_type, bonus_value FROM talent_nodes ORDER BY branch, tier, position'
  );
  return rows;
}

export async function getTalentRequirements(fastify) {
  const [rows] = await getDb(fastify).query(
    'SELECT talent_id, required_talent_id FROM talent_node_requirements'
  );
  return rows;
}

export async function getCompanyTalentNodeIds(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT talent_id FROM company_talent_nodes WHERE user_id = ?',
    [userId]
  );
  return rows.map((r) => r.talent_id);
}

/** Liste des key_name des talents débloqués par le joueur (pour filtrage projet Chef de projets, etc.). */
export async function getCompanyTalentNodeKeyNames(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT tn.key_name FROM company_talent_nodes ctn
     JOIN talent_nodes tn ON tn.id = ctn.talent_id
     WHERE ctn.user_id = ?`,
    [userId]
  );
  return (rows ?? []).map((r) => r.key_name);
}

/** Pour chaque membre actuel d'une holding, retourne les key_name des talents de la branche holding. */
export async function getHoldingMembersHoldingTalentKeys(fastify, holdingId) {
  const [rows] = await getDb(fastify).query(
    `SELECT hm.user_id, tn.key_name
     FROM holding_members hm
     JOIN company_talent_nodes ctn ON ctn.user_id = hm.user_id
     JOIN talent_nodes tn ON tn.id = ctn.talent_id AND tn.branch = 'holding'
     WHERE hm.holding_id = ? AND hm.left_at IS NULL`,
    [holdingId]
  );
  return rows ?? [];
}

export async function buyTalentNode(fastify, userId, talentId) {
  await getDb(fastify).query(
    'INSERT INTO company_talent_nodes (user_id, talent_id) VALUES (?, ?)',
    [userId, talentId]
  );
}

export async function resetTalentNodes(fastify, userId) {
  const [result] = await getDb(fastify).query(
    'DELETE FROM company_talent_nodes WHERE user_id = ?',
    [userId]
  );
  return result.affectedRows;
}

export async function getCompanyTalentNodeBonuses(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT tn.bonus_type, tn.bonus_value
     FROM company_talent_nodes ctn
     JOIN talent_nodes tn ON tn.id = ctn.talent_id
     WHERE ctn.user_id = ? AND tn.bonus_type != 'placeholder'`,
    [userId]
  );
  return rows;
}

export async function getTalentResetCount(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT talent_reset_count FROM companies WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows[0]?.talent_reset_count ?? 0;
}

export async function incrementTalentResetCount(fastify, userId) {
  await getDb(fastify).query(
    'UPDATE companies SET talent_reset_count = COALESCE(talent_reset_count, 0) + 1 WHERE user_id = ?',
    [userId]
  );
}
