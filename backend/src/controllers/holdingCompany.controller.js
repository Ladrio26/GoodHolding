/**
 * Entreprise holding : employés, projets, bureaux.
 * Les membres paient avec leurs ressources perso → investissement + score.
 */

import * as holdingRepository from '../repositories/holding.repository.js';
import * as holdingEmployeesRepository from '../repositories/holdingEmployees.repository.js';
import * as holdingOfficeRepository from '../repositories/holdingOffice.repository.js';
import * as holdingProjectRepository from '../repositories/holdingProject.repository.js';
import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import * as holdingInvestmentRepository from '../repositories/holdingInvestment.repository.js';
import * as employeeRepository from '../repositories/employee.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import { getStateForUserId } from './game.controller.js';
import { EMPLOYEE_CONFIG, getNextCost } from '../config/employees.js';
import {
  OFFICE_CONFIG,
  getNextOfficeCost,
  getEmployeeCap,
} from '../config/offices.js';
import { computeGlobalBonuses } from '../services/bonus.service.js';
import { getFloat } from '../lib/ServerSettings.js';
import { getDb } from '../lib/getDb.js';

/** Projets non disponibles pour l'entreprise holding (uniquement pour les entreprises personnelles). */
const HOLDING_EXCLUDED_PROJECT_KEYS = new Set(['gafa', 'conquete_spatiale']);

/** Bonus cap employés venant des événements holding (employee_cap). */
async function getEventCapBonus(server, holdingId) {
  const eventBonuses = await holdingEventRepository.getEventBonuses(server, holdingId);
  return (eventBonuses ?? [])
    .filter((e) => (e.bonus_type || '') === 'employee_cap')
    .reduce((sum, e) => sum + Math.max(0, Number(e.value) || 0), 0);
}

function getProjectCostForLevel(project, level) {
  const multiplier = 2 ** (level - 1);
  return {
    euros_cents: (project.cost_euros_cents ?? 0) * multiplier,
    skill: (project.cost_skill ?? 0) * multiplier,
    reputation: (project.cost_reputation ?? 0) * multiplier,
  };
}

function applyCostReduction(cost, reduction = 0) {
  const mult = Math.max(0, 1 - reduction);
  return {
    euros_cents: Math.floor(cost.euros_cents * mult),
    skill: Math.floor(cost.skill * mult),
    reputation: Math.floor(cost.reputation * mult),
  };
}

/** Durée effective avec chercheurs, bonus réduction durée, Pensée optimale, et multiplicateur serveur. */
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

/** Liste employés holding + capacité. */
export async function listEmployees(request, reply) {
  const { userId } = request.user;
  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const types = await employeeRepository.getAllEmployeeTypes(request);
  const owned = await holdingEmployeesRepository.getHoldingEmployees(
    request,
    holding.id
  );
  const ownedByTypeId = Object.fromEntries(
    owned.map((r) => [r.employee_type_id, r.qty])
  );
  const offices = await holdingOfficeRepository.getHoldingOfficesForCap(
    request,
    holding.id
  );
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    request,
    holding.id
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const projectCapBonus = globalBonuses.employeeCapBonus ?? 0;
  const eventCapBonus = await getEventCapBonus(request, holding.id);
  const employeeCap = getEmployeeCap(offices, projectCapBonus + eventCapBonus);
  const employeeCount = await holdingEmployeesRepository.getTotalHoldingEmployeeCount(
    request,
    holding.id
  );

  const hireCostMult = globalBonuses.hireCostMultiplier ?? 1;
  const hireCostRed = globalBonuses.hireCostReduction ?? 0;

  const list = types.map((t) => {
    const keyName = t.key_name ?? '';
    const cfg = EMPLOYEE_CONFIG[keyName];
    const qty = ownedByTypeId[t.id] ?? 0;
    const rawCost = cfg ? getNextCost(keyName, qty) : { euros_cents: 0, skill: 0, reputation: 0 };
    const nextCost = {
      euros_cents: Math.floor((rawCost.euros_cents ?? 0) * hireCostMult * (1 - hireCostRed)),
      skill: Math.floor((rawCost.skill ?? 0) * hireCostMult * (1 - hireCostRed)),
      reputation: Math.floor((rawCost.reputation ?? 0) * hireCostMult * (1 - hireCostRed)),
    };
    return {
      id: t.id,
      key_name: keyName,
      name: t.name,
      ownedQty: qty,
      nextCost,
    };
  });

  return reply.send({
    employees: list,
    employeeCount,
    employeeCap,
  });
}

/** Recruter employé holding. Paiement joueur → addInvestment + addSpent. */
export async function hireEmployee(request, reply) {
  const { userId } = request.user;
  const { employeeTypeId } = request.body ?? {};
  if (!employeeTypeId) return reply.status(400).send({ error: 'employeeTypeId required' });

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const types = await employeeRepository.getAllEmployeeTypes(request);
  const type = types.find((t) => t.id === Number(employeeTypeId));
  if (!type) return reply.status(404).send({ error: 'employee type not found' });

  const keyName = type.key_name ?? '';
  const cfg = EMPLOYEE_CONFIG[keyName];
  if (!cfg) return reply.status(400).send({ error: 'unknown employee type' });

  const owned = await holdingEmployeesRepository.getHoldingEmployees(
    request,
    holding.id
  );
  const currentQty = owned.find((r) => r.employee_type_id === Number(employeeTypeId))?.qty ?? 0;
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    request,
    holding.id
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const hireCostMult = globalBonuses.hireCostMultiplier ?? 1;
  const hireCostRed = globalBonuses.hireCostReduction ?? 0;

  const nextCost = getNextCost(keyName, currentQty);
  const costEurosCents = Math.floor(
    (nextCost.euros_cents ?? 0) * hireCostMult * (1 - hireCostRed)
  );
  const costSkill = Math.floor(
    (nextCost.skill ?? 0) * hireCostMult * (1 - hireCostRed)
  );
  const costReputation = Math.floor(
    (nextCost.reputation ?? 0) * hireCostMult * (1 - hireCostRed)
  );

  await getStateForUserId(request, userId);
  const company = await companyRepository.getCompanyByUserId(request, userId);
  if (!company) return reply.status(404).send({ error: 'company not found' });

  if ((company.euros_cents ?? 0) < costEurosCents) {
    return reply.status(402).send({ error: 'insufficient euros' });
  }
  if ((company.skill_points ?? 0) < costSkill) {
    return reply.status(402).send({ error: 'insufficient skill' });
  }
  if ((company.reputation_points ?? 0) < costReputation) {
    return reply.status(402).send({ error: 'insufficient reputation' });
  }

  const offices = await holdingOfficeRepository.getHoldingOfficesForCap(
    request,
    holding.id
  );
  const projectCapBonus = globalBonuses.employeeCapBonus ?? 0;
  const eventCapBonus = await getEventCapBonus(request, holding.id);
  const employeeCap = getEmployeeCap(offices, projectCapBonus + eventCapBonus);
  const employeeCount = await holdingEmployeesRepository.getTotalHoldingEmployeeCount(
    request,
    holding.id
  );
  if (employeeCount >= employeeCap) {
    return reply.status(402).send({ error: 'employee cap reached' });
  }

  const newEuros = (company.euros_cents ?? 0) - costEurosCents;
  const newSkill = (company.skill_points ?? 0) - costSkill;
  const newRep = (company.reputation_points ?? 0) - costReputation;

  await companyRepository.updateCompanyResources(
    request,
    userId,
    newEuros,
    newSkill,
    newRep,
    company.reputation_accumulator ?? 0,
    company.last_tick_at_ms
  );
  await holdingInvestmentRepository.addInvestment(
    request,
    holding.id,
    userId,
    costEurosCents,
    costSkill,
    costReputation
  );
  await companyRepository.addSpent(request, userId, costEurosCents, costSkill);
  await holdingEmployeesRepository.hireHoldingEmployee(
    request,
    holding.id,
    Number(employeeTypeId)
  );

  const state = await getStateForUserId(request, userId);
  return reply.code(201).send(state);
}

/** Liste projets holding. */
export async function listProjects(request, reply) {
  const { userId } = request.user;
  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const allProjects = await projectRepository.getAllProjects(request);
  const projects = allProjects.filter(
    (p) => !HOLDING_EXCLUDED_PROJECT_KEYS.has(p.key_name ?? '')
  );
  const hpRows = await holdingProjectRepository.getHoldingProjects(
    request,
    holding.id
  );
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    request,
    holding.id
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const holdingEmployees = await employeeRepository.getHoldingEmployeesWithTypes(
    request,
    holding.id
  );
  const researcherQty = (holdingEmployees ?? [])
    .filter((e) => (e.key_name ?? '') === 'researcher')
    .reduce((s, e) => s + (e.qty ?? 0), 0);
  const nowMs = Date.now();

  let inProgress = hpRows.find((r) => !r.completed);
  let hpByProjectId = Object.fromEntries(hpRows.map((r) => [r.project_id, r]));
  const projectSpeedMult = await getFloat(getDb(request), 'project_speed_multiplier', 1);
  const result = [];
  for (const p of projects) {
    const hp = hpByProjectId[p.id];
    const currentLevel = hp?.level ?? 0;
    const nextLevel = currentLevel + 1;
    const rawCost = getProjectCostForLevel(p, nextLevel);
    const effectiveCost = applyCostReduction(
      rawCost,
      globalBonuses.projectCostReduction ?? 0
    );
    const baseDuration = (p.key_name ?? '') === 'pensee_optimale'
      ? (p.duration_sec ?? 0)
      : (p.duration_sec ?? 0) * 2 ** (nextLevel - 1);
    const effectiveResearcherQty = (p.key_name ?? '') === 'pensee_optimale' ? 0 : researcherQty;
    const halveLevelForProject =
      (p.key_name ?? '') === 'pensee_optimale'
        ? 0 // Pensée optimale ne réduit pas sa propre durée côté holding
        : globalBonuses.projectDurationHalveLevel ?? 0;
    const effectiveDuration = getEffectiveDurationSec(
      baseDuration,
      effectiveResearcherQty,
      globalBonuses.projectDurationReduction ?? 0,
      halveLevelForProject,
      projectSpeedMult
    );

    let status = 'available';
    let remainingTimeSec = null;
    if (hp && !hp.completed) {
      const elapsed = (nowMs - (hp.started_at_ms ?? 0)) / 1000;
      if (elapsed >= effectiveDuration) {
        await holdingProjectRepository.completeHoldingProject(
          request,
          holding.id,
          p.id
        );
        const refreshed = await holdingProjectRepository.getHoldingProjects(
          request,
          holding.id
        );
        hpByProjectId = Object.fromEntries(refreshed.map((r) => [r.project_id, r]));
        inProgress = refreshed.find((r) => !r.completed);
        status = 'available';
      } else {
        status = 'in_progress';
        remainingTimeSec = Math.ceil(effectiveDuration - elapsed);
      }
    } else if (inProgress && (!hp || hp.completed)) {
      status = 'blocked';
    }

    result.push({
      id: p.id,
      key_name: p.key_name,
      name: p.name,
      description: p.description,
      level: hp && !hp.completed && status === 'available' ? currentLevel + 1 : currentLevel,
      cost_euros_cents: effectiveCost.euros_cents,
      cost_skill: effectiveCost.skill,
      cost_reputation: effectiveCost.reputation,
      duration_sec: Math.floor(effectiveDuration),
      bonus_type: p.bonus_type,
      bonus_value: p.bonus_value,
      status,
      remainingTimeSec,
    });
  }

  return reply.send({ projects: result });
}

/** Lancer projet holding. Paiement joueur → addInvestment + addSpent. */
export async function startProject(request, reply) {
  const { userId } = request.user;
  const { projectId } = request.body ?? {};
  if (!projectId) return reply.status(400).send({ error: 'projectId required' });

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const hpRows = await holdingProjectRepository.getHoldingProjects(
    request,
    holding.id
  );
  const inProgress = hpRows.find((r) => !r.completed);
  if (inProgress) {
    return reply.status(409).send({ error: 'a project is already in progress' });
  }

  const allProjects = await projectRepository.getAllProjects(request);
  const project = allProjects.find((p) => p.id === Number(projectId));
  if (!project) return reply.status(404).send({ error: 'project not found' });
  if (HOLDING_EXCLUDED_PROJECT_KEYS.has(project.key_name ?? '')) {
    return reply.status(403).send({ error: 'this project is not available for the holding' });
  }

  const hp = hpRows.find((r) => r.project_id === Number(projectId));
  const nextLevel = (hp?.level ?? 0) + 1;
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    request,
    holding.id
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const rawCost = getProjectCostForLevel(project, nextLevel);
  const effectiveCost = applyCostReduction(
    rawCost,
    globalBonuses.projectCostReduction ?? 0
  );

  await getStateForUserId(request, userId);
  const company = await companyRepository.getCompanyByUserId(request, userId);
  if (!company) return reply.status(404).send({ error: 'company not found' });

  if ((company.euros_cents ?? 0) < effectiveCost.euros_cents) {
    return reply.status(402).send({ error: 'insufficient euros' });
  }
  if ((company.skill_points ?? 0) < effectiveCost.skill) {
    return reply.status(402).send({ error: 'insufficient skill' });
  }
  if ((company.reputation_points ?? 0) < effectiveCost.reputation) {
    return reply.status(402).send({ error: 'insufficient reputation' });
  }

  const newEuros = (company.euros_cents ?? 0) - effectiveCost.euros_cents;
  const newSkill = (company.skill_points ?? 0) - effectiveCost.skill;
  const newRep = (company.reputation_points ?? 0) - effectiveCost.reputation;

  await companyRepository.updateCompanyResources(
    request,
    userId,
    newEuros,
    newSkill,
    newRep,
    company.reputation_accumulator ?? 0,
    company.last_tick_at_ms
  );
  await holdingInvestmentRepository.addInvestment(
    request,
    holding.id,
    userId,
    effectiveCost.euros_cents,
    effectiveCost.skill,
    effectiveCost.reputation
  );
  await companyRepository.addSpent(
    request,
    userId,
    effectiveCost.euros_cents,
    effectiveCost.skill
  );
  await holdingProjectRepository.startHoldingProject(
    request,
    holding.id,
    Number(projectId),
    userId,
    effectiveCost.euros_cents,
    effectiveCost.skill,
    effectiveCost.reputation
  );

  const state = await getStateForUserId(request, userId);
  return reply.code(201).send(state);
}

/** Annuler le projet en cours. Tout membre peut annuler. Les ressources et le score sont rendus à la personne qui a lancé le projet. */
export async function cancelProject(request, reply) {
  const { userId } = request.user;

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const inProgress = await holdingProjectRepository.getInProgressHoldingProject(
    request,
    holding.id
  );
  if (!inProgress) {
    return reply.status(404).send({ error: 'no project in progress' });
  }

  const starterId = inProgress.started_by_user_id;
  const costEurosCents = Number(inProgress.cost_euros_cents ?? 0);
  const costSkill = Number(inProgress.cost_skill ?? 0);
  const costReputation = Number(inProgress.cost_reputation ?? 0);
  const projectId = inProgress.project_id;

  if (starterId == null || (costEurosCents <= 0 && costSkill <= 0 && costReputation <= 0)) {
    await holdingProjectRepository.cancelHoldingProject(request, holding.id, projectId);
    return reply.send({ cancelled: true });
  }

  const company = await companyRepository.getCompanyByUserId(request, starterId);
  if (!company) {
    await holdingProjectRepository.cancelHoldingProject(request, holding.id, projectId);
    return reply.send({ cancelled: true });
  }

  const currentEurosCents = Number(company.euros_cents ?? 0);
  const currentSkill = Number(company.skill_points ?? 0);
  const currentRep = Number(company.reputation_points ?? 0);
  const newEuros = currentEurosCents + costEurosCents;
  const newSkill = currentSkill + costSkill;
  const newRep = currentRep + costReputation;

  await companyRepository.updateCompanyResources(
    request,
    starterId,
    Math.floor(newEuros),
    Math.floor(newSkill),
    Math.floor(newRep),
    Number(company.reputation_accumulator ?? 0),
    company.last_tick_at_ms
  );
  await holdingInvestmentRepository.subtractInvestment(
    request,
    holding.id,
    starterId,
    costEurosCents,
    costSkill,
    costReputation
  );
  await companyRepository.subtractSpent(
    request,
    starterId,
    costEurosCents,
    costSkill
  );
  await holdingProjectRepository.cancelHoldingProject(request, holding.id, projectId);

  return reply.send({ cancelled: true });
}

/** Compléter projet holding (tick manuel si elapsed). */
export async function completeProject(request, reply) {
  const { userId } = request.user;
  const { projectId } = request.body ?? {};
  if (!projectId) return reply.status(400).send({ error: 'projectId required' });

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const hp = await holdingProjectRepository.getHoldingProjectByProjectId(
    request,
    holding.id,
    Number(projectId)
  );
  if (!hp || hp.completed) {
    return reply.status(404).send({ error: 'no project in progress' });
  }

  const projects = await projectRepository.getAllProjects(request);
  const project = projects.find((p) => p.id === Number(projectId));
  if (!project) return reply.status(404).send({ error: 'project not found' });

  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    request,
    holding.id
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const holdingEmployees = await employeeRepository.getHoldingEmployeesWithTypes(
    request,
    holding.id
  );
  const researcherQty = (holdingEmployees ?? [])
    .filter((e) => (e.key_name ?? '') === 'researcher')
    .reduce((s, e) => s + (e.qty ?? 0), 0);
  const projectSpeedMult = await getFloat(getDb(request), 'project_speed_multiplier', 1);
  const nextLevel = (hp.level ?? 0) + 1;
  const baseDuration = (project.key_name ?? '') === 'pensee_optimale'
    ? (project.duration_sec ?? 0)
    : (project.duration_sec ?? 0) * 2 ** (nextLevel - 1);
  const effectiveResearcherQty = (project.key_name ?? '') === 'pensee_optimale' ? 0 : researcherQty;
  const effectiveDuration = getEffectiveDurationSec(
    baseDuration,
    effectiveResearcherQty,
    globalBonuses.projectDurationReduction ?? 0,
    globalBonuses.projectDurationHalveLevel ?? 0,
    projectSpeedMult
  );
  const elapsed = (Date.now() - (hp.started_at_ms ?? 0)) / 1000;

  if (elapsed < effectiveDuration) {
    return reply.status(409).send({
      error: 'project not finished',
      remainingTimeSec: Math.ceil(effectiveDuration - elapsed),
    });
  }

  await holdingProjectRepository.completeHoldingProject(
    request,
    holding.id,
    Number(projectId)
  );

  const state = await getStateForUserId(request, userId);
  return reply.send(state);
}

/** Liste bureaux holding. */
export async function listOffices(request, reply) {
  const { userId } = request.user;
  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const offices = await holdingOfficeRepository.getHoldingOffices(
    request,
    holding.id
  );
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    request,
    holding.id
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const eventCapBonus = await getEventCapBonus(request, holding.id);
  const officesForCap = await holdingOfficeRepository.getHoldingOfficesForCap(
    request,
    holding.id
  );
  const employeeCap = getEmployeeCap(
    officesForCap,
    (globalBonuses.employeeCapBonus ?? 0) + eventCapBonus
  );

  const list = [];
  for (const key of Object.keys(OFFICE_CONFIG)) {
    const cfg = OFFICE_CONFIG[key];
    const qty = offices[key] ?? 0;
    const nextCost = getNextOfficeCost(key, qty);
    const atMax = cfg.maxPurchases != null && qty >= cfg.maxPurchases;
    list.push({
      key,
      name: cfg.name,
      owned: qty,
      capIncrease: cfg.capIncrease ?? 0,
      effectDescription: cfg.effectDescription ?? null,
      maxPurchases: cfg.maxPurchases,
      nextCost: {
        euros_cents: nextCost.euros_cents,
        skill: nextCost.skill,
        reputation: nextCost.reputation,
      },
      canBuy: !atMax,
    });
  }

  return reply.send({ employeeCap, offices: list });
}

/** Acheter bureau holding. Paiement joueur → addInvestment + addSpent. */
export async function buyOffice(request, reply) {
  const { userId } = request.user;
  const { officeKey } = request.body ?? {};
  if (!officeKey || !OFFICE_CONFIG[officeKey]) {
    return reply.status(400).send({ error: 'invalid officeKey' });
  }

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const offices = await holdingOfficeRepository.getHoldingOffices(
    request,
    holding.id
  );
  const cfg = OFFICE_CONFIG[officeKey];
  const qty = offices[officeKey] ?? 0;
  if (cfg.maxPurchases != null && qty >= cfg.maxPurchases) {
    return reply.status(400).send({ error: 'max purchases reached' });
  }

  const nextCost = getNextOfficeCost(officeKey, qty);

  await getStateForUserId(request, userId);
  const company = await companyRepository.getCompanyByUserId(request, userId);
  if (!company) return reply.status(404).send({ error: 'company not found' });

  if ((company.euros_cents ?? 0) < nextCost.euros_cents) {
    return reply.status(402).send({ error: 'insufficient euros' });
  }
  if ((company.skill_points ?? 0) < nextCost.skill) {
    return reply.status(402).send({ error: 'insufficient skill' });
  }
  if ((company.reputation_points ?? 0) < nextCost.reputation) {
    return reply.status(402).send({ error: 'insufficient reputation' });
  }

  const newEuros = (company.euros_cents ?? 0) - nextCost.euros_cents;
  const newSkill = (company.skill_points ?? 0) - nextCost.skill;
  const newRep = (company.reputation_points ?? 0) - nextCost.reputation;

  await companyRepository.updateCompanyResources(
    request,
    userId,
    newEuros,
    newSkill,
    newRep,
    company.reputation_accumulator ?? 0,
    company.last_tick_at_ms
  );
  await holdingInvestmentRepository.addInvestment(
    request,
    holding.id,
    userId,
    nextCost.euros_cents ?? 0,
    nextCost.skill ?? 0,
    nextCost.reputation ?? 0
  );
  await companyRepository.addSpent(
    request,
    userId,
    nextCost.euros_cents ?? 0,
    nextCost.skill ?? 0
  );
  await holdingOfficeRepository.incrementHoldingOffice(
    request,
    holding.id,
    officeKey
  );

  const updatedOffices = await holdingOfficeRepository.getHoldingOfficesForCap(
    request,
    holding.id
  );
  const projectBonuses = await holdingProjectRepository.getCompletedHoldingProjectBonuses(
    request,
    holding.id
  );
  const globalBonuses = computeGlobalBonuses(projectBonuses, []);
  const eventCapBonus = await getEventCapBonus(request, holding.id);
  const employeeCap = getEmployeeCap(
    updatedOffices,
    (globalBonuses.employeeCapBonus ?? 0) + eventCapBonus
  );

  const state = await getStateForUserId(request, userId);
  return reply.code(201).send({
    ...state,
    holdingCompanyEmployeeCap: employeeCap,
  });
}
