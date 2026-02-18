import { getDb } from '../lib/getDb.js';
import * as marketRepository from '../repositories/market.repository.js';
import * as companyRepository from '../repositories/company.repository.js';

/**
 * Créer une offre.
 * - sell_euros : amount = euros (cents), price = compétences demandées. Prix autorisé 50%–100% (ex: 1000€ → 500 à 1000 comp.).
 * - sell_skill : amount = compétences, price = euros (cents) demandés. Prix autorisé 100%–200% (ex: 1000 comp. → 1000 à 2000€).
 * On retire les ressources du vendeur (sans les compter dans total_*_spent).
 */
export async function createOffer(fastify, userId, { type, amount, price }) {
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return { ok: false, error: 'company_not_found' };

  const existingCount = await marketRepository.getOfferCountByUserId(fastify, userId);
  if (existingCount > 0) return { ok: false, error: 'already_has_offer' };

  const amountNum = Number(amount);
  const priceNum = Number(price);
  if (!Number.isFinite(amountNum) || amountNum <= 0 || !Number.isFinite(priceNum) || priceNum <= 0) {
    return { ok: false, error: 'invalid_amount_or_price' };
  }

  if (type === 'sell_euros') {
    const amountEurosCents = Math.floor(amountNum * 100);
    const priceSkill = priceNum;
    const eurosValue = amountEurosCents / 100;
    const minSkill = eurosValue * 0.5;
    const maxSkill = eurosValue * 1.0;
    if (priceSkill < minSkill || priceSkill > maxSkill) {
      return { ok: false, error: 'price_out_of_range', detail: `Compétences demandées entre ${minSkill} et ${maxSkill}` };
    }
    if ((company.euros_cents ?? 0) < amountEurosCents) {
      return { ok: false, error: 'insufficient_euros' };
    }
    const newEuros = (company.euros_cents ?? 0) - amountEurosCents;
    await companyRepository.updateCompanyEurosAndSkill(fastify, userId, newEuros, company.skill_points ?? 0);
    const id = await marketRepository.createOffer(fastify, {
      sellerUserId: userId,
      offerType: 'sell_euros',
      amountEurosCents,
      amountSkill: 0,
      priceEurosCents: 0,
      priceSkill: priceSkill,
    });
    return { ok: true, offerId: id };
  }

  if (type === 'sell_skill') {
    const amountSkill = Math.floor(amountNum);
    if (amountSkill <= 0) return { ok: false, error: 'invalid_amount_or_price' };
    const priceEurosCents = Math.floor(priceNum * 100);
    const minEurosCents = Math.floor(amountSkill * 100);
    const maxEurosCents = Math.floor(amountSkill * 200);
    if (priceEurosCents < minEurosCents || priceEurosCents > maxEurosCents) {
      return { ok: false, error: 'price_out_of_range', detail: `Euros demandés entre ${minEurosCents / 100} et ${maxEurosCents / 100}` };
    }
    const currentSkill = Number(company.skill_points ?? 0);
    if (currentSkill < amountSkill) {
      return { ok: false, error: 'insufficient_skill' };
    }
    const newSkill = currentSkill - amountSkill;
    await companyRepository.updateCompanyEurosAndSkill(fastify, userId, company.euros_cents ?? 0, newSkill);
    const id = await marketRepository.createOffer(fastify, {
      sellerUserId: userId,
      offerType: 'sell_skill',
      amountEurosCents: 0,
      amountSkill: amountSkill,
      priceEurosCents,
      priceSkill: 0,
    });
    return { ok: true, offerId: id };
  }

  return { ok: false, error: 'invalid_type' };
}

/**
 * Annuler une offre (uniquement le vendeur). Rembourse les ressources.
 */
export async function cancelOffer(fastify, userId, offerId) {
  const offer = await marketRepository.getOfferById(fastify, offerId);
  if (!offer) return { ok: false, error: 'offer_not_found' };
  if (Number(offer.seller_user_id) !== Number(userId)) {
    return { ok: false, error: 'not_seller' };
  }
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return { ok: false, error: 'company_not_found' };

  if (offer.offer_type === 'sell_euros') {
    const refundEuros = (company.euros_cents ?? 0) + Number(offer.amount_euros_cents ?? 0);
    await companyRepository.updateCompanyEurosAndSkill(fastify, userId, refundEuros, company.skill_points ?? 0);
  } else {
    const refundSkill = (company.skill_points ?? 0) + Number(offer.amount_skill ?? 0);
    await companyRepository.updateCompanyEurosAndSkill(fastify, userId, company.euros_cents ?? 0, refundSkill);
  }
  await marketRepository.deleteOffer(fastify, offerId);
  return { ok: true };
}

/**
 * Acheter une offre. Transaction atomique : SELECT FOR UPDATE, vérif acheteur, transferts, DELETE.
 */
export async function buyOffer(fastify, userId, offerId) {
  const db = getDb(fastify);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const offer = await marketRepository.getOfferByIdForUpdate(fastify, connection, offerId);
    if (!offer) {
      await connection.rollback();
      return { ok: false, error: 'offer_not_found' };
    }
    if (Number(offer.seller_user_id) === Number(userId)) {
      await connection.rollback();
      return { ok: false, error: 'cannot_buy_own_offer' };
    }

    const buyer = await companyRepository.getCompanyByUserId(fastify, userId, connection);
    const seller = await companyRepository.getCompanyByUserId(fastify, offer.seller_user_id, connection);
    if (!buyer || !seller) {
      await connection.rollback();
      return { ok: false, error: 'company_not_found' };
    }

    if (offer.offer_type === 'sell_euros') {
      const priceSkill = Number(offer.price_skill ?? 0);
      const amountEurosCents = Number(offer.amount_euros_cents ?? 0);
      if ((buyer.skill_points ?? 0) < priceSkill) {
        await connection.rollback();
        return { ok: false, error: 'insufficient_skill' };
      }
      const sellerNewEuros = seller.euros_cents ?? 0;
      const sellerNewSkill = (seller.skill_points ?? 0) + priceSkill;
      const buyerNewEuros = (buyer.euros_cents ?? 0) + amountEurosCents;
      const buyerNewSkill = (buyer.skill_points ?? 0) - priceSkill;
      if (buyerNewSkill < 0) {
        await connection.rollback();
        return { ok: false, error: 'insufficient_skill' };
      }
      await companyRepository.updateCompanyEurosAndSkill(fastify, offer.seller_user_id, sellerNewEuros, sellerNewSkill, connection);
      await companyRepository.updateCompanyEurosAndSkill(fastify, userId, buyerNewEuros, buyerNewSkill, connection);
    } else {
      // sell_skill : vendeur a déjà été débité des compétences à la création de l'offre.
      // À l'achat : vendeur reçoit uniquement le prix en € (pas les compétences qu'il a vendues).
      const priceEurosCents = Number(offer.price_euros_cents ?? 0);
      const amountSkill = Number(offer.amount_skill ?? 0);
      if ((buyer.euros_cents ?? 0) < priceEurosCents) {
        await connection.rollback();
        return { ok: false, error: 'insufficient_euros' };
      }
      const sellerNewEuros = (seller.euros_cents ?? 0) + priceEurosCents;
      const sellerNewSkill = seller.skill_points ?? 0; // ne pas redonner amountSkill : il a été vendu à l'acheteur
      const buyerNewEuros = (buyer.euros_cents ?? 0) - priceEurosCents;
      const buyerNewSkill = (buyer.skill_points ?? 0) + amountSkill;
      if (buyerNewEuros < 0) {
        await connection.rollback();
        return { ok: false, error: 'insufficient_euros' };
      }
      await companyRepository.updateCompanyEurosAndSkill(fastify, offer.seller_user_id, sellerNewEuros, sellerNewSkill, connection);
      await companyRepository.updateCompanyEurosAndSkill(fastify, userId, buyerNewEuros, buyerNewSkill, connection);
    }

    await marketRepository.createTransaction(fastify, {
      buyerUserId: userId,
      sellerUserId: offer.seller_user_id,
      offerType: offer.offer_type,
      amountEurosCents: offer.amount_euros_cents ?? 0,
      amountSkill: offer.amount_skill ?? 0,
      priceEurosCents: offer.price_euros_cents ?? 0,
      priceSkill: offer.price_skill ?? 0,
    }, connection);
    await marketRepository.deleteOfferWithConnection(connection, offerId);
    await connection.commit();
    return { ok: true };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}
