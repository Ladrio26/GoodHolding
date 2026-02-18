/**
 * Boutique astronautes : 4 offres, refresh 2h, achat → reroll case achetée.
 * Coût = 10 000 × 2^(astronautes vivants), sans multiplicateur.
 */

import { getDb } from '../lib/getDb.js';
import * as spaceShopRepository from '../repositories/spaceShop.repository.js';
import * as astronautRepository from '../repositories/astronaut.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import { nextShopRefreshAt, SHOP_REFRESH_MS } from './spaceZones.service.js';
import {
  RARITY_WEIGHTS,
  rollRarity,
  rollPerkForRarity,
  rollFlaw,
  getPerkById,
  getFlawById,
  getPerkEffectText,
  getFlawEffectText,
} from '../config/spaceTraits.js';

const BASE_COST_SKILL = 10000;
const OFFERS_COUNT = 4;

function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

/** Coût d'une offre = 10_000 × 2^N_vivants (sans multiplicateur). */
export function getOfferCost(shopState, aliveCount) {
  return Math.floor(BASE_COST_SKILL * Math.pow(2, aliveCount));
}

/** Génère une offre (rarity, perk, flaw) avec seed. */
function generateOffer(seed) {
  const rarity = rollRarity(seed);
  const perk = rollPerkForRarity(rarity, seed + 100);
  const flaw = (rarity === 'rare' || rarity === 'epic' || rarity === 'legendary')
    ? rollFlaw(seed + 200, true)
    : rollFlaw(seed + 200, false);
  return {
    tempId: `offer_${seed}`,
    rarity,
    perkId: perk?.id ?? null,
    perkName: perk?.name ?? null,
    perkEffect: getPerkEffectText(perk),
    flawId: flaw?.id ?? null,
    flawName: flaw?.name ?? null,
    flawEffect: getFlawEffectText(flaw),
  };
}

/** Génère les 4 offres pour un owner à un instant (seed = owner_id + refresh_at). */
function generateOffers(ownerId, refreshAt) {
  const seedBase = ownerId * 1000 + Math.floor(refreshAt / 1000);
  const offers = [];
  for (let i = 0; i < OFFERS_COUNT; i++) {
    offers.push(generateOffer(seedBase + i * 13));
  }
  return offers;
}

/** Reroll une seule case (index 0..4). */
function rerollOfferAtIndex(offers, ownerId, refreshAt, index) {
  const seedBase = ownerId * 1000 + Math.floor(refreshAt / 1000) + (Date.now() % 100000) + index * 17;
  const newOffer = generateOffer(seedBase);
  const next = [...(offers || [])];
  next[index] = newOffer;
  return next;
}

/** Initialise ou rafraîchit la boutique si refresh_at est dépassé. */
export async function getOrRefreshShop(fastify, ownerId) {
  const now = Date.now();
  const nextRefresh = nextShopRefreshAt(now);
  let state = await spaceShopRepository.getByOwnerId(fastify, ownerId);

  if (!state) {
    const offers = generateOffers(ownerId, nextRefresh);
    await spaceShopRepository.upsert(fastify, ownerId, nextRefresh, 1, JSON.stringify(offers));
    state = { owner_id: ownerId, refresh_at: nextRefresh, cost_multiplier: 1, offers_json: JSON.stringify(offers) };
  } else {
    const refreshAt = Number(state.refresh_at ?? 0);
    if (refreshAt <= now) {
      const newRefresh = nextShopRefreshAt(now);
      const offers = generateOffers(ownerId, newRefresh);
      const mult = Number(state.cost_multiplier ?? 1);
      await spaceShopRepository.upsert(fastify, ownerId, newRefresh, mult, JSON.stringify(offers));
      state = { owner_id: ownerId, refresh_at: newRefresh, cost_multiplier: mult, offers_json: JSON.stringify(offers) };
    }
  }

  let offers = [];
  try {
    offers = state.offers_json ? JSON.parse(state.offers_json) : [];
  } catch {
    offers = generateOffers(ownerId, state.refresh_at);
  }
  if (offers.length !== OFFERS_COUNT) {
    offers = generateOffers(ownerId, state.refresh_at);
    await spaceShopRepository.upsert(fastify, ownerId, state.refresh_at, state.cost_multiplier, JSON.stringify(offers));
  }

  return {
    refreshAt: Number(state.refresh_at),
    costMultiplier: Number(state.cost_multiplier ?? 1),
    offers,
  };
}

/** Achat d'une offre à l'index donné : débit compétences, création astronaute, reroll case, double cost_multiplier. */
export async function buyOffer(fastify, ownerId, offerIndex, company) {
  if (offerIndex < 0 || offerIndex >= OFFERS_COUNT) return { error: 'invalid_offer_index' };

  const state = await getOrRefreshShop(fastify, ownerId);
  const offers = state.offers;
  const offer = offers[offerIndex];
  if (!offer) return { error: 'offer_not_found' };

  const aliveCount = await astronautRepository.getCountByOwnerId(fastify, ownerId, 'alive')
    + await astronautRepository.getCountByOwnerId(fastify, ownerId, 'assigned');
  const cost = getOfferCost(state, aliveCount);

  if ((company?.skill_points ?? 0) < cost) return { error: 'insufficient_skill', cost };

  const db = getDb(fastify);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [shopRows] = await conn.query(
      'SELECT refresh_at, cost_multiplier, offers_json FROM space_shop_state WHERE owner_id = ? FOR UPDATE',
      [ownerId]
    );
    const current = shopRows?.[0];
    if (!current) {
      await conn.rollback();
      conn.release();
      return { error: 'shop_not_found' };
    }

    const aliveCount2 = await astronautRepository.getCountByOwnerId(fastify, ownerId, 'alive')
      + await astronautRepository.getCountByOwnerId(fastify, ownerId, 'assigned');
    const cost2 = Math.floor(BASE_COST_SKILL * Math.pow(2, aliveCount2));
    if ((company?.skill_points ?? 0) < cost2) {
      await conn.rollback();
      conn.release();
      return { error: 'insufficient_skill', cost: cost2 };
    }

    await companyRepository.updateCompanyEurosAndSkill(
      fastify,
      ownerId,
      company.euros_cents ?? 0,
      (company.skill_points ?? 0) - cost2,
      conn
    );
    const newAstronautId = await astronautRepository.createWithTraits(
      fastify,
      ownerId,
      offer.rarity ?? 'common',
      offer.perkId ?? null,
      offer.flawId ?? null,
      conn
    );

    let nextOffers = current.offers_json ? JSON.parse(current.offers_json) : [];
    nextOffers = rerollOfferAtIndex(nextOffers, ownerId, Number(current.refresh_at), offerIndex);
    await conn.query(
      `UPDATE space_shop_state SET offers_json = ?, updated_at = CURRENT_TIMESTAMP WHERE owner_id = ?`,
      [JSON.stringify(nextOffers), ownerId]
    );

    await conn.commit();
    conn.release();

    return {
      ok: true,
      astronautId: newAstronautId,
      cost: cost2,
      offer: { ...offer, rarity: offer.rarity, perkId: offer.perkId, flawId: offer.flawId },
      newOffers: nextOffers,
      newCostMultiplier: 1,
    };
  } catch (e) {
    await conn.rollback();
    conn.release();
    throw e;
  }
}
