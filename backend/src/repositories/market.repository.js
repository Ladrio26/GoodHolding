import { getDb } from '../lib/getDb.js';
export async function createOffer(fastify, data) {
  const [result] = await getDb(fastify).query(
    `INSERT INTO market_offers (seller_user_id, offer_type, amount_euros_cents, amount_skill, price_euros_cents, price_skill)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.sellerUserId,
      data.offerType,
      data.amountEurosCents ?? 0,
      data.amountSkill ?? 0,
      data.priceEurosCents ?? 0,
      data.priceSkill ?? 0,
    ]
  );
  return result.insertId;
}

export async function getAllOffers(fastify) {
  const [rows] = await getDb(fastify).query(
    `SELECT mo.id, mo.seller_user_id, mo.offer_type, mo.amount_euros_cents, mo.amount_skill, mo.price_euros_cents, mo.price_skill, mo.created_at, u.pseudo AS seller_pseudo
     FROM market_offers mo
     LEFT JOIN users u ON u.id = mo.seller_user_id
     ORDER BY mo.created_at DESC`
  );
  return rows;
}

export async function getOfferCountByUserId(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    'SELECT COUNT(*) AS n FROM market_offers WHERE seller_user_id = ?',
    [userId]
  );
  return Number(rows[0]?.n ?? 0);
}

export async function getOfferById(fastify, offerId) {
  const [rows] = await getDb(fastify).query(
    'SELECT id, seller_user_id, offer_type, amount_euros_cents, amount_skill, price_euros_cents, price_skill, created_at FROM market_offers WHERE id = ? LIMIT 1',
    [offerId]
  );
  return rows[0] ?? null;
}

export async function getOfferByIdForUpdate(fastify, connection, offerId) {
  const [rows] = await connection.query(
    'SELECT id, seller_user_id, offer_type, amount_euros_cents, amount_skill, price_euros_cents, price_skill FROM market_offers WHERE id = ? LIMIT 1 FOR UPDATE',
    [offerId]
  );
  return rows[0] ?? null;
}

export async function deleteOffer(fastify, offerId) {
  const [result] = await getDb(fastify).query('DELETE FROM market_offers WHERE id = ?', [offerId]);
  return result.affectedRows > 0;
}

export async function deleteOfferWithConnection(connection, offerId) {
  const [result] = await connection.query('DELETE FROM market_offers WHERE id = ?', [offerId]);
  return result.affectedRows > 0;
}

export async function createTransaction(fastify, data, connection = null) {
  const mysql = connection ?? getDb(fastify);
  await mysql.query(
    `INSERT INTO market_transactions (buyer_user_id, seller_user_id, offer_type, amount_euros_cents, amount_skill, price_euros_cents, price_skill)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      data.buyerUserId,
      data.sellerUserId,
      data.offerType,
      data.amountEurosCents ?? 0,
      data.amountSkill ?? 0,
      data.priceEurosCents ?? 0,
      data.priceSkill ?? 0,
    ]
  );
}

export async function getHistoryByUserId(fastify, userId) {
  const [rows] = await getDb(fastify).query(
    `SELECT mt.id, mt.buyer_user_id, mt.seller_user_id, mt.offer_type,
            mt.amount_euros_cents, mt.amount_skill, mt.price_euros_cents, mt.price_skill, mt.created_at,
            ub.pseudo AS buyer_pseudo, us.pseudo AS seller_pseudo
     FROM market_transactions mt
     LEFT JOIN users ub ON ub.id = mt.buyer_user_id
     LEFT JOIN users us ON us.id = mt.seller_user_id
     WHERE mt.buyer_user_id = ? OR mt.seller_user_id = ?
     ORDER BY mt.created_at DESC
     LIMIT 100`,
    [userId, userId]
  );
  return rows ?? [];
}
