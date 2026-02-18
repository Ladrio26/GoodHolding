import crypto from 'crypto';
import * as companyRepository from '../repositories/company.repository.js';
import * as companiesOwnedRepository from '../repositories/companiesOwned.repository.js';
import * as employeeRepository from '../repositories/employee.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as talentRepository from '../repositories/talent.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import * as milestoneRepository from '../repositories/milestone.repository.js';
import * as ticketMilestoneRepository from '../repositories/ticketMilestone.repository.js';
import * as holdingRepository from '../repositories/holding.repository.js';
import { checkAchievements } from '../services/achievement.service.js';
import { getActiveCompany } from '../services/activeCompany.service.js';
import * as holdingUpgradesRepository from '../repositories/holdingUpgrades.repository.js';
import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import * as pushRepository from '../repositories/push.repository.js';
import * as pushService from '../services/push.service.js';
import { computeGlobalBonuses, mergeAllBonuses } from '../services/bonus.service.js';
import { computeHoldingBonuses } from '../services/holdingBonus.service.js';
import { getHoldingCompanyDataForUser, getHoldingShareForUser } from '../services/holdingProduction.service.js';
import { computeTotalProduction } from '../config/employees.js';
import { getEmployeeCap, getOfficeProductionBonuses } from '../config/offices.js';
import { getFloat } from '../lib/ServerSettings.js';
import { getDb } from '../lib/getDb.js';
import * as worldContractRepo from '../repositories/worldContract.repository.js';

/** Layout fixe des 20 segments – MÊME ordre que le frontend (wheelSystem.js).
 * 1 jaune, 4 violet, 6 bleu, 9 gris – alternance stricte. */
const WHEEL_SEGMENTS = [
  { eventType: 'jackpot', color: 'yellow' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'euros_30m', color: 'blue' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'euros_1h', color: 'violet' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'skills_30m', color: 'blue' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'skills_1h', color: 'violet' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'rep_30m', color: 'blue' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'rep_1h', color: 'violet' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'euros_30m', color: 'blue' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'tickets_3', color: 'violet' },
  { eventType: 'all_10m', color: 'gray' },
  { eventType: 'skills_30m', color: 'blue' },
  { eventType: 'all_10m', color: 'gray' },
];

/** Tirage uniforme segment 0–19 (5% chacun). */
function pickWheelSegment() {
  return crypto.randomInt(0, 20);
}

function computeProductionPerSecond(employees, company = null) {
  const qtyByKey = {};
  for (const row of employees) {
    const key = row.key_name ?? '';
    qtyByKey[key] = row.qty ?? 0;
  }
  return computeTotalProduction(qtyByKey, company);
}

/**
 * Production totale du joueur : somme des productions de chaque entreprise × rentabilité.
 * - Bonus employés (Chef de service, CTO, Expert) et bureaux (Salle de pause, Cafeteria, Open Space)
 *   : appliqués par entreprise (chaque entreprise a ses propres effectifs et bureaux).
 * - Les bonus projets / spécialisations / holding sont appliqués ensuite sur le total (voir getStateForUserId).
 */
async function computeProductionForUser(fastify, userId) {
  const companies = await companiesOwnedRepository.getByUserId(fastify, userId);
  let eurosPerSec = 0;
  let skillPerSec = 0;
  let reputationPerSec = 0;

  for (const co of companies) {
    const employees = await employeeRepository.getCompanyEmployeesWithTypes(fastify, co.id);
    const prod = computeProductionPerSecond(employees, co);
    const mult = Number(co.profitability_multiplier ?? 1);
    eurosPerSec += prod.eurosPerSec * mult;
    skillPerSec += prod.skillPerSec * mult;
    reputationPerSec += prod.reputationPerSec * mult;
  }

  return { eurosPerSec, skillPerSec, reputationPerSec };
}

/**
 * Production totale du joueur avec bonus Chef de projet appliqué par entreprise uniquement.
 * Chaque entreprise ne bénéficie que des Chefs de projet qu'elle emploie (+1 % par chef).
 */
async function computeProductionForUserWithProjectManagerPerCompany(fastify, userId) {
  const companies = await companiesOwnedRepository.getByUserId(fastify, userId);
  let eurosPerSec = 0;
  let skillPerSec = 0;
  let reputationPerSec = 0;

  for (const co of companies) {
    const employees = await employeeRepository.getCompanyEmployeesWithTypes(fastify, co.id);
    const prod = computeProductionPerSecond(employees, co);
    const mult = Number(co.profitability_multiplier ?? 1);
    const pmQty = Number(employees.find((r) => (r.key_name ?? '') === 'project_manager')?.qty ?? 0);
    const pmMult = 1 + 0.01 * pmQty;
    eurosPerSec += prod.eurosPerSec * mult * pmMult;
    skillPerSec += prod.skillPerSec * mult * pmMult;
    reputationPerSec += prod.reputationPerSec * mult * pmMult;
  }

  return { eurosPerSec, skillPerSec, reputationPerSec };
}

/**
 * Retourne le détail de production pour affichage (par entreprise, bonus bureaux, projets, holding).
 * Les productions par entreprise incluent tous les bonus (bureaux déjà dans computeProductionPerSecond,
 * puis bonus projets/spécialisations/exponentiel/chef de projet appliqués ici).
 * @param {number} [projectManagerQtyParam] - nombre total de Chefs de projet (pour affichage du bonus)
 * @param {number} [totalEmployeesParam] - nombre total d'employés du joueur (pour bonus exponentiel)
 */
async function getProductionBreakdown(
  fastify,
  userId,
  mergedBonuses,
  holdingCompanyData,
  projectManagerQtyParam = null,
  totalEmployeesParam = null,
  holdingSharesList = []
) {
  const companies = await companiesOwnedRepository.getByUserId(fastify, userId);
  const projectManagerQtyTotal =
    projectManagerQtyParam ??
    (await employeeRepository.getEmployeeQtyByKeyForUser(fastify, userId, 'project_manager'));
  const totalEmployees =
    totalEmployeesParam ?? (await employeeRepository.getTotalEmployeeCountForUser(fastify, userId));
  const exponentialBonus = (mergedBonuses.prodExponentialPer50 ?? 0) * Math.floor(totalEmployees / 50);
  const prodGlobalMult = 1 + exponentialBonus;
  const prodMult = await getFloat(getDb(fastify), 'production_multiplier', 1);

  const companiesBreakdown = [];
  for (const co of companies) {
    const employees = await employeeRepository.getCompanyEmployeesWithTypes(fastify, co.id);
    const employeeCount = employees.reduce((s, r) => s + (Number(r.qty) ?? 0), 0);
    const prod = computeProductionPerSecond(employees, co);
    const mult = Number(co.profitability_multiplier ?? 1);
    const pmQty = Number(employees.find((r) => (r.key_name ?? '') === 'project_manager')?.qty ?? 0);
    const projectManagerMult = 1 + 0.01 * pmQty;
    const officeBonus = getOfficeProductionBonuses(co);
    let eurosPerSec = prod.eurosPerSec * mult * projectManagerMult;
    let skillPerSec = prod.skillPerSec * mult * projectManagerMult;
    let reputationPerSec = prod.reputationPerSec * mult * projectManagerMult;
    eurosPerSec *= (mergedBonuses.prodEurosMultiplier ?? 1) * (mergedBonuses.productionGlobalMultiplier ?? 1) * prodGlobalMult;
    skillPerSec *= (mergedBonuses.prodSkillMultiplier ?? 1) * (mergedBonuses.productionGlobalMultiplier ?? 1) * prodGlobalMult;
    reputationPerSec *= (mergedBonuses.prodRepMultiplier ?? 1) * (mergedBonuses.productionGlobalMultiplier ?? 1) * (mergedBonuses.reputationMultiplier ?? 1) * prodGlobalMult;
    eurosPerSec *= prodMult;
    skillPerSec *= prodMult;
    reputationPerSec *= prodMult;
    companiesBreakdown.push({
      id: co.id,
      name: co.name ?? `Entreprise #${co.id}`,
      employeeCount,
      eurosPerSec,
      skillPerSec,
      reputationPerSec,
      officeBonus: {
        commercial: officeBonus.commercial,
        engineer: officeBonus.engineer,
        marketing: officeBonus.marketing,
      },
    });
  }

  return {
    companies: companiesBreakdown,
    projectBonuses: {
      productionGlobalMultiplier: mergedBonuses.productionGlobalMultiplier ?? 1,
      prodEurosMultiplier: mergedBonuses.prodEurosMultiplier ?? 1,
      prodSkillMultiplier: mergedBonuses.prodSkillMultiplier ?? 1,
      prodRepMultiplier: mergedBonuses.prodRepMultiplier ?? 1,
      reputationMultiplier: mergedBonuses.reputationMultiplier ?? 1,
      prodExponentialPer50: mergedBonuses.prodExponentialPer50 ?? 0,
      projectManagerPercent: projectManagerQtyTotal * 1,
    },
    holdingShare: holdingCompanyData
      ? {
          eurosPerSec: (holdingCompanyData.myEurosPerSec ?? 0) * prodMult,
          skillPerSec: (holdingCompanyData.mySkillPerSec ?? 0) * prodMult,
          reputationPerSec: (holdingCompanyData.myReputationPerSec ?? 0) * prodMult,
        }
      : null,
    holdingShares: holdingSharesList,
  };
}

/**
 * Production €/s d'un utilisateur (avec tous les bonus : employés, bureaux, projets, spécialisations,
 * holding, exponentiel, chefs de projet). Utilisé pour les contributions holding : le % contribué
 * s'applique à cette production totale.
 */
export async function getProductionEurosPerSecForUser(fastify, userId) {
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return 0;

  const projectBonuses = await projectRepository.getCompletedProjectBonuses(fastify, userId);
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(fastify, userId);
  const globalBonuses = computeGlobalBonuses(projectBonuses, talentTreeBonuses);

  let holdingBonuses = null;
  const userHolding = await holdingRepository.getUserHolding(fastify, userId);
  if (userHolding) {
    const holdingUpgrades = await holdingUpgradesRepository.getHoldingUpgradesWithDetails(
      fastify,
      userHolding.id
    );
    const eventBonuses = await holdingEventRepository.getEventBonuses(fastify, userHolding.id);
    holdingBonuses = computeHoldingBonuses(holdingUpgrades, eventBonuses);
  }
  const mergedBonuses = mergeAllBonuses(globalBonuses, holdingBonuses);

  const production = await computeProductionForUserWithProjectManagerPerCompany(fastify, userId);

  production.eurosPerSec *= mergedBonuses.prodEurosMultiplier ?? 1;
  production.eurosPerSec *= mergedBonuses.productionGlobalMultiplier ?? 1;
  const totalEmployees = await employeeRepository.getTotalEmployeeCountForUser(fastify, userId);
  const exponentialBonus = (mergedBonuses.prodExponentialPer50 ?? 0) * Math.floor(totalEmployees / 50);
  production.eurosPerSec *= 1 + exponentialBonus;

  const prodMult = await getFloat(getDb(fastify), 'production_multiplier', 1);
  production.eurosPerSec *= prodMult;

  return production.eurosPerSec ?? 0;
}

/**
 * Production (€/s, comp/s, rép/s) d'un utilisateur en lecture seule (aucun effet de bord).
 * Pour classements par production.
 */
export async function getProductionRatesForUser(fastify, userId) {
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return { eurosPerSec: 0, skillPerSec: 0, reputationPerSec: 0 };

  const projectBonuses = await projectRepository.getCompletedProjectBonuses(fastify, userId);
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(fastify, userId);
  const globalBonuses = computeGlobalBonuses(projectBonuses, talentTreeBonuses);

  let holdingBonuses = null;
  const userHolding = await holdingRepository.getUserHolding(fastify, userId);
  if (userHolding) {
    const holdingUpgrades = await holdingUpgradesRepository.getHoldingUpgradesWithDetails(
      fastify,
      userHolding.id
    );
    const eventBonuses = await holdingEventRepository.getEventBonuses(fastify, userHolding.id);
    holdingBonuses = computeHoldingBonuses(holdingUpgrades, eventBonuses);
  }
  const mergedBonuses = mergeAllBonuses(globalBonuses, holdingBonuses);

  const production = await computeProductionForUserWithProjectManagerPerCompany(fastify, userId);

  production.eurosPerSec *= mergedBonuses.prodEurosMultiplier ?? 1;
  production.skillPerSec *= mergedBonuses.prodSkillMultiplier ?? 1;
  production.reputationPerSec *= mergedBonuses.prodRepMultiplier ?? 1;
  production.eurosPerSec *= mergedBonuses.productionGlobalMultiplier ?? 1;
  production.skillPerSec *= mergedBonuses.productionGlobalMultiplier ?? 1;
  production.reputationPerSec *= mergedBonuses.productionGlobalMultiplier ?? 1;
  production.reputationPerSec *= mergedBonuses.reputationMultiplier ?? 1;

  const totalEmployees = await employeeRepository.getTotalEmployeeCountForUser(fastify, userId);
  const exponentialBonus = (mergedBonuses.prodExponentialPer50 ?? 0) * Math.floor(totalEmployees / 50);
  const prodGlobalMult = 1 + exponentialBonus;
  production.eurosPerSec *= prodGlobalMult;
  production.skillPerSec *= prodGlobalMult;
  production.reputationPerSec *= prodGlobalMult;

  if (userHolding) {
    const contributionPercent = userHolding.contribution_percent ?? 0;
    production.eurosPerSec -= production.eurosPerSec * (contributionPercent / 100);
    const holdingCompanyData = await getHoldingCompanyDataForUser(
      fastify,
      userHolding.id,
      userId
    );
    production.eurosPerSec += holdingCompanyData.myEurosPerSec ?? 0;
    production.skillPerSec += holdingCompanyData.mySkillPerSec ?? 0;
    production.reputationPerSec += holdingCompanyData.myReputationPerSec ?? 0;
  }

  const prodMult = await getFloat(getDb(fastify), 'production_multiplier', 1);
  production.eurosPerSec *= prodMult;
  production.skillPerSec *= prodMult;
  production.reputationPerSec *= prodMult;

  return {
    eurosPerSec: production.eurosPerSec ?? 0,
    skillPerSec: production.skillPerSec ?? 0,
    reputationPerSec: production.reputationPerSec ?? 0,
  };
}

/** Calcule le tick offline, sauvegarde et retourne l'état + production + bonuses. */
export async function getStateForUserId(fastify, userId, activeCompanyId = null) {
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return null;

  const projectBonuses = await projectRepository.getCompletedProjectBonuses(
    fastify,
    userId
  );
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(
    fastify,
    userId
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, talentTreeBonuses);

  let holdingBonuses = null;
  const userHolding = await holdingRepository.getUserHolding(fastify, userId);
  if (userHolding) {
    const holdingUpgrades = await holdingUpgradesRepository.getHoldingUpgradesWithDetails(
      fastify,
      userHolding.id
    );
    const eventBonuses = await holdingEventRepository.getEventBonuses(fastify, userHolding.id);
    holdingBonuses = computeHoldingBonuses(holdingUpgrades, eventBonuses);
  }
  const mergedBonuses = mergeAllBonuses(globalBonuses, holdingBonuses);

  const production = await computeProductionForUserWithProjectManagerPerCompany(fastify, userId);

  // Bonus globaux joueur (projets, spécialisations, holding) : s'appliquent à la production totale
  production.eurosPerSec *= mergedBonuses.prodEurosMultiplier ?? 1;
  production.skillPerSec *= mergedBonuses.prodSkillMultiplier ?? 1;
  production.reputationPerSec *= mergedBonuses.prodRepMultiplier ?? 1;
  production.eurosPerSec *= mergedBonuses.productionGlobalMultiplier;
  production.skillPerSec *= mergedBonuses.productionGlobalMultiplier;
  production.reputationPerSec *= mergedBonuses.productionGlobalMultiplier;
  production.reputationPerSec *= mergedBonuses.reputationMultiplier;

  const totalEmployees = await employeeRepository.getTotalEmployeeCountForUser(fastify, userId);
  const exponentialBonus = (mergedBonuses.prodExponentialPer50 ?? 0) * Math.floor(totalEmployees / 50);
  const prodGlobalMult = 1 + exponentialBonus;
  production.eurosPerSec *= prodGlobalMult;
  production.skillPerSec *= prodGlobalMult;
  production.reputationPerSec *= prodGlobalMult;

  // Multiplicateur serveur (réglage Admin)
  const prodMult = await getFloat(getDb(fastify), 'production_multiplier', 1);
  production.eurosPerSec *= prodMult;
  production.skillPerSec *= prodMult;
  production.reputationPerSec *= prodMult;

  // Buffs joueur (Contrats Mondiaux : additifs, pas de stack multiplicatif)
  const playerBuffs = await worldContractRepo.getActiveBuffsForUser(fastify, userId, Date.now());
  let globalAdd = 0;
  let euroAdd = 0;
  let skillAdd = 0;
  let repAdd = 0;
  for (const b of playerBuffs) {
    const v = Number(b.value) ?? 0;
    const t = b.buff_type ?? '';
    if (t === 'GLOBAL_PROD_MULT') globalAdd += v;
    else if (t === 'EURO_PROD_MULT') euroAdd += v;
    else if (t === 'SKILL_PROD_MULT') skillAdd += v;
    else if (t === 'REPUTATION_PROD_MULT') repAdd += v;
  }
  const multEuros = 1 + globalAdd + euroAdd;
  const multSkill = 1 + globalAdd + skillAdd;
  const multRep = 1 + globalAdd + repAdd;
  production.eurosPerSec *= multEuros;
  production.skillPerSec *= multSkill;
  production.reputationPerSec *= multRep;

  const projectManagerQty = await employeeRepository.getEmployeeQtyByKeyForUser(
    fastify,
    userId,
    'project_manager'
  );

  // Contribution holding : % de la production € TOTALE (employés, bureaux, projets, spécialisations, holding, exponentiel, chefs de projet)
  let cededEurosPerSec = 0;
  if (userHolding) {
    const contributionPercent = userHolding.contribution_percent ?? 0;
    cededEurosPerSec = production.eurosPerSec * (contributionPercent / 100);
    production.eurosPerSec -= cededEurosPerSec;
  }

  // Part production entreprise holding (toutes les holdings où l'utilisateur a des parts, membre actif ou ancien)
  let holdingCompanyData = null;
  let holdingRentabilityPercent = null;
  const holdingsWithInvestment = await holdingRepository.getHoldingsWhereUserHasInvestment(
    fastify,
    userId
  );
  const holdingSharesList = [];
  if (userHolding) {
    const { tickHoldingProjects } = await import(
      '../services/holdingProduction.service.js'
    );
    await tickHoldingProjects(fastify, userHolding.id);
    holdingCompanyData = await getHoldingCompanyDataForUser(
      fastify,
      userHolding.id,
      userId
    );
    const memberCount = await holdingRepository.getHoldingMemberCount(fastify, userHolding.id);
    holdingRentabilityPercent = Math.round(
      Math.min(1.2, 0.4 + 0.2 * Math.max(1, memberCount)) * 100
    );
  }
  for (const h of holdingsWithInvestment) {
    const share = await getHoldingShareForUser(fastify, h.holding_id, userId);
    production.eurosPerSec += share.eurosPerSec ?? 0;
    production.skillPerSec += share.skillPerSec ?? 0;
    production.reputationPerSec += share.reputationPerSec ?? 0;
    if ((share.eurosPerSec ?? 0) > 0 || (share.skillPerSec ?? 0) > 0 || (share.reputationPerSec ?? 0) > 0) {
      holdingSharesList.push({
        holdingId: h.holding_id,
        holdingName: h.holding_name ?? `Holding #${h.holding_id}`,
        eurosPerSec: share.eurosPerSec ?? 0,
        skillPerSec: share.skillPerSec ?? 0,
        reputationPerSec: share.reputationPerSec ?? 0,
      });
    }
  }

  const productionBreakdown = await getProductionBreakdown(
    fastify,
    userId,
    mergedBonuses,
    holdingCompanyData,
    projectManagerQty, // total pour affichage "X chefs de projet"
    totalEmployees,
    holdingSharesList
  );

  const companyMilestones = await milestoneRepository.getCompanyMilestones(
    fastify,
    userId
  );
  const validatedMilestoneIds = new Set(
    companyMilestones.map((m) => m.milestone_id)
  );
  const milestones = await milestoneRepository.getAllMilestones(fastify);
  let talent_points = company.talent_points ?? 0;
  for (const m of milestones) {
    if (validatedMilestoneIds.has(m.id)) continue;
    if (production.eurosPerSec >= m.production_required) {
      const pointsGagnes = Math.floor(m.talent_points * mergedBonuses.talentGainMultiplier);
      talent_points += pointsGagnes;
      await milestoneRepository.grantMilestone(fastify, userId, m.id);
      validatedMilestoneIds.add(m.id);
    }
  }
  if (talent_points !== (company.talent_points ?? 0)) {
    await companyRepository.updateCompanyTalentPoints(fastify, userId, talent_points);
  }

  let tickets = company.tickets ?? 0;
  let last_daily_reward_ms = company.last_daily_reward_ms ?? null;
  let last_ticket_regen_at_ms = company.last_ticket_regen_at_ms ?? null;
  const nowMs = Date.now();

  const companyTicketMilestones = await ticketMilestoneRepository.getCompanyTicketMilestones(
    fastify,
    userId
  );
  const validatedTicketMilestoneIds = new Set(
    companyTicketMilestones.map((r) => r.milestone_id)
  );
  const ticketMilestones = await ticketMilestoneRepository.getAllTicketMilestones(fastify);
  for (const m of ticketMilestones) {
    if (validatedTicketMilestoneIds.has(m.id)) continue;
    if (production.eurosPerSec >= m.production_required) {
      tickets += m.tickets_reward ?? 0;
      await ticketMilestoneRepository.grantTicketMilestone(fastify, userId, m.id);
      validatedTicketMilestoneIds.add(m.id);
    }
  }

  if (last_daily_reward_ms != null) {
    const deltaHours = (nowMs - last_daily_reward_ms) / 3600000;
    if (deltaHours >= 24) {
      tickets += 3;
      last_daily_reward_ms = nowMs;
    }
  } else {
    last_daily_reward_ms = nowMs;
  }

  // 1 ticket par heure à partir du moment où on a 0 (réglage event_frequency_multiplier : 2 = 30 min, 0.5 = 2h)
  const eventFreqMult = await getFloat(getDb(fastify), 'event_frequency_multiplier', 1);
  const ticketRegenIntervalMs = Math.max(60000, 3600000 / Math.max(0.01, eventFreqMult));
  if (tickets === 0) {
    if (last_ticket_regen_at_ms == null) {
      last_ticket_regen_at_ms = nowMs;
    } else {
      const elapsedMs = nowMs - last_ticket_regen_at_ms;
      if (elapsedMs >= ticketRegenIntervalMs) {
        tickets += 1;
        last_ticket_regen_at_ms = nowMs;
      }
    }
  }

  let { euros_cents, skill_points, reputation_points, reputation_accumulator, last_tick_at_ms } =
    company;
  let repAccum = Number(reputation_accumulator ?? 0) || 0;

  if (last_tick_at_ms != null) {
    const deltaSec = (nowMs - last_tick_at_ms) / 1000;

    euros_cents += Math.floor(deltaSec * production.eurosPerSec * 100);
    skill_points += Math.floor(deltaSec * production.skillPerSec);
    repAccum += deltaSec * production.reputationPerSec;
    const repGain = Math.floor(repAccum);
    reputation_points += repGain;
    repAccum -= repGain;
    if (userHolding && cededEurosPerSec > 0) {
      const treasuryCents = Math.floor(cededEurosPerSec * deltaSec * 100);
      await holdingRepository.addToHoldingTreasury(
        fastify,
        userHolding.id,
        treasuryCents
      );
    }
    if (userHolding && holdingBonuses?.treasuryPassiveCentsPerSec > 0) {
      const lastPassiveTick = await holdingRepository.getHoldingPassiveTick(
        fastify,
        userHolding.id
      );
      await holdingRepository.addPassiveTreasuryAndUpdateTick(
        fastify,
        userHolding.id,
        holdingBonuses.treasuryPassiveCentsPerSec,
        lastPassiveTick,
        nowMs
      );
    }

    const updateResult = await companyRepository.updateCompanyResourcesIfTickUnchanged(
      fastify,
      userId,
      euros_cents,
      skill_points,
      reputation_points,
      repAccum,
      nowMs,
      last_tick_at_ms
    );
    if (updateResult.affectedRows === 0) {
      return getStateForUserId(fastify, userId, activeCompanyId);
    }
  } else {
    await companyRepository.updateCompanyResources(
      fastify,
      userId,
      euros_cents,
      skill_points,
      reputation_points,
      repAccum,
      nowMs
    );
  }
  await companyRepository.updateCompanyTicketsAndDaily(
    fastify,
    userId,
    tickets,
    last_daily_reward_ms,
    last_ticket_regen_at_ms
  );

  await checkAchievements(fastify, userId, {
    production: {
      eurosPerSec: production.eurosPerSec,
      skillPerSec: production.skillPerSec,
      reputationPerSec: production.reputationPerSec,
    },
  });

  let finalCompany = await companyRepository.getCompanyByUserId(fastify, userId);
  const { companyId: resolvedActiveCompanyId, company: activeCompany } = await getActiveCompany(
    fastify,
    userId,
    activeCompanyId
  );
  const employeeCount = activeCompany
    ? await employeeRepository.getTotalEmployeeCount(fastify, resolvedActiveCompanyId)
    : await employeeRepository.getTotalEmployeeCountForUser(fastify, userId);
  const officesForCap = activeCompany
    ? {
        small_offices: activeCompany.small_offices ?? 0,
        medium_offices: activeCompany.medium_offices ?? 0,
        large_offices: activeCompany.large_offices ?? 0,
        salle_pause_offices: activeCompany.salle_pause_offices ?? 0,
        cafeteria_offices: activeCompany.cafeteria_offices ?? 0,
        open_space_offices: activeCompany.open_space_offices ?? 0,
      }
    : {};
  const employeeCap = getEmployeeCap(officesForCap, mergedBonuses.employeeCapBonus ?? 0);

  // Boosts affichés = ceux de l'entreprise active (pour l'UI)
  let boosts = { commercialBoost: 1, engineerBoost: 1, marketingBoost: 1 };
  if (activeCompany) {
    const activeEmployees = await employeeRepository.getCompanyEmployeesWithTypes(
      fastify,
      resolvedActiveCompanyId
    );
    const activeProd = computeProductionPerSecond(activeEmployees, activeCompany);
    boosts = {
      commercialBoost: activeProd.commercialBoost ?? 1,
      engineerBoost: activeProd.engineerBoost ?? 1,
      marketingBoost: activeProd.marketingBoost ?? 1,
    };
  }

  // Push notification : nouveau ticket gagné (une fois, sans spam)
  const lastNotifiedTickets = Number(finalCompany?.last_notified_tickets ?? 0);
  const finalTickets = finalCompany?.tickets ?? tickets;
  if (finalTickets > lastNotifiedTickets) {
    const subs = await pushRepository.getUserSubscriptions(fastify, userId);
    if (subs.length > 0) {
      await pushService.sendToUser(fastify, userId, {
        title: '🎟️ Nouveau ticket !',
        body: `Vous avez maintenant ${finalTickets} ticket(s).`,
        url: '/wheel',
        tag: 'ticket',
        data: { tickets: finalTickets },
      });
      await companyRepository.updateLastNotifiedTickets(fastify, userId, finalTickets);
    }
  }

  // Secondes jusqu'au prochain ticket (pour affichage côté client avec son heure)
  let nextTicketInSec = null;
  const finalLastRegen = finalCompany?.last_ticket_regen_at_ms ?? last_ticket_regen_at_ms;
  if (finalTickets === 0 && finalLastRegen != null) {
    const nextAtMs = finalLastRegen + ticketRegenIntervalMs;
    nextTicketInSec = Math.max(0, Math.ceil((nextAtMs - nowMs) / 1000));
  }

  return {
    euros: Math.floor((finalCompany?.euros_cents ?? euros_cents) / 100),
    skill: finalCompany?.skill_points ?? skill_points,
    reputation: finalCompany?.reputation_points ?? reputation_points,
    talent_points,
    tickets: finalTickets,
    nextTicketInSec,
    activeCompanyId: resolvedActiveCompanyId,
    employeeCap,
    employeeCount,
    totalEmployeeCount: totalEmployees,
    production: {
      eurosPerSec: production.eurosPerSec,
      skillPerSec: production.skillPerSec,
      reputationPerSec: production.reputationPerSec,
      eurosPerHour: production.eurosPerSec * 3600,
      skillPerHour: production.skillPerSec * 3600,
      reputationPerHour: production.reputationPerSec * 3600,
    },
    boosts,
    bonuses: mergedBonuses,
    holding: userHolding
      ? {
          id: userHolding.id,
          name: userHolding.name ?? null,
          contributionPercent: userHolding.contribution_percent ?? 0,
          cededEurosPerSec,
          cededEurosPerHour: cededEurosPerSec * 3600,
          rentabilityPercent: holdingRentabilityPercent ?? 100,
          holdingCompany: holdingCompanyData
            ? {
                totalEurosPerSec: holdingCompanyData.totalEurosPerSec,
                totalSkillPerSec: holdingCompanyData.totalSkillPerSec,
                totalReputationPerSec: holdingCompanyData.totalReputationPerSec,
                myEurosPerSec: holdingCompanyData.myEurosPerSec,
                mySkillPerSec: holdingCompanyData.mySkillPerSec,
                myReputationPerSec: holdingCompanyData.myReputationPerSec,
                totalInvestmentValue: holdingCompanyData.totalInvestmentValue,
                myInvestment: holdingCompanyData.myInvestment,
                mySharePercent: holdingCompanyData.mySharePercent,
                myEffectivePercent: holdingCompanyData.myEffectivePercent,
                employeeCap: holdingCompanyData.employeeCap,
                employeeCount: holdingCompanyData.employeeCount,
              }
            : null,
        }
      : null,
    holdingBonuses: holdingBonuses ?? {
      productionGlobalMultiplier: 1,
      hireCostReduction: 0,
      projectDurationReduction: 0,
      reputationMultiplier: 1,
      talentGainMultiplier: 1,
      employeeCapBonus: 0,
    },
    productionBreakdown,
    holdingShares: holdingSharesList,
  };
}

export async function getState(request, reply) {
  const { userId, activeCompanyId } = request.user ?? {};
  const state = await getStateForUserId(request, userId, activeCompanyId);
  if (!state) return reply.status(404).send({ error: 'company not found' });
  return reply.send(state);
}

export async function spinWheel(request, reply) {
  const { userId } = request.user;

  const state = await getStateForUserId(request, userId);
  if (!state) return reply.status(404).send({ error: 'company not found' });

  const currentTickets = state.tickets ?? 0;
  if (currentTickets < 1) return reply.status(402).send({ error: 'no tickets' });

  const segmentIndex = pickWheelSegment();
  const eventType = WHEEL_SEGMENTS[segmentIndex].eventType;
  const production = state.production;
  const eurosPerSec = production?.eurosPerSec ?? 0;
  const skillPerSec = production?.skillPerSec ?? 0;
  const reputationPerSec = production?.reputationPerSec ?? 0;

  let eurosGainedCents = 0;
  let skillGained = 0;
  let reputationGained = 0;

  switch (eventType) {
    case 'jackpot': {
      const minutes = 60;
      eurosGainedCents = Math.floor(eurosPerSec * minutes * 60 * 100);
      skillGained = Math.floor(skillPerSec * minutes * 60);
      reputationGained = Math.floor(reputationPerSec * minutes * 60);
      break;
    }
    case 'euros_1h': {
      const minutes = 60;
      eurosGainedCents = Math.floor(eurosPerSec * minutes * 60 * 100);
      break;
    }
    case 'skills_1h': {
      const minutes = 60;
      skillGained = Math.floor(skillPerSec * minutes * 60);
      break;
    }
    case 'rep_1h': {
      const minutes = 60;
      reputationGained = Math.floor(reputationPerSec * minutes * 60);
      break;
    }
    case 'tickets_3':
      break;
    case 'euros_30m': {
      const minutes = 30;
      eurosGainedCents = Math.floor(eurosPerSec * minutes * 60 * 100);
      break;
    }
    case 'skills_30m': {
      const minutes = 30;
      skillGained = Math.floor(skillPerSec * minutes * 60);
      break;
    }
    case 'rep_30m': {
      const minutes = 30;
      reputationGained = Math.floor(reputationPerSec * minutes * 60);
      break;
    }
    case 'all_10m': {
      const minutes = 10;
      eurosGainedCents = Math.floor(eurosPerSec * minutes * 60 * 100);
      skillGained = Math.floor(skillPerSec * minutes * 60);
      reputationGained = Math.floor(reputationPerSec * minutes * 60);
      break;
    }
    default:
      break;
  }

  const currentEurosCents = (state.euros ?? 0) * 100;
  const currentSkillPoints = state.skill ?? 0;
  const currentReputationPoints = state.reputation ?? 0;

  const newEurosCents = currentEurosCents + eurosGainedCents;
  const newSkillPoints = currentSkillPoints + skillGained;
  const newReputationPoints = currentReputationPoints + reputationGained;
  const newTickets = currentTickets - 1 + (eventType === 'tickets_3' ? 3 : 0);

  const nowMs = Date.now();
  await companyRepository.updateCompanyForSpinWithRep(
    request,
    userId,
    newEurosCents,
    newSkillPoints,
    newReputationPoints,
    newTickets,
    newTickets === 0 ? nowMs : null
  );
  await companyRepository.incrementTotalSpins(request, userId);

  if (eventType === 'tickets_3' && newTickets > 0) {
    const subs = await pushRepository.getUserSubscriptions(request, userId);
    if (subs.length > 0) {
      await pushService.sendToUser(request, userId, {
        title: '🎟️ +3 tickets à la roue !',
        body: `Vous avez gagné 3 tickets. Vous en avez maintenant ${newTickets}.`,
        url: '/wheel',
        tag: 'ticket-wheel',
        data: { tickets: newTickets },
      });
      await companyRepository.updateLastNotifiedTickets(request, userId, newTickets);
    }
  }

  return reply.send({
    segmentIndex,
    eventType,
    eurosGained: eurosGainedCents / 100,
    skillGained,
    reputationGained,
    ticketsRemaining: newTickets,
  });
}
