/**
 * Évènements coopératifs holding : spawn, contributions, fin, rewards.
 * Spawn quotidien à 18h Paris (100 % pour chaque holding). Ancienne fenêtre 12h-20h + aléatoire désactivée.
 */

import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import * as holdingRepository from '../repositories/holding.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import * as pushService from './push.service.js';
import { getProductionEurosPerSecForUser, getStateForUserId } from '../controllers/game.controller.js';

const BONUS_POOL = [
  { key: 'prod_global', name: '+1% prod globale holding', value: 0.01 },
  { key: 'project_cost', name: '-1% coût projets', value: 0.01 },
  { key: 'employee_cap', name: '+1 cap employés', value: 1 },
  { key: 'reputation', name: '+5% prod réputation', value: 0.05 },
  { key: 'treasury_passive', name: 'Trésorerie passive', value: 0 },
];

const TREASURY_PASSIVE_BY_DIFF = [
  { min: 1, max: 3, minCentsPerHour: 100000, maxCentsPerHour: 150000 },
  { min: 4, max: 6, minCentsPerHour: 150000, maxCentsPerHour: 250000 },
  { min: 7, max: 8, minCentsPerHour: 250000, maxCentsPerHour: 350000 },
  { min: 9, max: 10, minCentsPerHour: 350000, maxCentsPerHour: 500000 },
];

function getParisHour() {
  const now = new Date();
  const parisStr = now.toLocaleString('en-US', { timeZone: 'Europe/Paris' });
  const parisDate = new Date(parisStr);
  return parisDate.getHours();
}

function getParisDateStr() {
  const now = new Date();
  const parisStr = now.toLocaleString('en-US', { timeZone: 'Europe/Paris' });
  const d = new Date(parisStr);
  return d.toISOString().slice(0, 10);
}

function getParisTodayEndMs() {
  const todayStr = getParisDateStr();
  return new Date(`${todayStr}T22:59:59.999Z`).getTime();
}

export function isInSpawnWindow() {
  const hour = getParisHour();
  return hour >= 12 && hour < 20;
}

/** True si c'est l'heure de Paris 18h (pour le spawn quotidien). */
export function isParis18h() {
  return getParisHour() === 18;
}

export function getRewardMultiplier(difficulty) {
  return 1 + difficulty * 0.5;
}

/**
 * Prévisualisation des récompenses individuelles en cas de succès (1h de prod × multiplicateur).
 * Prend en compte le talent Évènementiel (+20 %) si hasEvenementielTalent est true.
 * @param {number} difficulty - difficulté de l'événement (1-10)
 * @param {{ eurosPerSec?: number, skillPerSec?: number, reputationPerSec?: number }} production - prod du joueur
 * @param {boolean} [hasEvenementielTalent=false] - si le joueur a le talent Évènementiel
 */
export function getIndividualRewardPreview(difficulty, production, hasEvenementielTalent = false) {
  const multiplier = getRewardMultiplier(difficulty);
  const eurosPerSec = production?.eurosPerSec ?? 0;
  const skillPerSec = production?.skillPerSec ?? 0;
  const repPerSec = production?.reputationPerSec ?? 0;
  let eurosCents = Math.floor(eurosPerSec * 3600 * 100 * multiplier);
  let skill = skillPerSec * 3600 * multiplier;
  let reputation = repPerSec * 3600 * multiplier;
  if (hasEvenementielTalent) {
    eurosCents = Math.floor(eurosCents * 1.2);
    skill *= 1.2;
    reputation *= 1.2;
  }
  return { eurosCents, skill, reputation };
}

/**
 * Descriptions des récompenses holding en cas de succès (pour affichage pendant l'événement).
 * Ces récompenses sont tirées au sort par le jeu à la fin de l'événement, pas fixées à l'avance.
 */
export function getHoldingRewardDescriptions(difficulty) {
  const lines = [
    'Remboursement de vos contributions',
    '1 bonus permanent tiré au sort parmi : +1% prod globale, -1% coût projets, +1 cap employés, +5% prod réputation',
  ];
  if (difficulty >= 7) {
    lines.push('+ 1 bonus permanent supplémentaire (tiré au sort, difficulté ≥ 7)');
  }
  const range = TREASURY_PASSIVE_BY_DIFF.find((r) => difficulty >= r.min && difficulty <= r.max);
  if (range) {
    const minEuros = (range.minCentsPerHour / 100).toLocaleString('fr-FR');
    const maxEuros = (range.maxCentsPerHour / 100).toLocaleString('fr-FR');
    lines.push(`Trésorerie passive (montant aléatoire dans la fourchette) : ${minEuros} €/h à ${maxEuros} €/h pour la holding`);
  }
  return lines;
}

function getPityChance(daysWithoutEvent) {
  if (daysWithoutEvent === 0) return 0.5;
  if (daysWithoutEvent === 1) return 0.75;
  return 1.0;
}

async function getHoldingTotalProduction(fastify, holdingId) {
  const members = await holdingRepository.getHoldingMembers(fastify, holdingId);
  let eurosPerSec = 0;
  let skillPerSec = 0;
  let reputationPerSec = 0;
  for (const m of members) {
    const state = await getStateForUserId(fastify, m.user_id);
    if (state?.production) {
      eurosPerSec += state.production.eurosPerSec ?? 0;
      skillPerSec += state.production.skillPerSec ?? 0;
      reputationPerSec += state.production.reputationPerSec ?? 0;
    }
  }
  return { eurosPerSec, skillPerSec, reputationPerSec };
}

function pickRandomResources() {
  const resources = ['euros', 'skill', 'reputation'];
  const count = 1 + Math.floor(Math.random() * 3);
  const shuffled = [...resources].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

/**
 * Crée un événement pour une holding (appelé par le spawn quotidien 18h ou manuel).
 * Prérequis : pas d'événement actif, last_event_day !== aujourd'hui (pour 18h).
 */
async function createOneHoldingEvent(fastify, holdingId) {
  const nowMs = Date.now();
  const todayStr = getParisDateStr();
  const prod = await getHoldingTotalProduction(fastify, holdingId);
  const durationHours = 1 + Math.floor(Math.random() * 6);
  const endCapMs = getParisTodayEndMs();
  const endMs = Math.min(nowMs + durationHours * 3600000, endCapMs);
  const visibleUntilMs = endMs + 3600000;

  const resources = pickRandomResources();
  const isEuros = resources.includes('euros');
  const isSkill = resources.includes('skill');
  const isRep = resources.includes('reputation');

  const prodEuros1h = (prod.eurosPerSec ?? 0) * 3600 * 100;
  const prodSkill1h = (prod.skillPerSec ?? 0) * 3600;
  const prodRep1h = (prod.reputationPerSec ?? 0) * 3600;

  const easyFactor = 0.5;
  const hardFactor = 5.0;
  const t = Math.random();
  const factor = easyFactor + t * (hardFactor - easyFactor);
  const durationFactor = durationHours / 6;
  const targetMultiplier = factor * durationFactor;

  let targetEuros = 0;
  let targetSkill = 0;
  let targetReputation = 0;
  if (isEuros) targetEuros = Math.floor(prodEuros1h * targetMultiplier);
  if (isSkill) targetSkill = prodSkill1h * targetMultiplier;
  if (isRep) targetReputation = prodRep1h * targetMultiplier;

  const durationShort = durationHours <= 2 ? 3 : durationHours <= 4 ? 2 : 1;
  const nbResources = resources.length;
  const quantityHard = targetMultiplier > 2.5 ? 3 : targetMultiplier > 1.5 ? 2 : 1;
  const difficulty = Math.min(10, Math.max(1, Math.floor(durationShort + nbResources + quantityHard + Math.random() * 2)));

  const event = {
    holdingId,
    name: holdingEventRepository.pickRandomEventName(),
    difficulty,
    startAtMs: nowMs,
    endAtMs: endMs,
    visibleUntilMs,
    targetEuros,
    targetSkill,
    targetReputation,
  };

  const eventId = await holdingEventRepository.createEvent(fastify, event);
  await holdingEventRepository.upsertHoldingEventHistory(fastify, holdingId, todayStr, 0);

  try {
    await pushService.sendToHolding(fastify, holdingId, {
      title: '🚨 Évènement de holding !',
      body: 'Un évènement vient d\'apparaître. Coopérez avant la fin du temps !',
      url: '/holding-event',
      tag: 'holding-event',
      data: { eventId },
    });
    await holdingEventRepository.setEventNotified(fastify, eventId);
  } catch (e) {
    fastify.log.warn(e, 'push holding event');
  }

  return holdingEventRepository.getEventById(fastify, eventId);
}

/**
 * Spawn quotidien à 18h Paris : 100 % de chance pour cette holding si pas encore d'événement aujourd'hui.
 */
export async function trySpawnEventDailyAt18h(fastify, holdingId) {
  let history = await holdingEventRepository.getHoldingEventHistory(fastify, holdingId);
  if (!history) {
    await holdingEventRepository.upsertHoldingEventHistory(fastify, holdingId, null, 0);
    history = await holdingEventRepository.getHoldingEventHistory(fastify, holdingId);
  }
  if (!history) return null;

  const todayStr = getParisDateStr();
  const lastDay = history.last_event_day ? String(history.last_event_day).slice(0, 10) : null;
  if (lastDay === todayStr) return null;

  const existingEvent = await holdingEventRepository.getActiveEventForHolding(fastify, holdingId);
  if (existingEvent) return null;

  return createOneHoldingEvent(fastify, holdingId);
}

const lastDaily18hSpawnDateByServer = new Map();

/** Retourne tous les IDs de serveur (config + platform_servers). */
async function getAllServerIds(fastify) {
  const { getMasterPool } = await import('../lib/MasterDb.js');
  const SERVERS = (await import('../config/servers.js')).default;
  const ids = new Set(Object.keys(SERVERS));
  try {
    const master = await getMasterPool();
    const [rows] = await master.execute('SELECT server_id FROM platform_servers');
    for (const r of rows || []) ids.add(r.server_id);
  } catch {
    // ignore
  }
  return [...ids];
}

/**
 * À appeler périodiquement (ex. toutes les minutes). Si on est à 18h Paris et qu'on n'a pas encore
 * exécuté le spawn aujourd'hui par serveur (vérifié en BDD pour éviter les doublons),
 * crée un événement pour chaque holding de chaque serveur (100 % par holding).
 */
export async function runDaily18hSpawn(fastify) {
  if (!isParis18h()) return;
  const todayStr = getParisDateStr();

  const { getPoolForServer } = await import('../lib/DbFactory.js');
  const serverIds = await getAllServerIds(fastify);

  for (const serverId of serverIds) {
    if (lastDaily18hSpawnDateByServer.get(serverId) === todayStr) continue;

    try {
      const pool = await getPoolForServer(serverId);
      const ctx = { mysql: pool, log: fastify.log };

      const claimed = await holdingEventRepository.tryClaim18hSpawnForDate(ctx, todayStr);
      if (!claimed) continue;
      lastDaily18hSpawnDateByServer.set(serverId, todayStr);

      const holdingIds = await holdingRepository.getAllHoldingIds(ctx);
      for (const holdingId of holdingIds) {
        try {
          const event = await trySpawnEventDailyAt18h(ctx, holdingId);
          if (event) fastify.log.info({ serverId, holdingId, eventId: event.id, name: event.name }, 'holding event spawned at 18h');
        } catch (e) {
          fastify.log.warn(e, { serverId, holdingId }, 'holding event spawn at 18h failed');
        }
      }
    } catch (e) {
      fastify.log.warn(e, { serverId, msg: 'skip server for 18h spawn' });
    }
  }
}

export async function trySpawnEvent(fastify, holdingId) {
  if (!isInSpawnWindow()) return null;

  let history = await holdingEventRepository.getHoldingEventHistory(fastify, holdingId);
  if (!history) {
    await holdingEventRepository.upsertHoldingEventHistory(fastify, holdingId, null, 0);
    history = await holdingEventRepository.getHoldingEventHistory(fastify, holdingId);
  }
  if (!history) return null;

  const todayStr = getParisDateStr();
  const lastDay = history.last_event_day ? String(history.last_event_day).slice(0, 10) : null;
  if (lastDay === todayStr) return null;

  const existingEvent = await holdingEventRepository.getActiveEventForHolding(fastify, holdingId);
  if (existingEvent) return existingEvent;

  const nowMs = Date.now();
  // Une seule tentative de spawn par tranche de 24h : si on a déjà tenté récemment, ne pas relancer le dé
  if (holdingEventRepository.isWithin24hOfLastSpawnAttempt(history, nowMs)) {
    return null;
  }
  await holdingEventRepository.setLastSpawnAttemptMs(fastify, holdingId, nowMs);

  const daysWithout = Number(history.days_without_event ?? 0);
  const chance = getPityChance(daysWithout); // 50% si 0 jour, 75% si 1, 100% si 2+
  if (Math.random() >= chance) {
    await holdingEventRepository.incrementDaysWithoutEvent(fastify, holdingId);
    return null;
  }

  const prod = await getHoldingTotalProduction(fastify, holdingId);
  const durationHours = 1 + Math.floor(Math.random() * 6);
  const endCapMs = getParisTodayEndMs();
  const endMs = Math.min(nowMs + durationHours * 3600000, endCapMs);
  const visibleUntilMs = endMs + 3600000;

  const resources = pickRandomResources();
  const isEuros = resources.includes('euros');
  const isSkill = resources.includes('skill');
  const isRep = resources.includes('reputation');

  const prodEuros1h = (prod.eurosPerSec ?? 0) * 3600 * 100;
  const prodSkill1h = (prod.skillPerSec ?? 0) * 3600;
  const prodRep1h = (prod.reputationPerSec ?? 0) * 3600;

  const easyFactor = 0.5;
  const hardFactor = 5.0;
  const t = Math.random();
  const factor = easyFactor + t * (hardFactor - easyFactor);
  const durationFactor = durationHours / 6;
  const targetMultiplier = factor * durationFactor;

  let targetEuros = 0;
  let targetSkill = 0;
  let targetReputation = 0;
  if (isEuros) targetEuros = Math.floor(prodEuros1h * targetMultiplier);
  if (isSkill) targetSkill = prodSkill1h * targetMultiplier;
  if (isRep) targetReputation = prodRep1h * targetMultiplier;

  const durationShort = durationHours <= 2 ? 3 : durationHours <= 4 ? 2 : 1;
  const nbResources = resources.length;
  const quantityHard = targetMultiplier > 2.5 ? 3 : targetMultiplier > 1.5 ? 2 : 1;
  const difficulty = Math.min(10, Math.max(1, Math.floor(durationShort + nbResources + quantityHard + Math.random() * 2)));

  const event = {
    holdingId,
    name: holdingEventRepository.pickRandomEventName(),
    difficulty,
    startAtMs: nowMs,
    endAtMs: endMs,
    visibleUntilMs,
    targetEuros,
    targetSkill,
    targetReputation,
  };

  const eventId = await holdingEventRepository.createEvent(fastify, event);
  await holdingEventRepository.upsertHoldingEventHistory(fastify, holdingId, todayStr, 0);

  // Push notification : évènement holding apparu
  await pushService.sendToHolding(fastify, holdingId, {
    title: '🚨 Évènement de holding !',
    body: 'Un évènement vient d\'apparaître. Coopérez avant la fin du temps !',
    url: '/holding-event',
    tag: 'holding-event',
    data: { eventId },
  });
  await holdingEventRepository.setEventNotified(fastify, eventId);

  return holdingEventRepository.getEventById(fastify, eventId);
}

/**
 * Déclenche un événement de holding manuellement (sans vérifier la fenêtre horaire ni le hasard).
 * Utilisé pour tests ou déclenchement admin. Retourne l'événement créé ou null si un événement actif existe déjà.
 */
export async function spawnEventForHoldingManually(fastify, holdingId) {
  const existingEvent = await holdingEventRepository.getActiveEventForHolding(fastify, holdingId);
  if (existingEvent) return null;
  return createOneHoldingEvent(fastify, holdingId);
}

/**
 * Vérifie si l'objectif est atteint et si oui applique les récompenses + remboursement + bonus, puis clôture.
 * Sinon, si la date de fin est dépassée, rembourse les contributions et clôture en échec.
 * Les récompenses sont données dès que l'objectif est terminé (pas seulement à la fin du timer).
 */
export async function tickEventIfNeeded(fastify, event) {
  if (!event || event.completed) return event;

  const contributions = await holdingEventRepository.getEventContributions(fastify, event.id);
  const totalEuros = contributions.reduce((s, c) => s + (c.euros_cents ?? 0), 0);
  const totalSkill = contributions.reduce((s, c) => s + (c.skill ?? 0), 0);
  const totalRep = contributions.reduce((s, c) => s + (c.reputation ?? 0), 0);

  const targetEuros = Number(event.target_euros ?? 0);
  const targetSkill = Number(event.target_skill ?? 0);
  const targetRep = Number(event.target_reputation ?? 0);

  const objectiveMet = totalEuros >= targetEuros && totalSkill >= targetSkill && totalRep >= targetRep;
  const nowMs = Date.now();
  const isPastEnd = nowMs >= event.end_at_ms;

  // Récompenses dès que l'objectif est atteint (pas besoin d'attendre la fin)
  // On marque l'event complété en premier pour éviter qu'une autre requête applique les récompenses en parallèle
  if (objectiveMet) {
    const weCompleted = await holdingEventRepository.completeEventIfNotCompleted(fastify, event.id, true);
    if (!weCompleted) {
      return holdingEventRepository.getEventById(fastify, event.id);
    }
    const multiplier = getRewardMultiplier(event.difficulty);
    const members = await holdingRepository.getHoldingMembers(fastify, event.holding_id);
    for (const m of members) {
      const state = await getStateForUserId(fastify, m.user_id);
      const prod = state?.production ?? {};
      const eurosPerSec = prod.eurosPerSec ?? 0;
      const skillPerSec = prod.skillPerSec ?? 0;
      const repPerSec = prod.reputationPerSec ?? 0;

      const eurosHour = eurosPerSec * 3600 * 100;
      const skillHour = skillPerSec * 3600;
      const repHour = repPerSec * 3600;

      let eurosRewardCents = Math.floor(eurosHour * multiplier);
      let skillReward = skillHour * multiplier;
      let repReward = repHour * multiplier;

      const memberTalentKeys = await talentNodeRepository.getCompanyTalentNodeKeyNames(
        fastify,
        m.user_id
      );
      if (memberTalentKeys.includes('holding_evenementiel')) {
        eurosRewardCents = Math.floor(eurosRewardCents * 1.2);
        skillReward *= 1.2;
        repReward *= 1.2;
      }

      const company = await companyRepository.getCompanyByUserId(fastify, m.user_id);
      if (company) {
        const newEuros = (company.euros_cents ?? 0) + eurosRewardCents;
        const newSkill = (company.skill_points ?? 0) + skillReward;
        const newRep = (company.reputation_points ?? 0) + repReward;
        await companyRepository.updateCompanyAllResources(
          fastify,
          m.user_id,
          newEuros,
          newSkill,
          newRep,
          company.tickets ?? 0
        );
      }
      await holdingEventRepository.insertEventReward(
        fastify,
        event.id,
        m.user_id,
        eurosRewardCents,
        skillReward,
        repReward
      );
    }

    // Remboursement des contributions en cas de succès
    for (const c of contributions) {
      const company = await companyRepository.getCompanyByUserId(fastify, c.user_id);
      if (company) {
        const refundEuros = (company.euros_cents ?? 0) + (c.euros_cents ?? 0);
        const refundSkill = (company.skill_points ?? 0) + (c.skill ?? 0);
        const refundRep = (company.reputation_points ?? 0) + (c.reputation ?? 0);
        await companyRepository.updateCompanyAllResources(
          fastify,
          c.user_id,
          refundEuros,
          refundSkill,
          refundRep,
          company.tickets ?? 0
        );
      }
    }

    const bonuses = BONUS_POOL.filter((b) => b.key !== 'treasury_passive');
    const idx1 = Math.floor(Math.random() * bonuses.length);
    let bonus1 = bonuses[idx1];
    if (bonus1.key === 'prod_global') {
      await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'prod_global', bonus1.value);
    } else if (bonus1.key === 'project_cost') {
      await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'project_cost', bonus1.value);
    } else if (bonus1.key === 'employee_cap') {
      await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'employee_cap', bonus1.value);
    } else if (bonus1.key === 'reputation') {
      await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'reputation', bonus1.value);
    }

    if (event.difficulty >= 7) {
      const remaining = bonuses.filter((_, i) => i !== idx1);
      const idx2 = Math.floor(Math.random() * remaining.length);
      const bonus2 = remaining[idx2];
      if (bonus2.key === 'prod_global') {
        await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'prod_global', bonus2.value);
      } else if (bonus2.key === 'project_cost') {
        await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'project_cost', bonus2.value);
      } else if (bonus2.key === 'employee_cap') {
        await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'employee_cap', bonus2.value);
      } else if (bonus2.key === 'reputation') {
        await holdingEventRepository.addEventBonus(fastify, event.holding_id, 'reputation', bonus2.value);
      }
    }

    const range = TREASURY_PASSIVE_BY_DIFF.find((r) => event.difficulty >= r.min && event.difficulty <= r.max);
    if (range) {
      const centsPerHour =
        range.minCentsPerHour + Math.random() * (range.maxCentsPerHour - range.minCentsPerHour);
      const centsPerSec = centsPerHour / 3600;
      await holdingEventRepository.addEventBonus(
        fastify,
        event.holding_id,
        'treasury_passive',
        centsPerSec
      );
    }
    return holdingEventRepository.getEventById(fastify, event.id);
  }

  // Fin du temps dépassée sans objectif atteint : remboursement uniquement, pas de récompenses
  if (isPastEnd) {
    const weCompleted = await holdingEventRepository.completeEventIfNotCompleted(fastify, event.id, false);
    if (!weCompleted) {
      return holdingEventRepository.getEventById(fastify, event.id);
    }
    for (const c of contributions) {
      const company = await companyRepository.getCompanyByUserId(fastify, c.user_id);
      if (company) {
        const refundEuros = (company.euros_cents ?? 0) + (c.euros_cents ?? 0);
        const refundSkill = (company.skill_points ?? 0) + (c.skill ?? 0);
        const refundRep = (company.reputation_points ?? 0) + (c.reputation ?? 0);
        await companyRepository.updateCompanyAllResources(
          fastify,
          c.user_id,
          refundEuros,
          refundSkill,
          refundRep,
          company.tickets ?? 0
        );
      }
    }
    return holdingEventRepository.getEventById(fastify, event.id);
  }

  return event;
}
