/**
 * Production de l'entreprise de holding.
 * 1. Production brute (employés + bonus bureaux + bonus projets)
 * 2. Appliquer rentabilité holding : min(1.2, 0.4 + 0.2 × nbMembres)
 * 3. Redistribuer aux membres selon leurs parts
 */

import { computeTotalProduction } from '../config/employees.js';
import { getEmployeeCap } from '../config/offices.js';
import { computeGlobalBonuses } from './bonus.service.js';
import * as employeeRepository from '../repositories/employee.repository.js';
import * as holdingEmployeesRepository from '../repositories/holdingEmployees.repository.js';
import * as holdingRepository from '../repositories/holding.repository.js';
import * as holdingInvestmentRepository from '../repositories/holdingInvestment.repository.js';
import * as holdingOfficeRepository from '../repositories/holdingOffice.repository.js';
import * as holdingProjectRepository from '../repositories/holdingProject.repository.js';
import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';

function buildQtyByKey(rows) {
  const qtyByKey = {};
  for (const r of rows ?? []) {
    const k = r.key_name ?? '';
    if (k) qtyByKey[k] = (qtyByKey[k] ?? 0) + (r.qty ?? 0);
  }
  return qtyByKey;
}

/**
 * rentabilityMultiplier = min(1.2, 0.4 + 0.2 × nbMembres)
 * 1 membre → 60%, 2 → 80%, 3 → 100%, 4+ → 120%
 */
function getRentabilityMultiplier(memberCount) {
  return Math.min(1.2, 0.4 + 0.2 * Math.max(1, memberCount));
}

/**
 * Pourcentage effectif de la production totale que le détenteur de parts reçoit, selon son % de parts.
 * S'applique aux membres actuels ET aux ex-membres qui ont encore des parts (même tranches).
 * - < 1% parts : 10% de la prod totale + ses parts → entre 10 et 11%
 * - 1% à < 5% : 50% de la prod totale + ses parts → entre 50 et 55%
 * - 5% à < 10% : 80% de la prod totale + ses parts → entre 80 et 90%
 * - 10% à 20% : 90% de la prod totale + ses parts → entre 100 et 110%
 * - ≥ 20% : 100% de la prod totale + ses parts, capé à 130%
 */
function getMemberEffectivePercent(sharePercent) {
  const p = Number(sharePercent) || 0;
  if (p < 1) return Math.min(11, 10 + p);
  if (p < 5) return Math.min(55, 50 + p);
  if (p < 10) return Math.min(90, 80 + p);
  if (p < 20) return Math.min(110, 90 + p);
  return Math.min(130, 100 + p);
}

/**
 * Calcule la production de la holding et la part par utilisateur.
 * Retourne { totalEurosPerSec, totalSkillPerSec, totalReputationPerSec, shares: { [userId]: { eurosPerSec, skillPerSec, reputationPerSec, sharePercent } } }
 */
export async function computeHoldingProduction(fastify, holdingId) {
  const employees = await employeeRepository.getHoldingEmployeesWithTypes(fastify, holdingId);
  const qtyByKey = buildQtyByKey(employees);
  const offices = await holdingOfficeRepository.getHoldingOfficesForCap(fastify, holdingId);
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    fastify,
    holdingId
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);

  const rawProd = computeTotalProduction(qtyByKey, offices);

  const prodEurosMult = globalBonuses.prodEurosMultiplier ?? 1;
  const prodSkillMult = globalBonuses.prodSkillMultiplier ?? 1;
  const prodRepMult = globalBonuses.prodRepMultiplier ?? 1;
  const globalMult = globalBonuses.productionGlobalMultiplier ?? 1;
  const repMult = globalBonuses.reputationMultiplier ?? 1;

  let eurosPerSec = (rawProd.eurosPerSec ?? 0) * prodEurosMult * globalMult;
  let skillPerSec = (rawProd.skillPerSec ?? 0) * prodSkillMult * globalMult;
  let reputationPerSec = (rawProd.reputationPerSec ?? 0) * prodRepMult * globalMult * repMult;

  const holdingTalentsRows = await talentNodeRepository.getHoldingMembersHoldingTalentKeys(
    fastify,
    holdingId
  );
  const leaderCount = new Set(
    holdingTalentsRows.filter((r) => r.key_name === 'holding_leader').map((r) => r.user_id)
  ).size;
  const capitalisteCount = new Set(
    holdingTalentsRows.filter((r) => r.key_name === 'holding_capitaliste').map((r) => r.user_id)
  ).size;
  const communisteCount = new Set(
    holdingTalentsRows.filter((r) => r.key_name === 'holding_communiste').map((r) => r.user_id)
  ).size;
  const marketingCount = new Set(
    holdingTalentsRows.filter((r) => r.key_name === 'holding_marketing').map((r) => r.user_id)
  ).size;
  const totalHoldingTalentPoints = holdingTalentsRows.length;

  const holding = await holdingRepository.getHoldingById(fastify, holdingId);
  const created_at = holding?.created_at ? new Date(holding.created_at) : null;
  const daysSinceCreation = created_at
    ? Math.max(0, Math.floor((Date.now() - created_at.getTime()) / (24 * 3600 * 1000)))
    : 0;
  const visionLongTermeBonus = 0.01 * Math.floor(daysSinceCreation / 7);

  const holdingGlobalMult =
    (1 + 0.05 * leaderCount) *
    (1 + visionLongTermeBonus) *
    (1 + 0.02 * totalHoldingTalentPoints);
  eurosPerSec *= holdingGlobalMult * (1 + 0.1 * capitalisteCount);
  skillPerSec *= holdingGlobalMult * (1 + 0.1 * communisteCount);
  reputationPerSec *= holdingGlobalMult * (1 + 0.1 * marketingCount);

  const memberCount = await holdingRepository.getHoldingMemberCount(fastify, holdingId);
  const rentMult = getRentabilityMultiplier(memberCount);

  let totalEurosPerSec = eurosPerSec * rentMult;
  let totalSkillPerSec = skillPerSec * rentMult;
  let totalReputationPerSec = reputationPerSec * rentMult;

  const { getDb } = await import('../lib/getDb.js');
  const { getFloat } = await import('../lib/ServerSettings.js');
  const prodMult = await getFloat(getDb(fastify), 'production_multiplier', 1);
  totalEurosPerSec *= prodMult;
  totalSkillPerSec *= prodMult;
  totalReputationPerSec *= prodMult;

  const totalValue = await holdingInvestmentRepository.getTotalHoldingInvestmentValue(
    fastify,
    holdingId
  );
  const investments = await holdingInvestmentRepository.getHoldingInvestments(
    fastify,
    holdingId
  );

  const shares = {};
  if (totalValue > 0) {
    for (const inv of investments) {
      const euros = Number(inv.invested_euros_cents ?? 0) / 100;
      const skill = Number(inv.invested_skill ?? 0);
      const rep = Number(inv.invested_reputation ?? 0);
      const userValue = euros + skill + rep;
      const share = userValue / totalValue;
      const sharePercent = share * 100;
      const effectivePercent = getMemberEffectivePercent(sharePercent);
      shares[inv.user_id] = {
        eurosPerSec: totalEurosPerSec * (effectivePercent / 100),
        skillPerSec: totalSkillPerSec * (effectivePercent / 100),
        reputationPerSec: totalReputationPerSec * (effectivePercent / 100),
        sharePercent,
        effectivePercent,
      };
    }
  }

  return {
    totalEurosPerSec,
    totalSkillPerSec,
    totalReputationPerSec,
    totalInvestmentValue: totalValue,
    shares,
  };
}

function getEffectiveDurationSec(
  baseDurationSec,
  researcherQty,
  projectDurationReduction = 0,
  projectDurationHalveLevel = 0,
  projectSpeedMultiplier = 1
) {
  const base = baseDurationSec / (1 + (researcherQty ?? 0));
  const halveMult = projectDurationHalveLevel > 0 ? 0.5 ** projectDurationHalveLevel : 1;
  return (base * Math.max(0, 1 - projectDurationReduction) * halveMult) / Math.max(0.01, projectSpeedMultiplier);
}

/** Complète les projets holding dont le temps est écoulé (tick). */
export async function tickHoldingProjects(fastify, holdingId) {
  const hpRows = await holdingProjectRepository.getHoldingProjects(
    fastify,
    holdingId
  );
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    fastify,
    holdingId
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const holdingEmployees = await employeeRepository.getHoldingEmployeesWithTypes(
    fastify,
    holdingId
  );
  const researcherQty = (holdingEmployees ?? [])
    .filter((e) => (e.key_name ?? '') === 'researcher')
    .reduce((s, e) => s + (e.qty ?? 0), 0);
  const { getDb } = await import('../lib/getDb.js');
  const { getFloat } = await import('../lib/ServerSettings.js');
  const db = getDb(fastify);
  const projectSpeedMult = await getFloat(db, 'project_speed_multiplier', 1);
  const [projectsRows] = await db.query(
    'SELECT id, key_name, duration_sec FROM projects'
  );
  const projects = projectsRows ?? [];

  const nowMs = Date.now();
  for (const hp of hpRows) {
    if (hp.completed) continue;
    const p = projects.find((x) => x.id === hp.project_id);
    if (!p) continue;
    const nextLevel = (hp.level ?? 0) + 1;
    const baseDuration = (p.key_name ?? '') === 'pensee_optimale'
      ? (p.duration_sec ?? 0)
      : (p.duration_sec ?? 0) * 2 ** (nextLevel - 1);
    const effectiveResearcherQty = (p.key_name ?? '') === 'pensee_optimale' ? 0 : researcherQty;
    const halveLevelForProject =
      (p.key_name ?? '') === 'pensee_optimale'
        ? 0 // Pensée optimale ne réduit pas sa propre durée dans le tick holding
        : globalBonuses.projectDurationHalveLevel ?? 0;
    const effectiveDuration = getEffectiveDurationSec(
      baseDuration,
      effectiveResearcherQty,
      globalBonuses.projectDurationReduction ?? 0,
      halveLevelForProject,
      projectSpeedMult
    );
    const elapsed = (nowMs - (hp.started_at_ms ?? 0)) / 1000;
    if (elapsed >= effectiveDuration) {
      await holdingProjectRepository.completeHoldingProject(
        fastify,
        holdingId,
        hp.project_id
      );
    }
  }
}

/**
 * Part de production holding pour un utilisateur donné.
 */
export async function getHoldingShareForUser(fastify, holdingId, userId) {
  const prod = await computeHoldingProduction(fastify, holdingId);
  const share = prod.shares[userId] ?? {
    eurosPerSec: 0,
    skillPerSec: 0,
    reputationPerSec: 0,
    sharePercent: 0,
    effectivePercent: 0,
  };
  return share;
}

/**
 * Données complètes entreprise holding pour un utilisateur (production, investissements, parts).
 */
export async function getHoldingCompanyDataForUser(fastify, holdingId, userId) {
  const prod = await computeHoldingProduction(fastify, holdingId);
  const share = prod.shares[userId] ?? {
    eurosPerSec: 0,
    skillPerSec: 0,
    reputationPerSec: 0,
    sharePercent: 0,
    effectivePercent: 0,
  };
  const myInv = await holdingInvestmentRepository.getUserInvestment(
    fastify,
    holdingId,
    userId
  );

  const offices = await holdingOfficeRepository.getHoldingOfficesForCap(
    fastify,
    holdingId
  );
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    fastify,
    holdingId
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const eventBonuses = await holdingEventRepository.getEventBonuses(fastify, holdingId);
  const eventCapBonus = (eventBonuses ?? [])
    .filter((e) => (e.bonus_type || '') === 'employee_cap')
    .reduce((sum, e) => sum + Math.max(0, Number(e.value) || 0), 0);
  const employeeCap = getEmployeeCap(
    offices,
    (globalBonuses.employeeCapBonus ?? 0) + eventCapBonus
  );
  const employeeCount = await holdingEmployeesRepository.getTotalHoldingEmployeeCount(
    fastify,
    holdingId
  );

  return {
    totalEurosPerSec: prod.totalEurosPerSec,
    totalSkillPerSec: prod.totalSkillPerSec,
    totalReputationPerSec: prod.totalReputationPerSec,
    totalInvestmentValue: prod.totalInvestmentValue,
    myInvestment: {
      eurosCents: myInv.eurosCents,
      skill: myInv.skill,
      reputation: myInv.reputation,
      value: myInv.value,
    },
    mySharePercent: share.sharePercent,
    myEffectivePercent: share.effectivePercent ?? null,
    myEurosPerSec: share.eurosPerSec,
    mySkillPerSec: share.skillPerSec,
    myReputationPerSec: share.reputationPerSec,
    employeeCap,
    employeeCount,
  };
}
