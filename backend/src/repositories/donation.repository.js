import { getDb } from '../lib/getDb.js';
/**
 * Repository pour les dons entre joueurs.
 */

/** Somme des dons donor -> receiver sur les 24 dernières heures (rolling window). */
export async function getDonatedInLast24h(fastify, donorId, receiverId) {
  const cutoff = Date.now() - 24 * 3600 * 1000;
  const [rows] = await getDb(fastify).query(
    `SELECT
      COALESCE(SUM(amount_euro), 0) AS total_euro,
      COALESCE(SUM(amount_comp), 0) AS total_comp,
      COALESCE(SUM(amount_rep), 0) AS total_rep
     FROM donations
     WHERE donor_id = ? AND receiver_id = ? AND created_at >= ?`,
    [donorId, receiverId, cutoff]
  );
  const r = rows?.[0] ?? {};
  return {
    euro: Number(r.total_euro ?? 0),
    comp: Number(r.total_comp ?? 0),
    rep: Number(r.total_rep ?? 0),
  };
}

/** Enregistre un don. */
export async function create(fastify, data, connection = null) {
  const mysql = connection ?? getDb(fastify);
  const [result] = await mysql.query(
    `INSERT INTO donations (
      donor_id, receiver_id,
      amount_euro, amount_comp, amount_rep,
      amount_euro_received, amount_comp_received, amount_rep_received,
      tax_euro, tax_comp, tax_rep,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.donorId,
      data.receiverId,
      data.amountEuro,
      data.amountComp,
      data.amountRep,
      data.amountEuroReceived ?? 0,
      data.amountCompReceived ?? 0,
      data.amountRepReceived ?? 0,
      data.taxEuro ?? 0,
      data.taxComp ?? 0,
      data.taxRep ?? 0,
      data.createdAt ?? Date.now(),
    ]
  );
  return result.insertId;
}
