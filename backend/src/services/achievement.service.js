import * as achievementRepository from '../repositories/achievement.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as companiesOwnedRepository from '../repositories/companiesOwned.repository.js';
import * as employeeRepository from '../repositories/employee.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as holdingRepository from '../repositories/holding.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import * as rankingRepository from '../repositories/ranking.repository.js';
import * as holdingChatRepository from '../repositories/holdingChat.repository.js';
import * as holdingInfrastructureRepository from '../repositories/holdingInfrastructure.repository.js';

/**
 * Vérifie les achievements et attribue les récompenses.
 * À appeler après mise à jour des ressources (getStateForUserId).
 * @param {object} [opts] - options: { eventActive: boolean } pour holding_chat_during_event
 */
export async function checkAchievements(fastify, userId, state, opts = {}) {
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return;

  const unlockedIds = new Set(
    await achievementRepository.getCompanyAchievementIds(fastify, userId)
  );
  const pendingIds = new Set(
    await achievementRepository.getCompanyPendingAchievementIds(fastify, userId)
  );
  const achievements = await achievementRepository.getAllAchievements(fastify);

  const employeeCount = await employeeRepository.getTotalEmployeeCountForUser(
    fastify,
    userId
  );
  const productionPerSec = state?.production?.eurosPerSec ?? 0;
  const skillPerSec = state?.production?.skillPerSec ?? 0;
  const totalSpins = company.total_spins ?? 0;
  const companyProjects = await projectRepository.getCompanyProjects(
    fastify,
    userId
  );
  const projectStarted = companyProjects.length > 0;
  const userHolding = await holdingRepository.getUserHolding(fastify, userId);
  const holdingJoined = userHolding != null;
  const companyTalentNodeIds = await talentNodeRepository.getCompanyTalentNodeIds(
    fastify,
    userId
  );
  const talentCount = companyTalentNodeIds.length;
  const talentKeyNames = await talentNodeRepository.getCompanyTalentNodeKeyNames(
    fastify,
    userId
  );

  const marketingQty = await employeeRepository.getEmployeeQtyByKeyForUser(
    fastify,
    userId,
    'marketing'
  );

  const userRank = await rankingRepository.getRankByUserId(fastify, userId);

  const companiesOwned = await companiesOwnedRepository.getByUserId(fastify, userId);
  const companyCount = companiesOwned.length;

  const projectsCompletedCount = await projectRepository.getTotalCompletedProjectLevels(
    fastify,
    userId
  );
  const chefDeProjetsLevel = await projectRepository.getChefDeProjetsProjectLevel(
    fastify,
    userId
  );

  let holdingMemberDays = 0;
  let holdingTalentsCount = 0;
  let holdingEffetReseauPercent = 0;
  let holdingChatMessagesCount = 0;
  let holdingBoughtChair = false;
  if (userHolding) {
    if (userHolding.joined_at) {
      const joinedMs = new Date(userHolding.joined_at).getTime();
      holdingMemberDays = Math.floor((Date.now() - joinedMs) / (24 * 3600 * 1000));
    }
    const allNodes = await talentNodeRepository.getAllTalentNodes(fastify);
    const holdingNodeIds = new Set(
      (allNodes ?? []).filter((n) => (n.branch ?? '') === 'holding').map((n) => n.id)
    );
    holdingTalentsCount = (companyTalentNodeIds ?? []).filter((id) =>
      holdingNodeIds.has(id)
    ).length;
    const holdingTalentsRows = await talentNodeRepository.getHoldingMembersHoldingTalentKeys(
      fastify,
      userHolding.id
    );
    holdingEffetReseauPercent = 0.02 * (holdingTalentsRows?.length ?? 0);
    holdingChatMessagesCount = await holdingChatRepository.getMessageCountByUserInHolding(
      fastify,
      userId,
      userHolding.id
    );
    const purchases = await holdingInfrastructureRepository.getPurchaseCounts(
      fastify,
      userHolding.id
    );
    holdingBoughtChair = (purchases?.office_chair ?? 0) >= 1;
  }

  let companiesWith50Employees = 0;
  for (const co of companiesOwned ?? []) {
    const count = await employeeRepository.getTotalEmployeeCount(
      fastify,
      co.id
    );
    if (count >= 50) companiesWith50Employees++;
  }

  const allNodes = await talentNodeRepository.getAllTalentNodes(fastify);
  const branchToNodeIds = {};
  for (const n of allNodes ?? []) {
    const b = n.branch ?? 'other';
    if (!branchToNodeIds[b]) branchToNodeIds[b] = [];
    branchToNodeIds[b].push(n.id);
  }
  const userNodeIdSet = new Set(companyTalentNodeIds ?? []);
  let talentBranchComplete = false;
  for (const nodeIds of Object.values(branchToNodeIds)) {
    if (nodeIds.length === 0) continue;
    if (nodeIds.every((id) => userNodeIdSet.has(id))) {
      talentBranchComplete = true;
      break;
    }
  }

  const hasVisionLongTerme = talentKeyNames.includes('holding_vision_long_terme');
  const eventActive = opts.eventActive === true;

  for (const a of achievements) {
    if (unlockedIds.has(a.id)) continue;

    let satisfied = false;
    switch (a.condition_type) {
      case 'employee_count':
        satisfied = employeeCount >= (a.condition_value ?? 0);
        break;
      case 'production_per_sec':
        satisfied = productionPerSec >= (a.condition_value ?? 0);
        break;
      case 'project_started':
        satisfied = projectStarted && (a.condition_value ?? 1) <= 1;
        break;
      case 'holding_joined':
        satisfied = holdingJoined;
        break;
      case 'talent_bought':
        satisfied = talentCount >= (a.condition_value ?? 0);
        break;
      case 'skill_production_per_sec':
        satisfied = skillPerSec >= (a.condition_value ?? 0);
        break;
      case 'employee_marketing':
        satisfied = marketingQty >= (a.condition_value ?? 0);
        break;
      case 'wheel_spins':
        satisfied = totalSpins >= (a.condition_value ?? 0);
        break;
      case 'ranking_top':
        satisfied =
          userRank != null && userRank <= (a.condition_value ?? 1);
        break;
      case 'company_count':
        satisfied = companyCount >= (a.condition_value ?? 0);
        break;
      case 'projects_completed_count':
        satisfied = projectsCompletedCount >= (a.condition_value ?? 0);
        break;
      case 'project_chef_de_projets_level':
        satisfied = chefDeProjetsLevel >= (a.condition_value ?? 0);
        break;
      case 'holding_member_days':
        satisfied = holdingMemberDays >= (a.condition_value ?? 0);
        break;
      case 'holding_talents_count':
        satisfied = holdingTalentsCount >= (a.condition_value ?? 0);
        break;
      case 'talent_holding_vision':
        satisfied = hasVisionLongTerme;
        break;
      case 'holding_effet_reseau_percent':
        satisfied = holdingEffetReseauPercent >= (a.condition_value ?? 0);
        break;
      case 'holding_chat_messages':
        satisfied = holdingChatMessagesCount >= (a.condition_value ?? 0);
        break;
      case 'holding_chat_during_event':
        satisfied = eventActive;
        break;
      case 'holding_bought_chair':
        satisfied = holdingBoughtChair;
        break;
      case 'companies_with_50_employees':
        satisfied = companiesWith50Employees >= (a.condition_value ?? 0);
        break;
      case 'talent_branch_complete':
        satisfied = talentBranchComplete;
        break;
      default:
        break;
    }

    if (!satisfied) continue;

    if (!pendingIds.has(a.id)) {
      await achievementRepository.insertPendingAchievement(fastify, userId, a.id);
      pendingIds.add(a.id);
    }
  }
}

/**
 * Récupère la récompense d'un objectif terminé (en attente). Vérifie que l'objectif est bien en pending, puis donne les récompenses et marque comme débloqué.
 */
export async function claimAchievement(fastify, userId, achievementId) {
  const pendingIds = await achievementRepository.getCompanyPendingAchievementIds(fastify, userId);
  if (!pendingIds.includes(Number(achievementId))) {
    return { ok: false, error: 'not_pending' };
  }

  const achievements = await achievementRepository.getAllAchievements(fastify);
  const a = achievements.find((x) => x.id === Number(achievementId));
  if (!a) return { ok: false, error: 'achievement_not_found' };

  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return { ok: false, error: 'company_not_found' };

  const eurosCents = (company.euros_cents ?? 0) + Number(a.reward_euros_cents ?? 0);
  const skillPoints = (company.skill_points ?? 0) + Number(a.reward_skill ?? 0);
  const reputationPoints = (company.reputation_points ?? 0) + Number(a.reward_reputation ?? 0);
  const tickets = (company.tickets ?? 0) + Number(a.reward_tickets ?? 0);
  const talentPoints = (company.talent_points ?? 0) + Number(a.reward_talent_points ?? 0);

  await companyRepository.updateCompanyAllResources(
    fastify,
    userId,
    eurosCents,
    skillPoints,
    reputationPoints,
    tickets
  );
  if (Number(a.reward_talent_points ?? 0) !== 0) {
    await companyRepository.updateCompanyTalentPoints(fastify, userId, talentPoints);
  }

  await achievementRepository.grantAchievement(fastify, userId, a.id);
  await achievementRepository.deletePendingAchievement(fastify, userId, a.id);

  return { ok: true };
}
