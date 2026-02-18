/**
 * Résolution asynchrone des missions Conquête Spatiale (V2 uniquement).
 * Idempotent : vérifie status='active' avant de résoudre.
 */

import * as missionRepository from '../repositories/mission.repository.js';
import * as rocketRepository from '../repositories/rocket.repository.js';
import * as astronautRepository from '../repositories/astronaut.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as pushRepository from '../repositories/push.repository.js';
import * as pushService from '../services/push.service.js';
import { getStateForUserId } from '../controllers/game.controller.js';
import { pickPopupForMission } from '../config/spacePopups.js';
import { getFloat } from '../lib/ServerSettings.js';
import {
  computeOutcomeProbasV2,
  rollOutcomeV2,
  computeLootV2,
  rollRocketLevelLossV2,
  rollAstronautDeathsV2,
} from './spaceMissionV2.service.js';

/** Résout une mission V2 (zone + traits). Zone lue depuis details_json. */
async function resolveOneMissionV2(fastify, mission, astronautList) {
  const missionId = mission.id;
  const userId = mission.owner_id;
  const rocketId = mission.rocket_id;
  const startAt = Number(mission.start_at ?? 0);
  const hours = mission.duration_hours ?? 1;
  const levelDepart = mission.rocket_level_depart ?? 1;
  const valueDepartCents = Number(mission.rocket_value_depart ?? 0);
  let zone = null;
  try {
    const details = mission.details_json && (typeof mission.details_json === 'string' ? JSON.parse(mission.details_json) : mission.details_json);
    zone = details?.zone ?? null;
  } catch {
    zone = null;
  }
  if (!zone?.difficulty) return null;

  const probs = computeOutcomeProbasV2(zone, hours, astronautList);
  const outcome = rollOutcomeV2(missionId, mission.zone_id, startAt, probs);
  const outcomeDb = outcome === 'lost' ? 'lost' : outcome;

  let rocketLevelReturn = levelDepart;
  let rocketValueReturnCents = valueDepartCents;

  if (outcome === 'lost') {
    rocketLevelReturn = 0;
    rocketValueReturnCents = 0;
  } else if (outcome === 'damaged') {
    const levelLoss = rollRocketLevelLossV2(zone, astronautList, missionId, startAt);
    rocketLevelReturn = Math.max(1, levelDepart - levelLoss);
    if (levelDepart > 0) {
      rocketValueReturnCents = Math.floor(valueDepartCents * (rocketLevelReturn / levelDepart));
    }
  }

  const state = await getStateForUserId(fastify, userId);
  const prod = state?.production ?? {};
  const gainsMult = await getFloat(fastify.mysql, 'space_conquest_gains_multiplier', 0.5);
  const loot = computeLootV2(
    zone,
    hours,
    astronautList,
    outcome === 'lost' ? 0 : rocketValueReturnCents,
    prod.eurosPerSec ?? 0,
    prod.skillPerSec ?? 0,
    prod.reputationPerSec ?? 0,
    gainsMult
  );
  const rewardEurCents = outcome === 'lost' ? 0 : Math.floor((loot.rewardEur ?? 0) * 100);
  const rewardComp = outcome === 'lost' ? 0 : Math.floor(loot.rewardComp ?? 0);
  const rewardRep = outcome === 'lost' ? 0 : Math.floor(loot.rewardRep ?? 0);
  const wheelTickets = outcome === 'lost' ? 0 : (loot.wheelTickets ?? 0);

  const { lostIds, survivorIds } = rollAstronautDeathsV2(astronautList, outcome, missionId, startAt);
  const astronautsLost = lostIds.length;
  const astronautsReturned = survivorIds.length;

  const conn = await fastify.mysql.getConnection();
  try {
    await conn.beginTransaction();
    const [checkRows] = await conn.query(
      'SELECT id, status FROM missions WHERE id = ? FOR UPDATE',
      [missionId]
    );
    const current = checkRows?.[0];
    if (!current || current.status !== 'active') {
      await conn.rollback();
      conn.release();
      return null;
    }

    const popup = pickPopupForMission(missionId, userId);
    await missionRepository.resolve(fastify, missionId, {
      outcome: outcomeDb,
      eventId: null,
      eventTitle: outcome === 'intact' ? 'Mission intacte' : outcome === 'damaged' ? 'Mission endommagée' : 'Mission perdue',
      eventDescription: null,
      rocketLevelReturn: outcome === 'lost' ? null : rocketLevelReturn,
      rocketValueReturn: outcome === 'lost' ? null : rocketValueReturnCents,
      astronautsLost,
      astronautsReturned,
      rewardEur: rewardEurCents,
      rewardComp,
      rewardRep,
      wheelTicketsRewarded: wheelTickets,
      detailsJson: mission.details_json,
      popupId: popup?.id ?? null,
      popupText: popup?.text ?? null,
    }, conn);

    if (outcome === 'lost') {
      await rocketRepository.setDestroyed(fastify, rocketId, conn);
      for (const aid of lostIds) {
        await astronautRepository.setDead(fastify, aid, conn);
      }
    } else {
      await rocketRepository.setAvailableWithLevelAndValue(fastify, rocketId, rocketLevelReturn, rocketValueReturnCents, conn);
      for (const aid of lostIds) await astronautRepository.setDead(fastify, aid, conn);
      if (survivorIds.length > 0) await astronautRepository.setAlive(fastify, survivorIds, conn);
    }

    const company = await companyRepository.getCompanyByUserId(fastify, userId, conn);
    const newEuros = (company?.euros_cents ?? 0) + rewardEurCents;
    const newSkill = (company?.skill_points ?? 0) + rewardComp;
    const newRep = (company?.reputation_points ?? 0) + rewardRep;
    const repAccum = Number(company?.reputation_accumulator ?? 0) || 0;
    const nowMs = Date.now();
    await companyRepository.updateCompanyResources(fastify, userId, newEuros, newSkill, newRep, repAccum, nowMs, conn);
    if (wheelTickets > 0) {
      const currentTickets = Number(company?.tickets ?? 0);
      await conn.query('UPDATE companies SET tickets = ? WHERE user_id = ?', [currentTickets + wheelTickets, userId]);
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    conn.release();
    throw e;
  }
  conn.release();

  const rocket = await rocketRepository.getByIdAndOwner(fastify, rocketId, userId);
  const subs = await pushRepository.getUserSubscriptions(fastify, userId);
  if (subs.length > 0 && rocket) {
    const outcomeLabel = outcome === 'intact' ? ' intacte' : outcome === 'damaged' ? ' endommagée' : ' perdue';
    await pushService.sendToUser(fastify, userId, {
      title: 'Mission terminée — ' + (rocket.name ?? 'Fusée'),
      body: `Résultat : ${outcome}${outcomeLabel}. Gains : ${rewardEurCents / 100} €, ${rewardComp} comp, ${rewardRep} rép.${wheelTickets ? ' +' + wheelTickets + ' ticket(s)' : ''}`,
      url: '/space-conquest',
      tag: 'space-mission-' + missionId,
      data: { missionId, outcome: outcomeDb, rewardEurCents, rewardComp, rewardRep, wheelTickets },
    });
  }
  return { missionId, outcome: outcomeDb };
}

/** Résout une mission (V2 uniquement : zone_id requis). */
export async function resolveOneMission(fastify, mission) {
  if (mission.status !== 'active') return null;
  if (!mission.zone_id) return null;

  const missionId = mission.id;
  const userId = mission.owner_id;
  const astronautIds = await missionRepository.getAstronautIdsByMissionId(fastify, missionId);
  const astronauts = [];
  for (const aid of astronautIds) {
    const a = await astronautRepository.getByIdAndOwner(fastify, aid, userId);
    if (a) astronauts.push({ id: a.id, perk_id: a.perk_id, flaw_id: a.flaw_id });
  }
  return resolveOneMissionV2(fastify, mission, astronauts);
}

/** Liste tous les serveurs (config + platform_servers). */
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

/** Résout toutes les missions échues pour tous les serveurs (V2 uniquement). */
export async function resolveDueMissions(fastify) {
  const { getPoolForServer } = await import('../lib/DbFactory.js');
  const serverIds = await getAllServerIds(fastify);
  const allResults = [];
  for (const serverId of serverIds) {
    try {
      const pool = await getPoolForServer(serverId);
      const ctx = { mysql: pool, log: fastify.log };
      const missions = await missionRepository.getActiveToResolve(ctx);
      for (const m of missions) {
        try {
          const r = await resolveOneMission(ctx, m);
          if (r) allResults.push({ ...r, serverId });
        } catch (e) {
          fastify.log.error(e, { serverId, missionId: m.id, msg: 'mission resolution failed' });
        }
      }
    } catch (e) {
      fastify.log.warn(e, { serverId, msg: 'skip server for mission resolution' });
    }
  }
  return allResults;
}
