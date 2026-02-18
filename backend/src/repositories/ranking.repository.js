import { getDb } from '../lib/getDb.js';
const RANKING_SELECT = `SELECT
  u.id AS user_id,
  u.email,
  u.pseudo,
  COALESCE(c.total_euros_spent_cents, 0) AS total_euros_spent_cents,
  COALESCE(c.total_skill_spent, 0) AS total_skill_spent,
  c.last_tick_at_ms AS last_activity_at_ms,
  h.name AS holding_name,
  COALESCE(ent.company_count, 0) AS company_count,
  COALESCE(emp.employee_count, 0) AS employee_count
FROM companies c
JOIN users u ON u.id = c.user_id
LEFT JOIN holding_members hm ON hm.user_id = c.user_id AND hm.left_at IS NULL
LEFT JOIN holdings h ON h.id = hm.holding_id
LEFT JOIN (
  SELECT user_id, COUNT(*) AS company_count
  FROM companies_owned
  GROUP BY user_id
) ent ON ent.user_id = c.user_id
LEFT JOIN (
  SELECT co.user_id, SUM(ce.qty) AS employee_count
  FROM company_employees ce
  JOIN companies_owned co ON co.id = ce.company_id
  GROUP BY co.user_id
) emp ON emp.user_id = c.user_id`;

export async function getRanking(ctx) {
  const [rows] = await getDb(ctx).query(
    `${RANKING_SELECT} ORDER BY (COALESCE(c.total_euros_spent_cents, 0) / 100.0 + COALESCE(c.total_skill_spent, 0)) / 1000 DESC`
  );
  return rows;
}

/** Même données que getRanking mais sans tri (pour classement par production). */
export async function getRankingDataUnordered(ctx) {
  const [rows] = await getDb(ctx).query(RANKING_SELECT);
  return rows;
}

/** Retourne le rang (1-based) du joueur dans le classement, ou null si non trouvé. */
export async function getRankByUserId(ctx, userId) {
  const rows = await getRanking(ctx);
  const index = rows.findIndex((r) => Number(r.user_id) === Number(userId));
  return index === -1 ? null : index + 1;
}

/** Classement PvP (pvp_score DESC). Utilise pvp_stats si la table existe. */
export async function getPvpRanking(ctx) {
  const [rows] = await getDb(ctx).query(
    `SELECT u.id AS user_id, u.email, u.pseudo,
            COALESCE(ps.pvp_score, 1000) AS pvp_score,
            COALESCE(ps.attacks_won, 0) AS attacks_won,
            COALESCE(ps.attacks_lost, 0) AS attacks_lost,
            h.name AS holding_name,
            COALESCE(ent.company_count, 0) AS company_count,
            COALESCE(emp.employee_count, 0) AS employee_count
     FROM companies c
     JOIN users u ON u.id = c.user_id
     LEFT JOIN pvp_stats ps ON ps.user_id = c.user_id
     LEFT JOIN holding_members hm ON hm.user_id = c.user_id AND hm.left_at IS NULL
     LEFT JOIN holdings h ON h.id = hm.holding_id
     LEFT JOIN (SELECT user_id, COUNT(*) AS company_count FROM companies_owned GROUP BY user_id) ent ON ent.user_id = c.user_id
     LEFT JOIN (SELECT co.user_id, SUM(ce.qty) AS employee_count FROM company_employees ce JOIN companies_owned co ON co.id = ce.company_id GROUP BY co.user_id) emp ON emp.user_id = c.user_id
     ORDER BY COALESCE(ps.pvp_score, 1000) DESC`
  );
  return rows ?? [];
}
