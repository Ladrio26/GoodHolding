import * as marketRepository from '../repositories/market.repository.js';
import * as marketService from '../services/market.service.js';

export async function list(request, reply) {
  const offers = await marketRepository.getAllOffers(request);
  const list = offers.map((o) => ({
    id: o.id,
    seller_user_id: o.seller_user_id,
    seller_pseudo: o.seller_pseudo ?? null,
    type: o.offer_type,
    amount_euros_cents: o.amount_euros_cents ?? 0,
    amount_skill: o.amount_skill ?? 0,
    price_euros_cents: o.price_euros_cents ?? 0,
    price_skill: o.price_skill ?? 0,
    created_at: o.created_at,
  }));
  return reply.send({ offers: list });
}

export async function create(request, reply) {
  const { userId } = request.user;
  const body = request.body ?? {};
  const { type, amount, price } = body;
  const result = await marketService.createOffer(request, userId, { type, amount, price });
  if (!result.ok) {
    const status =
      result.error === 'insufficient_euros' || result.error === 'insufficient_skill'
        ? 402
        : result.error === 'already_has_offer'
          ? 400
          : 400;
    return reply.status(status).send({ error: result.error, detail: result.detail });
  }
  return reply.code(201).send({ offerId: result.offerId });
}

export async function buy(request, reply) {
  const { userId } = request.user;
  const { offerId } = request.body ?? {};
  const id = Number(offerId);
  if (!Number.isInteger(id) || id <= 0) {
    return reply.status(400).send({ error: 'invalid_offer_id' });
  }
  const result = await marketService.buyOffer(request, userId, id);
  if (!result.ok) {
    const status =
      result.error === 'insufficient_euros' || result.error === 'insufficient_skill'
        ? 402
        : result.error === 'offer_not_found'
          ? 404
          : 400;
    return reply.status(status).send({ error: result.error });
  }
  return reply.send({ success: true });
}

export async function cancel(request, reply) {
  const { userId } = request.user;
  const { offerId } = request.body ?? {};
  const id = Number(offerId);
  if (!Number.isInteger(id) || id <= 0) {
    return reply.status(400).send({ error: 'invalid_offer_id' });
  }
  const result = await marketService.cancelOffer(request, userId, id);
  if (!result.ok) {
    const status = result.error === 'offer_not_found' ? 404 : 403;
    return reply.status(status).send({ error: result.error });
  }
  return reply.send({ success: true });
}

export async function history(request, reply) {
  const { userId } = request.user;
  const rows = await marketRepository.getHistoryByUserId(request, userId);
  const transactions = rows.map((r) => ({
    id: r.id,
    buyer_user_id: r.buyer_user_id,
    seller_user_id: r.seller_user_id,
    buyer_pseudo: r.buyer_pseudo ?? null,
    seller_pseudo: r.seller_pseudo ?? null,
    offer_type: r.offer_type,
    amount_euros_cents: r.amount_euros_cents ?? 0,
    amount_skill: r.amount_skill ?? 0,
    price_euros_cents: r.price_euros_cents ?? 0,
    price_skill: r.price_skill ?? 0,
    created_at: r.created_at,
  }));
  return reply.send({ transactions });
}
