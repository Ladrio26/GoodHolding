/**
 * Conquête Spatiale : fusées, astronautes, missions.
 */

import * as rocketRepository from '../repositories/rocket.repository.js';
import * as astronautRepository from '../repositories/astronaut.repository.js';
import * as missionRepository from '../repositories/mission.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import { getStateForUserId } from './game.controller.js';
import { getRocketCountForLevel, getMaxDurationHours } from '../services/spaceConquest.service.js';
import { getZonesForToday } from '../services/spaceZones.service.js';
import { getOrRefreshShop, getOfferCost, buyOffer } from '../services/spaceShop.service.js';
import { computeOutcomeProbasV2, computeLootV2, getDurationMultiplierFromTraits } from '../services/spaceMissionV2.service.js';
import { getPerkById, getFlawById, getPerkEffectText, getFlawEffectText } from '../config/spaceTraits.js';

/** Vérifie si la feature Conquête Spatiale est débloquée (talent + projet niveau >= 1). */
async function isSpaceConquestUnlocked(fastify, userId) {
  const talentKeyNames = await talentNodeRepository.getCompanyTalentNodeKeyNames(fastify, userId);
  if (!talentKeyNames.includes('conquete_spatiale')) return false;
  const level = await projectRepository.getConqueteSpatialeLevel(fastify, userId);
  return level >= 1;
}

/** Production totale (eurosPerSec, skillPerSec, reputationPerSec) après tous les bonus. */
async function getProductionForUser(fastify, userId) {
  const state = await getStateForUserId(fastify, userId);
  const prod = state?.production ?? {};
  return {
    eurosPerSec: prod.eurosPerSec ?? 0,
    skillPerSec: prod.skillPerSec ?? 0,
    reputationPerSec: prod.reputationPerSec ?? 0,
  };
}

export async function summary(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });

  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) {
    return reply.send({
      unlocked: false,
      level: 0,
      maxDurationHours: 0,
      rocketCount: 0,
      rocketCountMax: 0,
      rockets: [],
      astronautsAlive: 0,
      astronautsAvailable: 0,
      activeMissions: [],
    });
  }

  const level = await projectRepository.getConqueteSpatialeLevel(request, uid);
  const maxDurationHours = getMaxDurationHours(level);
  const rockets = await rocketRepository.getByOwnerId(request, uid);
  const rocketCountActive = await rocketRepository.getActiveCountByOwnerId(request, uid);
  const rocketCountMax = getRocketCountForLevel(level);
  const astronautsAlive = await astronautRepository.getCountByOwnerId(request, uid, 'alive');
  const assignedCount = await astronautRepository.getCountByOwnerId(request, uid, 'assigned');
  const astronautsList = await astronautRepository.getAliveByOwnerId(request, uid);
  const activeMissions = await missionRepository.getActiveByOwnerId(request, uid);
  const zones = await getZonesForToday(request);
  const shop = await getOrRefreshShop(request, uid);
  const aliveCount = astronautsAlive + assignedCount;
  const offerCost = getOfferCost(shop, aliveCount);

  return reply.send({
    unlocked: true,
    level,
    maxDurationHours,
    rocketCount: rocketCountActive,
    rocketCountMax,
    rockets: rockets.map((r) => ({
      id: r.id,
      name: r.name,
      upgradeLevel: r.upgrade_level,
      capacity: Math.min(r.upgrade_level ?? 1, 10),
      euroSpentTotal: Number(r.euro_spent_total ?? 0),
      rocketValueEur: Number(r.euro_spent_total ?? 0) / 100,
      status: r.status,
    })),
    astronautsAlive: astronautsAlive + assignedCount,
    astronautsAvailable: astronautsAlive,
    astronautsAssigned: assignedCount,
    astronauts: astronautsList.map((a) => {
      const perk = a.perk_id ? getPerkById(a.perk_id) : null;
      const flaw = a.flaw_id ? getFlawById(a.flaw_id) : null;
      return {
        id: a.id,
        name: a.name,
        status: a.status,
        rarity: a.rarity ?? 'common',
        perkId: a.perk_id,
        perkName: perk?.name ?? null,
        perkEffect: getPerkEffectText(perk),
        flawId: a.flaw_id,
        flawName: flaw?.name ?? null,
        flawEffect: getFlawEffectText(flaw),
      };
    }),
    activeMissions: activeMissions.map((m) => ({
      id: m.id,
      rocketId: m.rocket_id,
      zoneId: m.zone_id,
      durationHours: m.duration_hours,
      astronautsSent: m.astronauts_sent,
      startAt: m.start_at,
      endAt: m.end_at,
    })),
    zones,
    shop: {
      refreshAt: shop.refreshAt,
      costMultiplier: shop.costMultiplier,
      offerCostPerSlot: offerCost,
      offers: (shop.offers ?? []).map((o) => {
        const perk = o.perkId != null ? getPerkById(o.perkId) : null;
        const flaw = o.flawId != null ? getFlawById(o.flawId) : null;
        return {
          ...o,
          perkName: o.perkName ?? perk?.name ?? null,
          perkEffect: o.perkEffect != null && o.perkEffect !== '' ? o.perkEffect : getPerkEffectText(perk) ?? '',
          flawName: o.flawName ?? flaw?.name ?? null,
          flawEffect: o.flawEffect != null && o.flawEffect !== '' ? o.flawEffect : getFlawEffectText(flaw) ?? '',
        };
      }),
    },
  });
}

export async function buildRocket(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const level = await projectRepository.getConqueteSpatialeLevel(request, uid);
  const rocketCountMax = getRocketCountForLevel(level);
  const activeCount = await rocketRepository.getActiveCountByOwnerId(request, uid);
  if (activeCount >= rocketCountMax) {
    return reply.status(400).send({ error: 'rocket_cap_reached', rocketCountMax });
  }

  const defaultName = activeCount === 0 ? 'Fusée #1' : `Fusée #${activeCount + 1}`;
  const rocketId = await rocketRepository.create(request, uid, defaultName);
  const rocket = await rocketRepository.getByIdAndOwner(request, rocketId, uid);
  return reply.send({
    ok: true,
    rocket: rocket
      ? {
          id: rocket.id,
          name: rocket.name,
          upgradeLevel: rocket.upgrade_level,
          euroSpentTotal: Number(rocket.euro_spent_total ?? 0),
          status: rocket.status,
        }
      : null,
  });
}

export async function listRockets(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const rockets = await rocketRepository.getByOwnerId(request, uid);
  return reply.send(
    rockets.map((r) => ({
      id: r.id,
      name: r.name,
      upgradeLevel: r.upgrade_level,
      euroSpentTotal: Number(r.euro_spent_total ?? 0),
      status: r.status,
    }))
  );
}

export async function renameRocket(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const { rocketId, name } = request.body ?? {};
  if (!rocketId || name == null) {
    return reply.status(400).send({ error: 'rocketId and name required' });
  }

  const rocket = await rocketRepository.getByIdAndOwner(request, rocketId, uid);
  if (!rocket) return reply.status(404).send({ error: 'rocket_not_found' });
  if (rocket.status === 'destroyed') return reply.status(400).send({ error: 'rocket_destroyed' });

  const trimmed = String(name).trim().slice(0, 100) || 'Fusée';
  await rocketRepository.updateName(request, rocketId, uid, trimmed);
  return reply.send({ ok: true, name: trimmed });
}

export async function deleteRocket(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const { rocketId } = request.body ?? {};
  if (!rocketId) return reply.status(400).send({ error: 'rocketId required' });

  const rocket = await rocketRepository.getByIdAndOwner(request, rocketId, uid);
  if (!rocket) return reply.status(404).send({ error: 'rocket_not_found' });
  if (rocket.status !== 'available') {
    return reply.status(400).send({ error: 'rocket_not_available', message: 'Seule une fusée disponible peut être supprimée.' });
  }

  await rocketRepository.setDestroyed(request, rocketId);
  return reply.send({ ok: true });
}

export async function upgradeRocket(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const { rocketId } = request.body ?? {};
  if (!rocketId) return reply.status(400).send({ error: 'rocketId required' });

  const rocket = await rocketRepository.getByIdAndOwner(request, rocketId, uid);
  if (!rocket) return reply.status(404).send({ error: 'rocket_not_found' });
  if (rocket.status !== 'available') return reply.status(400).send({ error: 'rocket_not_available' });
  const currentLevel = rocket.upgrade_level ?? 0;
  if (currentLevel >= 10) {
    return reply.status(400).send({ error: 'rocket_max_level_reached', maxLevel: 10 });
  }

  const prod = await getProductionForUser(request, uid);
  const prodEurPerHour = (prod.eurosPerSec ?? 0) * 3600;
  const costEuros = Math.ceil(0.10 * prodEurPerHour);
  const costCents = costEuros * 100;

  const company = await companyRepository.getCompanyByUserId(request, uid);
  if ((company?.euros_cents ?? 0) < costCents) {
    return reply.status(402).send({ error: 'insufficient_euros', costCents });
  }

  await companyRepository.updateCompanyEurosAndSkill(
    request,
    uid,
    (company.euros_cents ?? 0) - costCents,
    company.skill_points ?? 0
  );
  await companyRepository.addSpent(request, uid, costCents, 0);
  await rocketRepository.upgrade(request, rocketId, uid, costCents);

  const updated = await rocketRepository.getByIdAndOwner(request, rocketId, uid);
  return reply.send({
    ok: true,
    upgradeLevel: updated?.upgrade_level ?? rocket.upgrade_level + 1,
    euroSpentTotal: Number(updated?.euro_spent_total ?? rocket.euro_spent_total) + costCents,
  });
}

export async function upgradeRocketPreview(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const prod = await getProductionForUser(request, uid);
  const prodEurPerHour = (prod.eurosPerSec ?? 0) * 3600;
  const costEuros = Math.ceil(0.10 * prodEurPerHour);
  const costCents = costEuros * 100;

  return reply.send({ costCents, costEuros });
}

export async function listAstronauts(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const alive = await astronautRepository.getAliveByOwnerId(request, uid);
  const assignedCount = await astronautRepository.getCountByOwnerId(request, uid, 'assigned');

  return reply.send({
    astronauts: alive.map((a) => ({ id: a.id, name: a.name, status: a.status })),
    totalAlive: alive.length,
    available: alive.length - assignedCount,
  });
}

export async function hireAstronaut(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const aliveCount = await astronautRepository.getCountByOwnerId(request, uid, 'alive')
    + await astronautRepository.getCountByOwnerId(request, uid, 'assigned');
  const cost = 10000 * Math.pow(2, aliveCount);

  const company = await companyRepository.getCompanyByUserId(request, uid);
  if ((company?.skill_points ?? 0) < cost) {
    return reply.status(402).send({ error: 'insufficient_skill', cost });
  }

  await companyRepository.updateCompanyEurosAndSkill(
    request,
    uid,
    company.euros_cents ?? 0,
    (company.skill_points ?? 0) - cost
  );
  await companyRepository.addSpent(request, uid, 0, cost);
  const newId = await astronautRepository.hire(request, uid);

  return reply.code(201).send({ ok: true, astronautId: newId, cost });
}

export async function hireAstronautPreview(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const aliveCount = await astronautRepository.getCountByOwnerId(request, uid, 'alive')
    + await astronautRepository.getCountByOwnerId(request, uid, 'assigned');
  const cost = 10000 * Math.pow(2, aliveCount);

  return reply.send({ cost });
}

export async function launchMission(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const { rocketId, durationHours, astronautIds, zoneId } = request.body ?? {};
  if (!rocketId || !durationHours || !Array.isArray(astronautIds)) {
    return reply.status(400).send({ error: 'rocketId, durationHours and astronautIds required' });
  }
  if (!zoneId) {
    return reply.status(400).send({ error: 'zoneId_required', message: 'Une zone doit être sélectionnée (Conquête Spatiale V2).' });
  }

  const level = await projectRepository.getConqueteSpatialeLevel(request, uid);
  const maxDuration = getMaxDurationHours(level);
  const dur = Math.max(1, Math.min(maxDuration, Math.floor(Number(durationHours))));

  const rocket = await rocketRepository.getByIdAndOwner(request, rocketId, uid);
  if (!rocket) return reply.status(404).send({ error: 'rocket_not_found' });
  if (rocket.status !== 'available') return reply.status(400).send({ error: 'rocket_not_available' });

  const rocketLevel = rocket.upgrade_level ?? 0;
  if (rocketLevel < 1 || rocketLevel > 10) {
    return reply.status(400).send({ error: 'rocket_level_out_of_range', message: 'La fusée doit être entre niveau 1 et 10 pour lancer une mission.' });
  }
  const capacity = rocketLevel;
  const ids = astronautIds.filter((id) => id != null).map(Number).slice(0, capacity);
  if (ids.length === 0) return reply.status(400).send({ error: 'at_least_one_astronaut_required' });

  const alive = await astronautRepository.getAliveByOwnerId(request, uid);
  const availableIds = new Set(alive.map((a) => a.id));
  const validIds = ids.filter((id) => availableIds.has(id));
  if (validIds.length !== ids.length) {
    return reply.status(400).send({ error: 'some_astronauts_not_available' });
  }

  const zones = await getZonesForToday(request);
  const zone = zones.find((z) => z.id === zoneId) ?? null;
  if (!zone) return reply.status(400).send({ error: 'zone_not_found', zoneId });

  const selectedAstronauts = alive.filter((a) => validIds.includes(a.id));
  const durationMult = getDurationMultiplierFromTraits(zone, selectedAstronauts);
  const effectiveDur = Math.max(1, Math.min(maxDuration, Math.floor(dur * durationMult)));

  const conn = await request.db.getConnection();
  let missionId;
  try {
    await conn.beginTransaction();
    const nowMs = Date.now();
    const endAt = nowMs + effectiveDur * 3600 * 1000;
    const rocketValueDepart = Number(rocket.euro_spent_total ?? 0);
    const rocketLevelDepart = rocketLevel;
    const detailsJson = JSON.stringify({ zone });

    missionId = await missionRepository.create(
      request,
      uid,
      rocketId,
      effectiveDur,
      validIds.length,
      nowMs,
      endAt,
      rocketLevelDepart,
      rocketValueDepart,
      conn,
      zoneId
    );
    await conn.query('UPDATE missions SET details_json = ? WHERE id = ?', [detailsJson, missionId]);
    for (const aid of validIds) {
      await missionRepository.addAstronaut(request, missionId, aid, conn);
    }
    await rocketRepository.setInMission(request, rocketId, conn);
    await astronautRepository.setAssigned(request, validIds, conn);

    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  const mission = await missionRepository.getById(request, missionId);
  return reply.code(201).send({
    ok: true,
    mission: {
      id: mission.id,
      rocketId: mission.rocket_id,
      zoneId: mission.zone_id ?? null,
      durationHours: mission.duration_hours ?? effectiveDur,
      astronautsSent: validIds.length,
      startAt: mission.start_at,
      endAt: mission.end_at,
      status: 'active',
    },
  });
}

export async function launchMissionPreview(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const { durationHours, rocketId, zoneId, astronautIds } = request.query ?? {};
  const rid = rocketId ? parseInt(rocketId, 10) : null;
  const zoneIdStr = typeof zoneId === 'string' ? zoneId : null;
  const astroIds = astronautIds ? (typeof astronautIds === 'string' ? astronautIds.split(',').map((x) => parseInt(x, 10)).filter((x) => !Number.isNaN(x)) : []) : [];

  if (!zoneIdStr || !rid) {
    const level = await projectRepository.getConqueteSpatialeLevel(request, uid);
    const maxDuration = getMaxDurationHours(level);
    const h = Math.max(1, Math.min(maxDuration, Math.floor(Number(durationHours) || 1)));
    return reply.send({
      requireZone: true,
      probabilities: { intact: 0, damaged: 0, lost: 0 },
      durationHours: h,
      zoneId: null,
      zoneName: null,
      difficulty: null,
      wheelTickets: 0,
      estimatedReward: null,
    });
  }

  const zones = await getZonesForToday(request);
  const zone = zones.find((z) => z.id === zoneIdStr) ?? null;
  if (!zone) {
    const level = await projectRepository.getConqueteSpatialeLevel(request, uid);
    const maxDuration = getMaxDurationHours(level);
    const h = Math.max(1, Math.min(maxDuration, Math.floor(Number(durationHours) || 1)));
    return reply.send({
      requireZone: true,
      probabilities: { intact: 0, damaged: 0, lost: 0 },
      durationHours: h,
      zoneId: null,
      zoneName: null,
      difficulty: null,
      wheelTickets: 0,
      estimatedReward: null,
    });
  }

  const level = await projectRepository.getConqueteSpatialeLevel(request, uid);
  const maxDuration = getMaxDurationHours(level);
  const hBase = Math.max(1, Math.min(maxDuration, Math.floor(Number(durationHours) || 1)));
  const astronauts = astroIds.length > 0
    ? (await Promise.all(astroIds.map((id) => astronautRepository.getByIdAndOwner(request, id, uid)))).filter(Boolean)
    : [];
  const durationMult = getDurationMultiplierFromTraits(zone, astronauts);
  const h = Math.max(1, Math.min(maxDuration, Math.floor(hBase * durationMult)));
  const probs = computeOutcomeProbasV2(zone, h, astronauts);
  const rocket = await rocketRepository.getByIdAndOwner(request, rid, uid);
  const prod = await getProductionForUser(request, uid);
  const loot = computeLootV2(
    zone,
    h,
    astronauts,
    rocket ? Number(rocket.euro_spent_total ?? 0) : 0,
    prod.eurosPerSec ?? 0,
    prod.skillPerSec ?? 0,
    prod.reputationPerSec ?? 0
  );
  return reply.send({
    probabilities: probs,
    durationHours: h,
    zoneId: zoneIdStr,
    zoneName: zone.name,
    difficulty: zone.difficulty,
    wheelTickets: loot.wheelTickets ?? 0,
    estimatedReward: { rewardEur: loot.rewardEur, rewardComp: loot.rewardComp, rewardRep: loot.rewardRep },
    rocketValueEur: rocket ? Number(rocket.euro_spent_total ?? 0) / 100 : 0,
  });
}

export async function getZones(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });
  const zones = await getZonesForToday(request);
  return reply.send({ zones });
}

export async function getShop(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });
  const shop = await getOrRefreshShop(request, uid);
  const aliveCount = await astronautRepository.getCountByOwnerId(request, uid, 'alive')
    + await astronautRepository.getCountByOwnerId(request, uid, 'assigned');
  const offerCost = getOfferCost(shop, aliveCount);
  const offers = (shop.offers ?? []).map((o) => {
    const perk = o.perkId != null ? getPerkById(o.perkId) : null;
    const flaw = o.flawId != null ? getFlawById(o.flawId) : null;
    return {
      ...o,
      perkName: o.perkName ?? perk?.name ?? null,
      perkEffect: o.perkEffect != null && o.perkEffect !== '' ? o.perkEffect : getPerkEffectText(perk) ?? '',
      flawName: o.flawName ?? flaw?.name ?? null,
      flawEffect: o.flawEffect != null && o.flawEffect !== '' ? o.flawEffect : getFlawEffectText(flaw) ?? '',
    };
  });
  return reply.send({
    refreshAt: shop.refreshAt,
    costMultiplier: shop.costMultiplier,
    offerCostPerSlot: offerCost,
    offers,
  });
}

export async function buyShopOffer(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const { offerIndex } = request.body ?? {};
  const index = typeof offerIndex === 'number' ? offerIndex : parseInt(offerIndex, 10);
  if (Number.isNaN(index) || index < 0 || index > 4) {
    return reply.status(400).send({ error: 'offerIndex required (0-4)' });
  }

  // Appliquer le tick passif pour que skill_points en base soit à jour (comme l’affichage front)
  await getStateForUserId(request, uid);
  const company = await companyRepository.getCompanyByUserId(request, uid);
  const result = await buyOffer(request, uid, index, company);
  if (result.error) {
    if (result.error === 'insufficient_skill') return reply.status(402).send({ error: result.error, cost: result.cost });
    return reply.status(400).send({ error: result.error });
  }
  return reply.send({
    ok: true,
    astronautId: result.astronautId,
    cost: result.cost,
    offer: result.offer,
    newOffers: result.newOffers,
    newCostMultiplier: result.newCostMultiplier,
  });
}

export async function cancelMission(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const { missionId } = request.body ?? {};
  const id = Number(missionId);
  if (!id || Number.isNaN(id)) {
    return reply.status(400).send({ error: 'missionId required' });
  }

  const mission = await missionRepository.getById(request, id);
  if (!mission || mission.owner_id !== uid) {
    return reply.status(404).send({ error: 'mission_not_found' });
  }
  if (mission.status !== 'active') {
    return reply.status(400).send({ error: 'mission_not_active' });
  }

  const rocketId = mission.rocket_id;
  const levelDepart = mission.rocket_level_depart ?? null;
  const valueDepartCents = Number(mission.rocket_value_depart ?? 0);
  const astronautIds = await missionRepository.getAstronautIdsByMissionId(request, id);

  const conn = await request.db.getConnection();
  try {
    await conn.beginTransaction();

    await missionRepository.resolve(request, id, {
      // On enregistre 'intact' (valeur autorisée dans l'ENUM) mais avec un titre/description explicites "Mission annulée"
      outcome: 'intact',
      eventId: null,
      eventTitle: 'Mission annulée',
      eventDescription: 'La mission a été annulée avant son terme. Aucun gain ni perte.',
      rocketLevelReturn: levelDepart,
      rocketValueReturn: levelDepart != null ? valueDepartCents : null,
      astronautsLost: 0,
      astronautsReturned: astronautIds.length,
      rewardEur: 0,
      rewardComp: 0,
      rewardRep: 0,
      wheelTicketsRewarded: 0,
      detailsJson: mission.details_json,
      popupId: null,
      popupText: null,
    }, conn);

    if (rocketId != null && levelDepart != null) {
      await rocketRepository.setAvailableWithLevelAndValue(request, rocketId, levelDepart, valueDepartCents, conn);
    } else if (rocketId != null) {
      // Fallback : simplement marquer la fusée disponible
      await rocketRepository.setAvailable(request, rocketId, conn);
    }

    if (astronautIds.length > 0) {
      await astronautRepository.setAlive(request, astronautIds, conn);
    }

    await conn.commit();
  } catch (e) {
    await conn.rollback();
    conn.release();
    throw e;
  }
  conn.release();

  return reply.send({ ok: true });
}

export async function missionHistory(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });
  const unlocked = await isSpaceConquestUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const limit = Math.min(50, Math.max(1, parseInt(request.query?.limit, 10) || 20));
  const missions = await missionRepository.getResolvedByOwnerId(request, uid, limit);

  return reply.send(
    missions.map((m) => ({
      id: m.id,
      rocketId: m.rocket_id,
      rocketName: m.rocket_name,
      zoneId: m.zone_id ?? null,
      durationHours: m.duration_hours,
      astronautsSent: m.astronauts_sent,
      startAt: m.start_at,
      endAt: m.end_at,
      outcome: m.outcome === 'catastrophe' ? 'lost' : m.outcome,
      eventTitle: m.event_title,
      eventDescription: m.event_description,
      astronautsLost: m.astronauts_lost ?? 0,
      astronautsReturned: m.astronauts_returned ?? 0,
      rewardEur: m.reward_eur ?? 0,
      rewardComp: m.reward_comp ?? 0,
      rewardRep: m.reward_rep ?? 0,
      wheelTicketsRewarded: m.wheel_tickets_rewarded ?? 0,
      rocketLevelDepart: m.rocket_level_depart,
      rocketLevelReturn: m.rocket_level_return,
      popupId: m.popup_id ?? null,
      popupText: m.popup_text ?? null,
    }))
  );
}
