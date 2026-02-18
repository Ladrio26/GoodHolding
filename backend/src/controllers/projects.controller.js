import * as projectRepository from '../repositories/project.repository.js';
import * as rocketRepository from '../repositories/rocket.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as employeeRepository from '../repositories/employee.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import * as holdingRepository from '../repositories/holding.repository.js';
import * as holdingUpgradesRepository from '../repositories/holdingUpgrades.repository.js';
import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import { computeGlobalBonuses, mergeAllBonuses } from '../services/bonus.service.js';
import { computeHoldingBonuses } from '../services/holdingBonus.service.js';
import { getStateForUserId } from './game.controller.js';
import { getRocketCountForLevel } from '../services/spaceConquest.service.js';
import { checkAchievements } from '../services/achievement.service.js';
import { getFloat } from '../lib/ServerSettings.js';
import { getDb } from '../lib/getDb.js';

function getEffectiveDurationSec(
  baseDurationSec,
  researcherQty,
  projectDurationReduction = 0,
  researcherEfficiencyMultiplier = 1,
  projectDurationHalveLevel = 0,
  projectSpeedMultiplier = 1
) {
  const effectiveResearchers = researcherQty * researcherEfficiencyMultiplier;
  const base = baseDurationSec / (1 + effectiveResearchers);
  const halveMult = projectDurationHalveLevel > 0 ? 0.5 ** projectDurationHalveLevel : 1;
  return (base * Math.max(0, 1 - projectDurationReduction) * halveMult) / Math.max(0.01, projectSpeedMultiplier);
}

function applyCostReduction(cost, reduction = 0) {
  const mult = Math.max(0, 1 - reduction);
  return {
    euros_cents: Math.floor(cost.euros_cents * mult),
    skill: Math.floor(cost.skill * mult),
    reputation: Math.floor(cost.reputation * mult),
  };
}

function getProjectCostForLevel(project, level) {
  const key = (project.key_name ?? '').toString();
  const multiplier = key === 'gafa' ? 10 ** (level - 1) : 2 ** (level - 1);
  return {
    euros_cents: (project.cost_euros_cents ?? 0) * multiplier,
    skill: (project.cost_skill ?? 0) * multiplier,
    reputation: (project.cost_reputation ?? 0) * multiplier,
  };
}

function getProjectDurationForLevel(project, level) {
  const key = (project.key_name ?? '').toString();
  const base = project.duration_sec ?? 0;
  if (key === 'gafa') {
    return base * 5 ** (level - 1);
  }
  if (key === 'pensee_optimale') {
    return base; // 24h fixe, pas de doublement par niveau
  }
  return base * 2 ** (level - 1);
}

export async function list(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });

  const projectBonuses = await projectRepository.getCompletedProjectBonuses(request, uid);
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(request, uid);
  const globalBonuses = computeGlobalBonuses(projectBonuses, talentTreeBonuses);
  let holdingBonuses = null;
  const userHolding = await holdingRepository.getUserHolding(request, uid);
  if (userHolding) {
    const holdingUpgrades = await holdingUpgradesRepository.getHoldingUpgradesWithDetails(
      request,
      userHolding.id
    );
    const eventBonuses = await holdingEventRepository.getEventBonuses(
      request,
      userHolding.id
    );
    holdingBonuses = computeHoldingBonuses(holdingUpgrades, eventBonuses);
  }
  const mergedBonuses = mergeAllBonuses(globalBonuses, holdingBonuses);

  const talentKeyNames = await talentNodeRepository.getCompanyTalentNodeKeyNames(
    request,
    uid
  );
  let projects = await projectRepository.getAllProjects(request);
  if (!talentKeyNames.includes('chef_de_projets')) {
    projects = projects.filter((p) => (p.key_name ?? '') !== 'chef_de_projets');
  }
  if (!talentKeyNames.includes('conquete_spatiale')) {
    projects = projects.filter((p) => (p.key_name ?? '') !== 'conquete_spatiale');
  }
  if (!talentKeyNames.includes('cyber_doctrine')) {
    projects = projects.filter(
      (p) => (p.key_name ?? '') !== 'project_hacking' && (p.key_name ?? '') !== 'project_cyber_security'
    );
  }
  const companyProjects = await projectRepository.getCompanyProjects(
    request,
    uid
  );
  const researcherQty = await employeeRepository.getEmployeeQtyByKeyForUser(
    request,
    uid,
    'researcher'
  );
  const nowMs = Date.now();
  const cpByProjectId = Object.fromEntries(
    companyProjects.map((cp) => [cp.project_id, cp])
  );
  const projectSpeedMult = await getFloat(getDb(request), 'project_speed_multiplier', 1);
  const result = [];

  for (const p of projects) {
    const cp = cpByProjectId[p.id];
    const currentLevel = cp?.level ?? 0;
    const nextLevel = currentLevel + 1;
    const baseDurationForRun = getProjectDurationForLevel(p, nextLevel);
    const effectiveResearcherQty = (p.key_name ?? '') === 'pensee_optimale' ? 0 : researcherQty;
    const halveLevelForProject =
      (p.key_name ?? '') === 'pensee_optimale'
        ? 0 // Pensée optimale ne réduit pas sa propre durée
        : mergedBonuses.projectDurationHalveLevel ?? 0;
    const effectiveDurationSec = getEffectiveDurationSec(
      baseDurationForRun,
      effectiveResearcherQty,
      mergedBonuses.projectDurationReduction,
      mergedBonuses.researcherEfficiencyMultiplier ?? 1,
      halveLevelForProject,
      projectSpeedMult
    );
    const rawCost = getProjectCostForLevel(p, nextLevel);
    const effectiveCost = applyCostReduction(rawCost, mergedBonuses.projectCostReduction ?? 0);

    let status = 'available';
    let remainingTimeSec = null;
    let endDateMs = null;

    if (cp && !cp.completed) {
      const elapsedSec = (nowMs - (cp.started_at_ms ?? 0)) / 1000;
      if (elapsedSec >= effectiveDurationSec) {
        const prevLevel = cp.level ?? 0;
        await projectRepository.completeProject(request, uid, p.id);
        const newLevel = prevLevel + 1;
        if ((p.key_name ?? '') === 'conquete_spatiale') {
          const activeCount = await rocketRepository.getActiveCountByOwnerId(request, uid);
          const needed = getRocketCountForLevel(newLevel);
          for (let i = activeCount; i < needed; i++) {
            const defaultName = i === 0 ? 'Fusée #1' : `Fusée #${i + 1}`;
            await rocketRepository.create(request, uid, defaultName);
          }
        }
        status = 'available';
        remainingTimeSec = 0;
      } else {
        status = 'in_progress';
        remainingTimeSec = Math.ceil(effectiveDurationSec - elapsedSec);
        endDateMs = (cp.started_at_ms ?? 0) + effectiveDurationSec * 1000;
      }
    }

    result.push({
      id: p.id,
      key_name: p.key_name,
      name: p.name,
      description: p.description ?? null,
      level: currentLevel,
      cost_euros_cents: effectiveCost.euros_cents,
      cost_skill: effectiveCost.skill,
      cost_reputation: effectiveCost.reputation,
      duration_sec: baseDurationForRun,
      effectiveDurationSec,
      bonus_type: p.bonus_type,
      bonus_value: p.bonus_value,
      status,
      remainingTimeSec,
      endDateMs,
    });
  }

  const state = await getStateForUserId(request, uid);
  if (state) await checkAchievements(request, uid, state);

  return result;
}

export async function start(request, reply) {
  const { userId } = request.user;
  const { projectId } = request.body || {};
  if (!projectId) {
    return reply.status(400).send({ error: 'projectId required' });
  }

  await getStateForUserId(request, userId);

  const companyProjects = await projectRepository.getCompanyProjects(
    request,
    userId
  );
  const inProgress = companyProjects.find((cp) => !cp.completed);
  if (inProgress) {
    return reply.status(409).send({ error: 'a project is already in progress' });
  }

  const projects = await projectRepository.getAllProjects(request);
  const project = projects.find((p) => p.id === projectId);
  if (!project) {
    return reply.status(404).send({ error: 'project not found' });
  }

  const cp = companyProjects.find((c) => c.project_id === projectId);
  const nextLevel = (cp?.level ?? 0) + 1;
  if ((project.key_name ?? '') === 'project_hacking') {
    const cyberLevel = await projectRepository.getProjectLevelByKey(request, userId, 'project_cyber_security');
    if (nextLevel > cyberLevel + 2) {
      return reply.status(400).send({
        error: 'hacking_level_constraint',
        message: 'Le niveau Hacking ne peut pas dépasser le niveau Cybersécurité + 2.',
      });
    }
  }
  const projectBonuses = await projectRepository.getCompletedProjectBonuses(request, userId);
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(request, userId);
  const globalBonuses = computeGlobalBonuses(projectBonuses, talentTreeBonuses);
  let holdingBonuses = null;
  const userHolding = await holdingRepository.getUserHolding(request, userId);
  if (userHolding) {
    const holdingUpgrades = await holdingUpgradesRepository.getHoldingUpgradesWithDetails(
      request,
      userHolding.id
    );
    const eventBonuses = await holdingEventRepository.getEventBonuses(
      request,
      userHolding.id
    );
    holdingBonuses = computeHoldingBonuses(holdingUpgrades, eventBonuses);
  }
  const mergedBonuses = mergeAllBonuses(globalBonuses, holdingBonuses);
  const rawCost = getProjectCostForLevel(project, nextLevel);
  const effectiveCost = applyCostReduction(rawCost, mergedBonuses.projectCostReduction ?? 0);

  const company = await companyRepository.getCompanyByUserId(
    request,
    userId
  );
  if (!company) {
    return reply.status(404).send({ error: 'company not found' });
  }
  if (company.euros_cents < effectiveCost.euros_cents) {
    return reply.status(402).send({ error: 'insufficient euros' });
  }
  if ((company.skill_points ?? 0) < effectiveCost.skill) {
    return reply.status(402).send({ error: 'insufficient skill' });
  }
  if ((company.reputation_points ?? 0) < effectiveCost.reputation) {
    return reply.status(402).send({ error: 'insufficient reputation' });
  }

  const newEurosCents = company.euros_cents - effectiveCost.euros_cents;
  const newSkill = (company.skill_points ?? 0) - effectiveCost.skill;
  const newReputation = (company.reputation_points ?? 0) - effectiveCost.reputation;
  await companyRepository.updateCompanyResources(
    request,
    userId,
    newEurosCents,
    newSkill,
    newReputation,
    company.reputation_accumulator ?? 0,
    company.last_tick_at_ms
  );
  await companyRepository.addSpent(
    request,
    userId,
    effectiveCost.euros_cents,
    effectiveCost.skill
  );
  await projectRepository.startProject(request, userId, projectId);

  return reply.code(201).send({ started: true });
}

export async function cancel(request, reply) {
  const { userId } = request.user;
  const { projectId } = request.body || {};
  if (!projectId) {
    return reply.status(400).send({ error: 'projectId required' });
  }

  const companyProjects = await projectRepository.getCompanyProjects(
    request,
    userId
  );
  const cp = companyProjects.find((c) => c.project_id === projectId && !c.completed);
  if (!cp) {
    return reply.status(404).send({ error: 'no project in progress for this project' });
  }

  const projects = await projectRepository.getAllProjects(request);
  const project = projects.find((p) => p.id === projectId);
  if (!project) {
    return reply.status(404).send({ error: 'project not found' });
  }

  // Coût payé = même calcul qu'au start (avec réduction talents)
  const levelBeingBuilt = (cp.level ?? 0) + 1;
  const projectBonuses = await projectRepository.getCompletedProjectBonuses(request, userId);
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(request, userId);
  const globalBonuses = computeGlobalBonuses(projectBonuses, talentTreeBonuses);
  let holdingBonuses = null;
  const userHolding = await holdingRepository.getUserHolding(request, userId);
  if (userHolding) {
    const holdingUpgrades = await holdingUpgradesRepository.getHoldingUpgradesWithDetails(
      request,
      userHolding.id
    );
    const eventBonuses = await holdingEventRepository.getEventBonuses(
      request,
      userHolding.id
    );
    holdingBonuses = computeHoldingBonuses(holdingUpgrades, eventBonuses);
  }
  const mergedBonuses = mergeAllBonuses(globalBonuses, holdingBonuses);
  const rawCostPaid = getProjectCostForLevel(project, levelBeingBuilt);
  const costPaid = applyCostReduction(rawCostPaid, mergedBonuses.projectCostReduction ?? 0);

  // Rembourser les ressources
  const company = await companyRepository.getCompanyByUserId(
    request,
    userId
  );
  if (!company) {
    return reply.status(404).send({ error: 'company not found' });
  }

  const refundedEurosCents = company.euros_cents + costPaid.euros_cents;
  const refundedSkill = (company.skill_points ?? 0) + costPaid.skill;
  const refundedReputation = (company.reputation_points ?? 0) + costPaid.reputation;
  await companyRepository.updateCompanyResources(
    request,
    userId,
    refundedEurosCents,
    refundedSkill,
    refundedReputation,
    company.reputation_accumulator ?? 0,
    company.last_tick_at_ms
  );

  // Réduire les points de classement (les dépenses annulées ne comptent plus)
  await companyRepository.subtractSpent(
    request,
    userId,
    costPaid.euros_cents,
    costPaid.skill
  );

  // Annuler le projet (supprimer la ligne ou garder le niveau)
  await projectRepository.cancelProject(request, userId, projectId);

  return reply.send({
    cancelled: true,
    refunded: {
      euros_cents: costPaid.euros_cents,
      skill: costPaid.skill,
      reputation: costPaid.reputation,
    },
  });
}