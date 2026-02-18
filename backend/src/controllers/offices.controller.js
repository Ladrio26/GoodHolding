import * as companyRepository from '../repositories/company.repository.js';
import * as companiesOwnedRepository from '../repositories/companiesOwned.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as talentRepository from '../repositories/talent.repository.js';
import * as holdingRepository from '../repositories/holding.repository.js';
import * as holdingUpgradesRepository from '../repositories/holdingUpgrades.repository.js';
import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import { computeGlobalBonuses, mergeAllBonuses } from '../services/bonus.service.js';
import { computeHoldingBonuses } from '../services/holdingBonus.service.js';
import { getActiveCompany } from '../services/activeCompany.service.js';
import {
  OFFICE_CONFIG,
  getNextOfficeCost,
  getEmployeeCap,
} from '../config/offices.js';

function getMergedBonuses(server, userId) {
  return (async () => {
    const projectBonuses = await projectRepository.getCompletedProjectBonuses(server, userId);
    const talentBonuses = await talentRepository.getCompanyTalentBonuses(server, userId);
    const globalBonuses = computeGlobalBonuses(projectBonuses, talentBonuses);
    let holdingBonuses = null;
    const userHolding = await holdingRepository.getUserHolding(server, userId);
    if (userHolding) {
      const holdingUpgrades = await holdingUpgradesRepository.getHoldingUpgradesWithDetails(
        server,
        userHolding.id
      );
      const eventBonuses = await holdingEventRepository.getEventBonuses(server, userHolding.id);
      holdingBonuses = computeHoldingBonuses(holdingUpgrades, eventBonuses);
    }
    return mergeAllBonuses(globalBonuses, holdingBonuses);
  })();
}

export async function list(request, reply) {
  const { userId, activeCompanyId } = request.user ?? {};

  const resources = await companyRepository.getCompanyByUserId(request, userId);
  if (!resources) return reply.status(404).send({ error: 'company not found' });

  const { companyId, company: activeCompany } = await getActiveCompany(
    request,
    userId,
    activeCompanyId
  );
  if (!activeCompany) return reply.status(404).send({ error: 'no_company' });

  const mergedBonuses = await getMergedBonuses(request, userId);
  const offices = {
    small_offices: activeCompany.small_offices ?? 0,
    medium_offices: activeCompany.medium_offices ?? 0,
    large_offices: activeCompany.large_offices ?? 0,
    salle_pause_offices: activeCompany.salle_pause_offices ?? 0,
    cafeteria_offices: activeCompany.cafeteria_offices ?? 0,
    open_space_offices: activeCompany.open_space_offices ?? 0,
  };

  const employeeCap = getEmployeeCap(offices, mergedBonuses.employeeCapBonus ?? 0);
  const list = [];

  for (const key of Object.keys(OFFICE_CONFIG)) {
    const cfg = OFFICE_CONFIG[key];
    const col = `${key}_offices`;
    const qty = offices[col] ?? 0;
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

  return reply.send({
    employeeCap,
    offices: list,
  });
}

export async function buy(request, reply) {
  const { userId, activeCompanyId } = request.user ?? {};
  const { officeKey } = request.body || {};
  if (!officeKey || !OFFICE_CONFIG[officeKey]) {
    return reply.status(400).send({ error: 'invalid officeKey' });
  }

  const resources = await companyRepository.getCompanyByUserId(request, userId);
  if (!resources) return reply.status(404).send({ error: 'company not found' });

  const { companyId, company: activeCompany } = await getActiveCompany(
    request,
    userId,
    activeCompanyId
  );
  if (!activeCompany) return reply.status(404).send({ error: 'no_company' });

  const cfg = OFFICE_CONFIG[officeKey];
  const col = `${officeKey}_offices`;
  const qty = activeCompany[col] ?? 0;
  if (cfg.maxPurchases != null && qty >= cfg.maxPurchases) {
    return reply.status(400).send({ error: 'max purchases reached' });
  }

  const nextCost = getNextOfficeCost(officeKey, qty);
  if ((resources.euros_cents ?? 0) < nextCost.euros_cents) {
    return reply.status(402).send({ error: 'insufficient euros' });
  }
  if ((resources.skill_points ?? 0) < nextCost.skill) {
    return reply.status(402).send({ error: 'insufficient skill' });
  }
  if ((resources.reputation_points ?? 0) < nextCost.reputation) {
    return reply.status(402).send({ error: 'insufficient reputation' });
  }

  const newEuros = (resources.euros_cents ?? 0) - nextCost.euros_cents;
  const newSkill = (resources.skill_points ?? 0) - nextCost.skill;
  const newRep = (resources.reputation_points ?? 0) - nextCost.reputation;

  await companyRepository.updateCompanyResources(
    request,
    userId,
    newEuros,
    newSkill,
    newRep,
    resources.reputation_accumulator ?? 0,
    resources.last_tick_at_ms
  );
  await companyRepository.addSpent(
    request,
    userId,
    nextCost.euros_cents ?? 0,
    nextCost.skill ?? 0
  );
  await companiesOwnedRepository.incrementOffice(request, companyId, officeKey);

  const updatedCompany = await companiesOwnedRepository.getById(request, companyId);
  const mergedBonuses = await getMergedBonuses(request, userId);
  const updatedOffices = {
    small_offices: updatedCompany?.small_offices ?? 0,
    medium_offices: updatedCompany?.medium_offices ?? 0,
    large_offices: updatedCompany?.large_offices ?? 0,
    salle_pause_offices: updatedCompany?.salle_pause_offices ?? 0,
    cafeteria_offices: updatedCompany?.cafeteria_offices ?? 0,
    open_space_offices: updatedCompany?.open_space_offices ?? 0,
  };
  return reply.send({
    employeeCap: getEmployeeCap(updatedOffices, mergedBonuses.employeeCapBonus ?? 0),
    offices: updatedOffices,
  });
}
