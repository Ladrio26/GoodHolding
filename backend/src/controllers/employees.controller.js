import * as employeeRepository from '../repositories/employee.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import * as holdingRepository from '../repositories/holding.repository.js';
import * as holdingUpgradesRepository from '../repositories/holdingUpgrades.repository.js';
import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import { computeGlobalBonuses, mergeAllBonuses } from '../services/bonus.service.js';
import { computeHoldingBonuses } from '../services/holdingBonus.service.js';
import { getActiveCompany } from '../services/activeCompany.service.js';
import * as companiesOwnedRepository from '../repositories/companiesOwned.repository.js';
import { getStateForUserId } from './game.controller.js';
import {
  EMPLOYEE_CONFIG,
  getNextCost,
  getProductionPerHourWithBonuses,
} from '../config/employees.js';
import { getEmployeeCap } from '../config/offices.js';

export async function list(request, reply) {
  const { userId, activeCompanyId } = request.user ?? {};

  const projectBonuses = await projectRepository.getCompletedProjectBonuses(
    request,
    userId
  );
  const talentTreeBonuses = await talentNodeRepository.getCompanyTalentNodeBonuses(
    request,
    userId
  );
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

  const { companyId, company: activeCompany } = await getActiveCompany(
    request,
    userId,
    activeCompanyId
  );
  if (!activeCompany) return reply.status(404).send({ error: 'no_company' });

  let types = await employeeRepository.getAllEmployeeTypes(request);
  const projects = await projectRepository.getAllProjects(request);
  const companyProjects = await projectRepository.getCompanyProjects(request, userId);
  const chefDeProjetsProject = projects.find((p) => (p.key_name ?? '') === 'chef_de_projets');
  const chefDeProjetsLevel = chefDeProjetsProject
    ? (companyProjects.find((cp) => cp.project_id === chefDeProjetsProject.id)?.level ?? 0)
    : 0;
  if (chefDeProjetsLevel < 1) {
    types = types.filter((t) => (t.key_name ?? '') !== 'project_manager');
  }
  const firstCompany = await companiesOwnedRepository.getFirstByUserId(request, userId);
  const isMainCompany = firstCompany && Number(firstCompany.id) === Number(companyId);
  if (!isMainCompany) {
    types = types.filter((t) => (t.key_name ?? '') !== 'researcher');
  }

  const owned = await employeeRepository.getCompanyEmployees(request, companyId);
  const ownedByTypeId = Object.fromEntries(
    owned.map((r) => [r.employee_type_id, r.qty])
  );

  const offices = {
    small_offices: activeCompany.small_offices ?? 0,
    medium_offices: activeCompany.medium_offices ?? 0,
    large_offices: activeCompany.large_offices ?? 0,
    salle_pause_offices: activeCompany.salle_pause_offices ?? 0,
    cafeteria_offices: activeCompany.cafeteria_offices ?? 0,
    open_space_offices: activeCompany.open_space_offices ?? 0,
  };
  const employeeCap = getEmployeeCap(offices, mergedBonuses.employeeCapBonus ?? 0);
  const employeeCount = owned.reduce((sum, r) => sum + (r.qty ?? 0), 0);
  const projectManagerCap = 2 + (mergedBonuses.projectManagerCapBonus ?? 0);

  const qtyByKey = {};
  for (const t of types) {
    const k = t.key_name ?? '';
    if (k) qtyByKey[k] = ownedByTypeId[t.id] ?? 0;
  }

  const totalEmployeeCountForUser = await employeeRepository.getTotalEmployeeCountForUser(
    request,
    userId
  );
  const projectManagerQtyForUser = await employeeRepository.getEmployeeQtyByKeyForUser(
    request,
    userId,
    'project_manager'
  );

  const profitabilityMult = Number(activeCompany.profitability_multiplier ?? 1);
  const bonusOptions = {
    offices,
    projectManagerQty: projectManagerQtyForUser,
    totalEmployeesForUser: totalEmployeeCountForUser,
  };

  const list = types.map((t) => {
    const keyName = t.key_name ?? '';
    const cfg = EMPLOYEE_CONFIG[keyName];
    const qty = ownedByTypeId[t.id] ?? 0;
    const nextCost = cfg ? getNextCost(keyName, qty) : { euros_cents: 0, skill: 0, reputation: 0 };
    const hireMult = mergedBonuses.hireCostMultiplier ?? 1;
    const hireReduct = mergedBonuses.hireCostReduction ?? 0;
    const costEurosReduced = Math.floor(nextCost.euros_cents * hireMult * (1 - hireReduct));
    const costSkillReduced = Math.floor((nextCost.skill ?? 0) * hireMult * (1 - hireReduct));
    const costRepReduced = Math.floor((nextCost.reputation ?? 0) * hireMult * (1 - hireReduct));

    let production = { euros: 0, skill: 0, reputation: 0 };
    let productionPerHourRaw = null;
    let productionPerHourIfNextRaw = null;
    let baseProductionPerHour = null;
    if (cfg?.production) {
      productionPerHourRaw = getProductionPerHourWithBonuses(keyName, qtyByKey, mergedBonuses, bonusOptions);
      const qtyByKeyIfNext = { ...qtyByKey, [keyName]: qty + 1 };
      productionPerHourIfNextRaw = getProductionPerHourWithBonuses(
        keyName,
        qtyByKeyIfNext,
        mergedBonuses,
        bonusOptions
      );
      production = {
        euros: (productionPerHourRaw.euros * profitabilityMult) / 3600,
        skill: (productionPerHourRaw.skill * profitabilityMult) / 3600,
        reputation: (productionPerHourRaw.reputation * profitabilityMult) / 3600,
      };
      baseProductionPerHour = {
        euros: cfg.production.euros_per_hour ?? 0,
        skill: cfg.production.skill_per_hour ?? 0,
        reputation: cfg.production.reputation_per_hour ?? 0,
      };
    }

    return {
      id: t.id,
      key_name: keyName,
      name: t.name,
      hireCost: Math.floor(costEurosReduced / 100),
      hireCostEuros: Math.floor(nextCost.euros_cents / 100),
      hireCostSkill: costSkillReduced,
      hireCostReputation: costRepReduced,
      cost_evolution: cfg?.cost_evolution ?? null,
      prod_evolution: cfg?.prod_evolution ?? null,
      production: {
        euros: production.euros,
        skill: production.skill,
        reputation: production.reputation,
      },
      production_per_hour: productionPerHourRaw
        ? {
            euros: Math.round(productionPerHourRaw.euros * profitabilityMult),
            skill: Math.round(productionPerHourRaw.skill * profitabilityMult),
            reputation: Math.round(productionPerHourRaw.reputation * profitabilityMult),
          }
        : null,
      production_per_hour_if_next: productionPerHourIfNextRaw
        ? {
            euros: Math.round(productionPerHourIfNextRaw.euros * profitabilityMult),
            skill: Math.round(productionPerHourIfNextRaw.skill * profitabilityMult),
            reputation: Math.round(productionPerHourIfNextRaw.reputation * profitabilityMult),
          }
        : null,
      base_production_per_hour: baseProductionPerHour,
      ownedQty: qty,
      cap: keyName === 'project_manager' ? projectManagerCap : null,
    };
  });

  return { employeeCap, employeeCount, projectManagerCap, employees: list };
}

export async function hire(request, reply) {
  const { userId, activeCompanyId } = request.user ?? {};
  const { employeeTypeId } = request.body || {};
  if (!employeeTypeId) {
    return reply.status(400).send({ error: 'employeeTypeId required' });
  }

  await getStateForUserId(request, userId);

  const resources = await companyRepository.getCompanyByUserId(request, userId);
  if (!resources) {
    return reply.status(404).send({ error: 'company not found' });
  }

  const { companyId, company: activeCompany } = await getActiveCompany(
    request,
    userId,
    activeCompanyId
  );
  if (!activeCompany) return reply.status(404).send({ error: 'no_company' });

  const projectBonuses = await projectRepository.getCompletedProjectBonuses(
    request,
    userId
  );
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

  const offices = {
    small_offices: activeCompany.small_offices ?? 0,
    medium_offices: activeCompany.medium_offices ?? 0,
    large_offices: activeCompany.large_offices ?? 0,
    salle_pause_offices: activeCompany.salle_pause_offices ?? 0,
    cafeteria_offices: activeCompany.cafeteria_offices ?? 0,
    open_space_offices: activeCompany.open_space_offices ?? 0,
  };
  const employeeCount = await employeeRepository.getTotalEmployeeCount(request, companyId);
  const employeeCap = getEmployeeCap(offices, mergedBonuses.employeeCapBonus ?? 0);
  if (employeeCount >= employeeCap) {
    return reply.status(402).send({ error: 'employee cap reached' });
  }

  const types = await employeeRepository.getAllEmployeeTypes(request);
  const type = types.find((t) => t.id === employeeTypeId);
  if (!type) {
    return reply.status(404).send({ error: 'employee type not found' });
  }

  const keyName = type.key_name ?? '';
  const cfg = EMPLOYEE_CONFIG[keyName];
  if (!cfg) {
    return reply.status(400).send({ error: 'unknown employee type' });
  }
  const firstCompany = await companiesOwnedRepository.getFirstByUserId(request, userId);
  const isMainCompany = firstCompany && Number(firstCompany.id) === Number(companyId);
  if (keyName === 'researcher' && !isMainCompany) {
    return reply.status(403).send({
      error: 'researcher_main_company_only',
      message: 'Les chercheurs ne sont disponibles que sur l\'entreprise principale.',
    });
  }

  if (keyName === 'project_manager') {
    const projects = await projectRepository.getAllProjects(request);
    const companyProjects = await projectRepository.getCompanyProjects(request, userId);
    const chefDeProjetsProject = projects.find((p) => (p.key_name ?? '') === 'chef_de_projets');
    const chefDeProjetsLevel = chefDeProjetsProject
      ? (companyProjects.find((cp) => cp.project_id === chefDeProjetsProject.id)?.level ?? 0)
      : 0;
    if (chefDeProjetsLevel < 1) {
      return reply.status(403).send({
        error: 'project required',
        message: 'Le projet "Chef de projets" doit avoir au moins un niveau complété pour débloquer cet employé.',
      });
    }
  }

  const owned = await employeeRepository.getCompanyEmployees(request, companyId);
  const currentQty = owned.find((r) => r.employee_type_id === employeeTypeId)?.qty ?? 0;
  if (keyName === 'project_manager') {
    const projectManagerCap = 2 + (mergedBonuses.projectManagerCapBonus ?? 0);
    if (currentQty >= projectManagerCap) {
      return reply.status(402).send({ error: 'project manager cap reached' });
    }
  }
  const nextCost = getNextCost(keyName, currentQty);

  const hireMult = mergedBonuses.hireCostMultiplier ?? 1;
  const hireReduct = mergedBonuses.hireCostReduction ?? 0;
  const costEurosCents = Math.floor(nextCost.euros_cents * hireMult * (1 - hireReduct));
  const costSkill = Math.floor((nextCost.skill ?? 0) * hireMult * (1 - hireReduct));
  const costReputation = Math.floor((nextCost.reputation ?? 0) * hireMult * (1 - hireReduct));

  if ((resources.euros_cents ?? 0) < costEurosCents) {
    return reply.status(402).send({ error: 'insufficient euros' });
  }
  if ((resources.skill_points ?? 0) < costSkill) {
    return reply.status(402).send({ error: 'insufficient skill' });
  }
  if ((resources.reputation_points ?? 0) < costReputation) {
    return reply.status(402).send({ error: 'insufficient reputation' });
  }

  const newEurosCents = (resources.euros_cents ?? 0) - costEurosCents;
  const newSkill = (resources.skill_points ?? 0) - costSkill;
  const newReputation = (resources.reputation_points ?? 0) - costReputation;

  await companyRepository.updateCompanyResources(
    request,
    userId,
    newEurosCents,
    newSkill,
    newReputation,
    resources.reputation_accumulator ?? 0,
    resources.last_tick_at_ms
  );
  await companyRepository.addSpent(request, userId, costEurosCents, costSkill);
  await employeeRepository.hireEmployee(request, companyId, employeeTypeId);

  const state = await getStateForUserId(request, userId, activeCompanyId);
  return reply.send(state);
}
