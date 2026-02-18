/**
 * Dons de ressources entre joueurs.
 * Règles : donneur mieux classé que receveur, plafonds 4h prod, taxe 20%, fenêtre 24h.
 */

import * as rankingRepository from '../repositories/ranking.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as donationRepository from '../repositories/donation.repository.js';
import * as pushRepository from '../repositories/push.repository.js';
import * as pushService from '../services/push.service.js';
import { getProductionRatesForUser, getStateForUserId } from './game.controller.js';

const MIN_PLAFOND_EURO = 20000 * 100; // 20 000 € en centimes
const MIN_PLAFOND_COMP = 10000;
const MIN_PLAFOND_REP = 1000;
const TAX_RATE = 0.2;

function getRankingWithRanks(fastify) {
  return rankingRepository.getRanking(fastify).then((rows) => {
    return rows.map((row, i) => ({
      ...row,
      rank: i + 1,
    }));
  });
}

/** Retourne le rang du joueur (1 = meilleur), ou null. */
async function getDonorRank(fastify, donorId) {
  const rows = await getRankingWithRanks(fastify);
  const entry = rows.find((r) => Number(r.user_id) === Number(donorId));
  return entry?.rank ?? null;
}

/** Retourne le rang du receveur, ou null. */
async function getReceiverRank(fastify, receiverId) {
  const rows = await getRankingWithRanks(fastify);
  const entry = rows.find((r) => Number(r.user_id) === Number(receiverId));
  return entry?.rank ?? null;
}

/** Vérifie que le donneur peut donner au receveur (donneur mieux classé, et receveur à au moins 6 places en dessous). */
const DONATION_RANK_GAP = 5; // on ne peut pas donner aux 5 places directement en dessous
async function canDonateTo(fastify, donorId, receiverId) {
  if (Number(donorId) === Number(receiverId)) return false;
  const donorRank = await getDonorRank(fastify, donorId);
  const receiverRank = await getReceiverRank(fastify, receiverId);
  if (donorRank == null || receiverRank == null) return false;
  return donorRank < receiverRank && receiverRank > donorRank + DONATION_RANK_GAP;
}

/** Calcule les plafonds de don pour un receveur (4h prod, avec minimum). */
async function getDonationCeilings(fastify, receiverId) {
  const prod = await getProductionRatesForUser(fastify, receiverId);
  const prodEuro4h = (prod.eurosPerSec ?? 0) * 3600 * 4;
  const prodComp4h = (prod.skillPerSec ?? 0) * 3600 * 4;
  const prodRep4h = (prod.reputationPerSec ?? 0) * 3600 * 4;

  const plafondEuro = Math.max(Math.floor(prodEuro4h * 100), MIN_PLAFOND_EURO);
  const plafondComp = Math.max(Math.floor(prodComp4h), MIN_PLAFOND_COMP);
  const plafondRep = Math.max(Math.floor(prodRep4h), MIN_PLAFOND_REP);

  return { plafondEuro, plafondComp, plafondRep };
}

/** Recherche de joueurs (autocomplete) — uniquement ceux moins bien classés que le donneur. */
export async function searchReceivers(request, reply) {
  const donorId = request.user?.userId;
  if (!donorId) return reply.status(401).send({ error: 'unauthorized' });

  const q = String(request.query?.q ?? '').trim();
  if (q.length < 2) return reply.send({ users: [] });

  const users = await userRepository.searchUsersByPseudo(request, q, 15);
  if (users.length === 0) return reply.send({ users: [] });

  const donorRank = await getDonorRank(request, donorId);
  if (donorRank == null) return reply.send({ users: [] });

  const rows = await getRankingWithRanks(request);
  const rankByUserId = Object.fromEntries(rows.map((r) => [r.user_id, r.rank]));

  const allowed = users.filter((u) => {
    const rRank = rankByUserId[u.id];
    if (rRank == null) return false;
    return rRank > donorRank + DONATION_RANK_GAP && Number(u.id) !== Number(donorId);
  });

  const result = await Promise.all(
    allowed.map(async (u) => {
      const prod = await getProductionRatesForUser(request, u.id);
      return {
        id: u.id,
        pseudo: u.pseudo || u.email,
        rank: rankByUserId[u.id],
        eurosPerHour: (prod.eurosPerSec ?? 0) * 3600,
        skillPerHour: (prod.skillPerSec ?? 0) * 3600,
        reputationPerHour: (prod.reputationPerSec ?? 0) * 3600,
      };
    })
  );

  return reply.send({ users: result });
}

/** Limites de don restantes (plafond - déjà donné sur 24h) pour donor -> receiver. */
export async function getLimits(request, reply) {
  const donorId = request.user?.userId;
  if (!donorId) return reply.status(401).send({ error: 'unauthorized' });

  const receiverId = request.query?.receiverId ?? request.params?.receiverId;
  if (!receiverId) return reply.status(400).send({ error: 'receiverId required' });

  const can = await canDonateTo(request, donorId, receiverId);
  if (!can) return reply.status(403).send({ error: 'cannot_donate_to_receiver' });

  const ceilings = await getDonationCeilings(request, receiverId);
  const donated = await donationRepository.getDonatedInLast24h(
    request,
    donorId,
    receiverId
  );

  const remainingEuro = Math.max(0, ceilings.plafondEuro - donated.euro);
  const remainingComp = Math.max(0, ceilings.plafondComp - donated.comp);
  const remainingRep = Math.max(0, ceilings.plafondRep - donated.rep);

  const [userRows] = await request.db.query(
    'SELECT id, pseudo FROM users WHERE id = ? LIMIT 1',
    [receiverId]
  );
  const receiverUser = userRows?.[0];

  return reply.send({
    receiverId: Number(receiverId),
    receiverPseudo: receiverUser?.pseudo || `Joueur #${receiverId}`,
    ceilings: {
      euro: ceilings.plafondEuro,
      comp: ceilings.plafondComp,
      rep: ceilings.plafondRep,
    },
    donated24h: {
      euro: donated.euro,
      comp: donated.comp,
      rep: donated.rep,
    },
    remaining: {
      euro: remainingEuro,
      comp: remainingComp,
      rep: remainingRep,
    },
  });
}

/** Exécute un don. */
export async function execute(request, reply) {
  const donorId = request.user?.userId;
  if (!donorId) return reply.status(401).send({ error: 'unauthorized' });

  const { receiverId, euros, comp, rep } = request.body ?? {};
  if (!receiverId) return reply.status(400).send({ error: 'receiverId required' });

  let amountEuro = Math.floor(Number(euros ?? 0) * 100);
  let amountComp = Math.floor(Number(comp ?? 0));
  let amountRep = Math.floor(Number(rep ?? 0));

  if (amountEuro < 0) amountEuro = 0;
  if (amountComp < 0) amountComp = 0;
  if (amountRep < 0) amountRep = 0;

  if (amountEuro === 0 && amountComp === 0 && amountRep === 0) {
    return reply.status(400).send({ error: 'at_least_one_amount_required' });
  }

  const can = await canDonateTo(request, donorId, receiverId);
  if (!can) return reply.status(403).send({ error: 'cannot_donate_to_receiver' });

  const ceilings = await getDonationCeilings(request, receiverId);
  const donated = await donationRepository.getDonatedInLast24h(
    request,
    donorId,
    receiverId
  );

  const remainingEuro = Math.max(0, ceilings.plafondEuro - donated.euro);
  const remainingComp = Math.max(0, ceilings.plafondComp - donated.comp);
  const remainingRep = Math.max(0, ceilings.plafondRep - donated.rep);

  if (amountEuro > remainingEuro || amountComp > remainingComp || amountRep > remainingRep) {
    return reply.status(400).send({ error: 'exceeds_donation_limit' });
  }

  await getStateForUserId(request, donorId);

  const donorCompany = await companyRepository.getCompanyByUserId(request, donorId);
  if (!donorCompany) return reply.status(404).send({ error: 'donor_company_not_found' });

  const currentEuro = Number(donorCompany.euros_cents ?? 0);
  const currentComp = Number(donorCompany.skill_points ?? 0);
  const currentRep = Number(donorCompany.reputation_points ?? 0);

  if (currentEuro < amountEuro || currentComp < amountComp || currentRep < amountRep) {
    return reply.status(402).send({ error: 'insufficient_resources' });
  }

  const amountEuroReceived = Math.floor(amountEuro * (1 - TAX_RATE));
  const amountCompReceived = Math.floor(amountComp * (1 - TAX_RATE));
  const amountRepReceived = Math.floor(amountRep * (1 - TAX_RATE));

  const taxEuro = amountEuro - amountEuroReceived;
  const taxComp = amountComp - amountCompReceived;
  const taxRep = amountRep - amountRepReceived;

  await getStateForUserId(request, receiverId);

  const receiverCompany = await companyRepository.getCompanyByUserId(request, receiverId);
  if (!receiverCompany) return reply.status(404).send({ error: 'receiver_company_not_found' });

  const conn = await request.db.getConnection();
  try {
    await conn.beginTransaction();

    const donorNewEuro = currentEuro - amountEuro;
    const donorNewComp = currentComp - amountComp;
    const donorNewRep = currentRep - amountRep;
    await companyRepository.updateCompanyEurosSkillRep(
      request,
      donorId,
      donorNewEuro,
      donorNewComp,
      donorNewRep,
      conn
    );

    const receiverNewEuro = Number(receiverCompany.euros_cents ?? 0) + amountEuroReceived;
    const receiverNewComp = Number(receiverCompany.skill_points ?? 0) + amountCompReceived;
    const receiverNewRep = Number(receiverCompany.reputation_points ?? 0) + amountRepReceived;
    const repAccum = Number(receiverCompany.reputation_accumulator ?? 0) || 0;
    const nowMs = Date.now();
    await companyRepository.updateCompanyResources(
      request,
      receiverId,
      receiverNewEuro,
      receiverNewComp,
      receiverNewRep,
      repAccum,
      nowMs,
      conn
    );

    await donationRepository.create(
      request,
      {
        donorId,
        receiverId,
        amountEuro,
        amountComp,
        amountRep,
        amountEuroReceived,
        amountCompReceived,
        amountRepReceived,
        taxEuro,
        taxComp,
        taxRep,
        createdAt: nowMs,
      },
      conn
    );

    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  const donorPseudo = request.user?.pseudo ?? request.user?.email ?? 'Un joueur';
  const [receiverRows] = await request.db.query(
    'SELECT pseudo FROM users WHERE id = ? LIMIT 1',
    [receiverId]
  );
  const receiverPseudo = receiverRows?.[0]?.pseudo ?? `Joueur #${receiverId}`;

  const subs = await pushRepository.getUserSubscriptions(request, receiverId);
  if (subs.length > 0) {
    await pushService.sendToUser(request, receiverId, {
      title: 'Don reçu',
      body: `${donorPseudo} vous a envoyé ${amountEuroReceived / 100} €, ${amountCompReceived} comp., ${amountRepReceived} rép.`,
      url: '/donations',
      tag: 'donation-received',
      data: { donorId, amountEuroReceived, amountCompReceived, amountRepReceived },
    });
  }

  request.server.log.info(
    { donorId, receiverId, amountEuro, amountComp, amountRep },
    'donation executed'
  );

  return reply.code(201).send({
    ok: true,
    sent: { euro: amountEuro / 100, comp: amountComp, rep: amountRep },
    received: {
      euro: amountEuroReceived / 100,
      comp: amountCompReceived,
      rep: amountRepReceived,
    },
    tax: { euro: taxEuro / 100, comp: taxComp, rep: taxRep },
  });
}
