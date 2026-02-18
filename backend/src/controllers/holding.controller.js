import * as holdingRepository from '../repositories/holding.repository.js';
import * as holdingUpgradesRepository from '../repositories/holdingUpgrades.repository.js';
import * as holdingInvestmentRepository from '../repositories/holdingInvestment.repository.js';
import * as holdingInfrastructureRepository from '../repositories/holdingInfrastructure.repository.js';
import * as holdingChatRepository from '../repositories/holdingChat.repository.js';
import * as holdingEventRepository from '../repositories/holdingEvent.repository.js';
import * as holdingRoleRepository from '../repositories/holdingRole.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import {
  getPermissionsForUser,
  canAccessAdmin,
} from '../services/holdingPermissions.service.js';
import { getProductionEurosPerSecForUser, getStateForUserId } from './game.controller.js';
import { checkAchievements } from '../services/achievement.service.js';
import {
  tickEventIfNeeded,
  getIndividualRewardPreview,
  getHoldingRewardDescriptions,
} from '../services/holdingEvent.service.js';

export async function create(request, reply) {
  const { userId } = request.user;
  const { name } = request.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return reply.status(400).send({ error: 'name required' });
  }

  const existing = await holdingRepository.getUserHolding(request, userId);
  if (existing) {
    return reply.status(409).send({ error: 'already in a holding' });
  }

  try {
    const holdingId = await holdingRepository.createHolding(
      request,
      userId,
      name.trim()
    );
    const holding = await holdingRepository.getUserHolding(request, userId);
    const members = await holdingRepository.getHoldingMembers(
      request,
      holdingId
    );
    return reply.code(201).send({
      holding: {
        id: holding.id,
        name: holding.name,
        owner_user_id: holding.owner_user_id,
        treasury_euros_cents: holding.treasury_euros_cents ?? 0,
        created_at: holding.created_at,
      },
      members: members.map((m) => ({
        user_id: m.user_id,
        pseudo: m.pseudo ?? null,
        role: m.role,
        contribution_percent: m.contribution_percent ?? 0,
      })),
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return reply.status(409).send({ error: 'holding name already taken' });
    }
    throw err;
  }
}

export async function join(request, reply) {
  const { userId } = request.user;
  const { holdingId, holdingName } = request.body || {};
  if (!holdingId && !holdingName) {
    return reply.status(400).send({ error: 'holdingId or holdingName required' });
  }

  const existing = await holdingRepository.getUserHolding(request, userId);
  if (existing) {
    return reply.status(409).send({ error: 'already in a holding' });
  }

  let targetHoldingId = holdingId ?? null;
  if (!targetHoldingId && holdingName) {
    const byName = await holdingRepository.findHoldingByName(
      request,
      String(holdingName).trim()
    );
    if (!byName) {
      return reply.status(404).send({ error: 'holding not found' });
    }
    targetHoldingId = byName.id;
  }

  await holdingRepository.createJoinRequest(request, userId, targetHoldingId);

  return reply.code(201).send({ requested: true });
}

/** Charge holding + membres + rôles + permissions pour l'utilisateur courant. */
async function loadHoldingWithPermissions(server, userId) {
  const holding = await holdingRepository.getUserHolding(server, userId);
  if (!holding) return null;
  const members = await holdingRepository.getHoldingMembers(server, holding.id);
  const roles = await holdingRoleRepository.getRolesByHolding(server, holding.id);
  const permissions = getPermissionsForUser(
    server,
    holding.id,
    userId,
    holding,
    members,
    roles
  );
  return { holding, members, roles, permissions };
}

export async function leave(request, reply) {
  const { userId } = request.user;

  const existing = await holdingRepository.getUserHolding(request, userId);
  if (!existing) {
    return reply.status(404).send({ error: 'not in a holding' });
  }

  const holdingId = existing.id;
  const isOwner = Number(existing.owner_user_id) === Number(userId);

  if (isOwner) {
    const members = await holdingRepository.getHoldingMembers(
      request,
      holdingId
    );
    const brasDroitRoleId = await holdingRoleRepository.getBrasDroitRoleId(
      request,
      holdingId
    );
    const brasDroitMember = members.find(
      (m) => m.role !== 'owner' && Number(m.role_id) === Number(brasDroitRoleId)
    );
    if (brasDroitMember) {
      await holdingRepository.setOwner(
        request,
        holdingId,
        brasDroitMember.user_id
      );
    }
  }

  await holdingRepository.setMemberLeft(request, userId);

  const remaining = await holdingRepository.getHoldingMemberCount(
    request,
    holdingId
  );
  let holdingDeleted = false;
  if (remaining === 0) {
    const totalInv = await holdingInvestmentRepository.getTotalHoldingInvestmentValue(
      request,
      holdingId
    );
    if (totalInv <= 0) {
      await holdingRepository.deleteHolding(request, holdingId);
      holdingDeleted = true;
    }
  }

  return reply.send({ left: true, holding_deleted: holdingDeleted });
}

export async function me(request, reply) {
  const { userId } = request.user;

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) {
    return reply.send({ holding: null, my_role: null, members: [], permissions: null, can_access_admin: false });
  }

  const members = await holdingRepository.getHoldingMembers(
    request,
    holding.id
  );
  const roles = await holdingRoleRepository.getRolesByHolding(
    request,
    holding.id
  );
  const permissions = getPermissionsForUser(
    request,
    holding.id,
    userId,
    holding,
    members,
    roles
  );
  const can_access_admin = canAccessAdmin(permissions);

  let gainsEurosPerHour = 0;
  const membersWithContrib = await Promise.all(
    members.map(async (m) => {
      const eurosPerSec = await getProductionEurosPerSecForUser(request, m.user_id);
      const contrib = (m.contribution_percent ?? 0) / 100;
      const contributionEurosPerHour = eurosPerSec * contrib * 3600;
      gainsEurosPerHour += contributionEurosPerHour;
      return {
        ...m,
        contribution_euros_per_hour: contributionEurosPerHour,
      };
    })
  );

  // Classement : propriétaire en premier, puis par contribution €/h décroissante
  membersWithContrib.sort((a, b) => {
    if (a.role === 'owner' && b.role !== 'owner') return -1;
    if (a.role !== 'owner' && b.role === 'owner') return 1;
    return (b.contribution_euros_per_hour ?? 0) - (a.contribution_euros_per_hour ?? 0);
  });

  // Spawn quotidien à 18h Paris uniquement (plus de spawn aléatoire au chargement)
  let event = await holdingEventRepository.getVisibleEventForHolding(
    request,
    holding.id,
    Date.now()
  );
  if (event) {
    event = await tickEventIfNeeded(request, event);
  }
  let eventData = null;
  if (event && event.visible_until_ms > Date.now()) {
    const contributions = await holdingEventRepository.getEventContributions(
      request,
      event.id
    );
    const totalEuros = contributions.reduce((s, c) => s + (c.euros_cents ?? 0), 0);
    const totalSkill = contributions.reduce((s, c) => s + (c.skill ?? 0), 0);
    const totalRep = contributions.reduce((s, c) => s + (c.reputation ?? 0), 0);
    eventData = {
      id: event.id,
      name: event.name,
      difficulty: event.difficulty,
      startAtMs: event.start_at_ms,
      endAtMs: event.end_at_ms,
      visibleUntilMs: event.visible_until_ms,
      active: !!event.active,
      completed: !!event.completed,
      success: !!event.success,
      targetEuros: event.target_euros ?? 0,
      targetSkill: event.target_skill ?? 0,
      targetReputation: event.target_reputation ?? 0,
      contributedEuros: totalEuros,
      contributedSkill: totalSkill,
      contributedReputation: totalRep,
      remainingEuros: Math.max(0, (event.target_euros ?? 0) - totalEuros),
      remainingSkill: Math.max(0, (event.target_skill ?? 0) - totalSkill),
      remainingReputation: Math.max(0, (event.target_reputation ?? 0) - totalRep),
      contributions: contributions.map((c) => ({
        userId: c.user_id,
        pseudo: c.pseudo ?? null,
        eurosCents: c.euros_cents ?? 0,
        skill: c.skill ?? 0,
        reputation: c.reputation ?? 0,
      })),
    };
    if (event.active && !event.completed) {
      const state = await getStateForUserId(request, userId);
      const prod = state?.production ?? {};
      const memberTalentKeys = await talentNodeRepository.getCompanyTalentNodeKeyNames(
        request,
        userId
      );
      const hasEvenementiel = memberTalentKeys.includes('holding_evenementiel');
      eventData.rewardsIfSuccess = {
        individual: getIndividualRewardPreview(event.difficulty, prod, hasEvenementiel),
        holdingDescriptions: getHoldingRewardDescriptions(event.difficulty),
      };
    }
  }

  const eventBonuses = await holdingEventRepository.getEventBonuses(
    request,
    holding.id
  );

  return reply.send({
    holding: {
      id: holding.id,
      name: holding.name,
      owner_user_id: holding.owner_user_id,
      treasury_euros_cents: holding.treasury_euros_cents ?? 0,
      gains_euros_per_hour: Math.round(gainsEurosPerHour),
      contribution_percent: holding.contribution_percent ?? 0,
      created_at: holding.created_at,
      role: holding.role,
      my_role: holding.my_role ?? holding.role,
      event_bonuses: eventBonuses.map((b) => ({
        bonus_type: b.bonus_type,
        value: Number(b.value) ?? 0,
      })),
    },
    my_role: holding.my_role ?? holding.role,
    permissions: permissions ? {
      can_manage_join_requests: permissions.can_manage_join_requests,
      can_buy_upgrades: permissions.can_buy_upgrades,
      can_exclude_member: permissions.can_exclude_member,
      can_change_roles: permissions.can_change_roles,
      can_create_roles: permissions.can_create_roles,
      is_owner: permissions.is_owner,
    } : null,
    can_access_admin: can_access_admin,
    event: eventData,
    members: membersWithContrib.map((m) => ({
      user_id: m.user_id,
      pseudo: m.pseudo ?? null,
      role: m.role,
      role_id: m.role_id ?? null,
      role_name: m.role === 'owner' ? null : (m.role_name ?? 'member'),
      contribution_percent: m.contribution_percent ?? 0,
    })),
  });
}

export async function contribution(request, reply) {
  const { userId } = request.user;
  const { percent } = request.body ?? {};
  const num = Number(percent);
  if (Number.isNaN(num) || num < 0 || num > 50) {
    return reply.status(400).send({ error: 'percent must be between 0 and 50' });
  }

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) {
    return reply.status(404).send({ error: 'not in a holding' });
  }

  await holdingRepository.updateContributionPercent(
    request,
    userId,
    Math.floor(num)
  );
  return reply.send({ contributionPercent: Math.floor(num) });
}

export async function listUpgrades(request, reply) {
  const { userId } = request.user;

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) {
    return reply.status(404).send({ error: 'not in a holding' });
  }

  const upgrades = await holdingUpgradesRepository.getAllUpgrades(request);
  const purchased = await holdingUpgradesRepository.getHoldingUpgrades(
    request,
    holding.id
  );
  const levelByUpgradeId = Object.fromEntries(
    purchased.map((p) => [p.upgrade_id, p.level])
  );

  return reply.send(
    upgrades.map((u) => {
      const level = levelByUpgradeId[u.id] ?? 0;
      const nextCost = holdingUpgradesRepository.getUpgradeNextCost(
        u.base_cost_cents,
        level
      );
      return {
        id: u.id,
        key_name: u.key_name,
        name: u.name,
        base_cost_cents: u.base_cost_cents,
        bonus_type: u.bonus_type,
        bonus_value: u.bonus_value,
        level,
        nextCost,
      };
    })
  );
}

export async function buyUpgrade(request, reply) {
  const { userId } = request.user;
  const { upgradeId } = request.body ?? {};
  if (!upgradeId) {
    return reply.status(400).send({ error: 'upgradeId required' });
  }

  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) {
    return reply.status(404).send({ error: 'not in a holding' });
  }
  const { holding, permissions } = data;
  if (!permissions.can_buy_upgrades) {
    return reply.status(403).send({ error: 'no permission to buy upgrades' });
  }

  const upgrades = await holdingUpgradesRepository.getAllUpgrades(request);
  const upgrade = upgrades.find((u) => u.id === upgradeId);
  if (!upgrade) {
    return reply.status(404).send({ error: 'upgrade not found' });
  }

  const purchased = await holdingUpgradesRepository.getHoldingUpgrades(
    request,
    holding.id
  );
  const current = purchased.find((p) => p.upgrade_id === upgradeId);
  const level = current?.level ?? 0;
  const cost = holdingUpgradesRepository.getUpgradeNextCost(
    upgrade.base_cost_cents,
    level
  );

  const treasury = await holdingRepository.getHoldingTreasury(
    request,
    holding.id
  );
  if (treasury < cost) {
    return reply.status(402).send({ error: 'insufficient treasury' });
  }

  await holdingRepository.subtractFromHoldingTreasury(
    request,
    holding.id,
    cost
  );
  await holdingUpgradesRepository.buyUpgrade(
    request,
    holding.id,
    upgradeId
  );

  return reply.code(201).send({ bought: true });
}

export async function rename(request, reply) {
  const { userId } = request.user;
  const { name } = request.body ?? {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return reply.status(400).send({ error: 'name required' });
  }

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) {
    return reply.status(404).send({ error: 'not in a holding' });
  }
  if (holding.role !== 'owner') {
    return reply.status(403).send({ error: 'owner only' });
  }

  try {
    await holdingRepository.updateHoldingName(
      request,
      holding.id,
      name.trim()
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return reply.status(409).send({ error: 'holding name already taken' });
    }
    throw err;
  }

  const updated = await holdingRepository.getUserHolding(request, userId);
  return reply.send({
    holding: {
      id: updated.id,
      name: updated.name,
      owner_user_id: updated.owner_user_id,
      treasury_euros_cents: updated.treasury_euros_cents ?? 0,
      contribution_percent: updated.contribution_percent ?? 0,
      created_at: updated.created_at,
      role: updated.role,
    },
  });
}

/** Liste des infrastructures holding achetables, avec quantités achetées pour la holding du user. */
export async function listInfrastructures(request, reply) {
  const { userId } = request.user;
  const holding = await holdingRepository.getUserHolding(request, userId);
  const rows = await holdingInfrastructureRepository.getAll(request);
  const counts = holding
    ? await holdingInfrastructureRepository.getPurchaseCounts(request, holding.id)
    : {};
  return reply.send({
    infrastructures: rows.map((r) => ({
      id: r.id,
      keyName: r.key_name,
      name: r.name,
      costEurosCents: r.cost_euros_cents,
      costEuros: Number(r.cost_euros_cents ?? 0) / 100,
      costSkill: Number(r.cost_skill ?? 0),
      quantity: counts[r.key_name] ?? 0,
    })),
  });
}

/** Achat infrastructure holding — euros et/ou compétences déduits du joueur, investissement sink. */
export async function buyInfrastructure(request, reply) {
  const { userId } = request.user;
  const { keyName = 'office_chair' } = request.body ?? {};

  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) {
    return reply.status(404).send({ error: 'not in a holding' });
  }

  // Les membres qui ont plus de parts que la moyenne (100/nb membres) ne peuvent pas acheter d'infrastructure
  const memberCount = await holdingRepository.getHoldingMemberCount(request, holding.id);
  const totalValue = await holdingInvestmentRepository.getTotalHoldingInvestmentValue(
    request,
    holding.id
  );
  const averageShare = memberCount > 0 ? 100 / memberCount : 100;
  if (totalValue > 0) {
    const userInv = await holdingInvestmentRepository.getUserInvestment(
      request,
      holding.id,
      userId
    );
    const userValue = userInv?.value ?? 0;
    const sharePercent = (userValue / totalValue) * 100;
    if (sharePercent > averageShare) {
      return reply.status(403).send({
        error: 'parts_above_average',
        message: 'Vous avez plus de parts que la moyenne ; les achats d\'infrastructure sont réservés aux membres sous la moyenne.',
      });
    }
  }

  const infra = await holdingInfrastructureRepository.getByKeyName(
    request,
    String(keyName)
  );
  if (!infra) {
    return reply.status(404).send({ error: 'infrastructure not found' });
  }
  const costCents = Number(infra.cost_euros_cents ?? 0);
  const costSkill = Number(infra.cost_skill ?? 0);
  if (costCents <= 0 && costSkill <= 0) {
    return reply.status(400).send({ error: 'invalid cost' });
  }

  await getStateForUserId(request, userId);
  const company = await companyRepository.getCompanyByUserId(request, userId);
  const eurosCents = Number(company?.euros_cents ?? 0);
  const skillPoints = Number(company?.skill_points ?? 0);
  if (eurosCents < costCents) {
    return reply.status(402).send({
      error: 'insufficient euros',
      required: costCents / 100,
      current: eurosCents / 100,
    });
  }
  if (skillPoints < costSkill) {
    return reply.status(402).send({
      error: 'insufficient_skill',
      required: costSkill,
      current: skillPoints,
    });
  }

  const newEuros = eurosCents - costCents;
  const newSkill = skillPoints - costSkill;
  await companyRepository.updateCompanyEurosAndSkill(request, userId, newEuros, newSkill);
  await holdingInfrastructureRepository.incrementPurchase(
    request,
    holding.id,
    String(infra.key_name)
  );
  await holdingInvestmentRepository.addInvestment(
    request,
    holding.id,
    userId,
    costCents,
    costSkill,
    0
  );
  await companyRepository.addSpent(request, userId, costCents, costSkill);

  const state = await getStateForUserId(request, userId);
  if (state) await checkAchievements(request, userId, state);

  return reply.code(201).send({
    bought: true,
    keyName: infra.key_name,
    costEuros: costCents / 100,
    costSkill,
  });
}

/** Parts holding par membre. GET /api/holding/shares */
export async function getShares(request, reply) {
  const { userId } = request.user;
  const holding = await holdingRepository.getUserHolding(request, userId);
  if (!holding) return reply.status(404).send({ error: 'not in a holding' });

  const investments = await holdingInvestmentRepository.getHoldingInvestments(
    request,
    holding.id
  );
  const members = await holdingRepository.getHoldingMembers(
    request,
    holding.id
  );

  let totalValue = 0;
  const byUser = {};
  for (const inv of investments) {
    const euros = Number(inv.invested_euros_cents ?? 0) / 100;
    const skill = Number(inv.invested_skill ?? 0);
    const rep = Number(inv.invested_reputation ?? 0);
    const val = euros + skill + rep;
    byUser[inv.user_id] = {
      userId: inv.user_id,
      investedEuros: euros,
      investedSkill: skill,
      investedReputation: rep,
      value: val,
    };
    totalValue += val;
  }

  const memberIds = new Set(members.map((m) => m.user_id));
  const shares = members.map((m) => {
    const inv = byUser[m.user_id] ?? {
      value: 0,
      investedEuros: 0,
      investedSkill: 0,
      investedReputation: 0,
    };
    const sharePercent = totalValue > 0 ? (inv.value / totalValue) * 100 : 0;
    return {
      userId: m.user_id,
      pseudo: m.pseudo ?? null,
      role: m.role,
      investedEuros: inv.investedEuros ?? 0,
      investedSkill: inv.investedSkill ?? 0,
      investedReputation: inv.investedReputation ?? 0,
      value: inv.value ?? 0,
      sharePercent,
    };
  });

  // Ex-membres = tous les détenteurs de parts qui ne sont pas membres actuels
  // (y compris ceux qui ont quitté avant la mise en place de left_at et n'ont plus de ligne dans holding_members)
  const formerInvestorIds = [...new Set(investments.map((inv) => inv.user_id))].filter(
    (id) => !memberIds.has(id)
  );
  let formerMembers = [];
  if (formerInvestorIds.length > 0) {
    const placeholders = formerInvestorIds.map(() => '?').join(',');
    const [userRows] = await request.db.query(
      `SELECT id, pseudo FROM users WHERE id IN (${placeholders})`,
      formerInvestorIds
    );
    const pseudoById = Object.fromEntries(
      (userRows ?? []).map((r) => [r.id, r.pseudo ?? null])
    );
    formerMembers = formerInvestorIds.map((uid) => {
      const inv = byUser[uid] ?? {
        value: 0,
        investedEuros: 0,
        investedSkill: 0,
        investedReputation: 0,
      };
      const sharePercent = totalValue > 0 ? (inv.value / totalValue) * 100 : 0;
      return {
        userId: uid,
        pseudo: pseudoById[uid] ?? null,
        value: inv.value ?? 0,
        sharePercent,
      };
    });
  }

  return reply.send({
    noInvestmentYet: totalValue === 0,
    totalInvestmentValue: totalValue,
    shares,
    formerMembers,
  });
}

export async function ranking(request, reply) {
  const rows = await holdingRepository.getHoldingRanking(request);
  const ranking = rows.map((row, index) => {
    const eurosSpent = Number(row.total_euros_spent_cents ?? 0) / 100;
    const skillSpent = Number(row.total_skill_spent ?? 0);
    const score = (eurosSpent + skillSpent) / 1000;
    return {
      rank: index + 1,
      holding_id: row.holding_id,
      name: row.name,
      total_euros_spent: eurosSpent,
      total_skill_spent: skillSpent,
      score: Math.floor(score * 1000) / 1000,
    };
  });
  return reply.send({ ranking });
}

export async function setMemberRole(request, reply) {
  const { userId } = request.user;
  const { targetUserId, role } = request.body ?? {};
  const targetId = Number(targetUserId);
  if (!targetId || !['member', 'admin'].includes(role)) {
    return reply.status(400).send({ error: 'targetUserId and role (member|admin) required' });
  }

  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) return reply.status(404).send({ error: 'not in a holding' });
  if (!data.permissions.can_change_roles) {
    return reply.status(403).send({ error: 'no permission to change roles' });
  }
  if (targetId === userId) {
    return reply.status(400).send({ error: 'cannot change own role' });
  }

  const target = data.members.find((m) => m.user_id === targetId);
  if (!target) return reply.status(404).send({ error: 'member not found' });
  if (target.role === 'owner') {
    return reply.status(400).send({ error: 'cannot change owner role' });
  }

  const brasDroitId = await holdingRoleRepository.getBrasDroitRoleId(
    request,
    data.holding.id
  );
  const roleId = role === 'admin' ? brasDroitId : brasDroitId;
  await holdingRepository.updateMemberRoleId(
    request,
    data.holding.id,
    targetId,
    roleId
  );
  const updated = await holdingRepository.getHoldingMembers(
    request,
    data.holding.id
  );
  return reply.send({
    members: updated.map((m) => ({
      user_id: m.user_id,
      pseudo: m.pseudo ?? null,
      role: m.role,
      role_id: m.role_id ?? null,
      role_name: m.role === 'owner' ? null : (m.role_name ?? 'member'),
      contribution_percent: m.contribution_percent ?? 0,
    })),
  });
}

/** Définir le rôle personnalisé d'un membre (roleId = id holding_roles). */
export async function setMemberRoleId(request, reply) {
  const { userId } = request.user;
  const targetUserId = Number(request.params?.userId);
  const { roleId } = request.body ?? {};
  const rid = roleId != null ? Number(roleId) : null;
  if (!targetUserId) {
    return reply.status(400).send({ error: 'userId required' });
  }

  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) return reply.status(404).send({ error: 'not in a holding' });
  if (!data.permissions.can_change_roles) {
    return reply.status(403).send({ error: 'no permission to change roles' });
  }
  if (targetUserId === userId) {
    return reply.status(400).send({ error: 'cannot change own role' });
  }

  const target = data.members.find((m) => m.user_id === targetUserId);
  if (!target) return reply.status(404).send({ error: 'member not found' });
  if (target.role === 'owner') {
    return reply.status(400).send({ error: 'cannot change owner role' });
  }

  if (rid != null) {
    const role = data.roles.find((r) => r.id === rid);
    if (!role || Number(role.holding_id) !== Number(data.holding.id)) {
      return reply.status(400).send({ error: 'invalid roleId for this holding' });
    }
  }

  const brasDroitId = await holdingRoleRepository.getBrasDroitRoleId(
    request,
    data.holding.id
  );
  const effectiveRoleId = rid ?? brasDroitId;
  if (effectiveRoleId != null && Number(effectiveRoleId) === Number(brasDroitId)) {
    const someoneElseHasBrasDroit = data.members.some(
      (m) =>
        m.role !== 'owner' &&
        Number(m.user_id) !== Number(targetUserId) &&
        Number(m.role_id) === Number(brasDroitId)
    );
    if (someoneElseHasBrasDroit) {
      return reply
        .status(400)
        .send({ error: 'only one member can have the Bras droit role' });
    }
  }

  await holdingRepository.updateMemberRoleId(
    request,
    data.holding.id,
    targetUserId,
    effectiveRoleId
  );
  const updated = await holdingRepository.getHoldingMembers(
    request,
    data.holding.id
  );
  return reply.send({
    members: updated.map((m) => ({
      user_id: m.user_id,
      pseudo: m.pseudo ?? null,
      role: m.role,
      role_id: m.role_id ?? null,
      role_name: m.role === 'owner' ? null : (m.role_name ?? 'member'),
      contribution_percent: m.contribution_percent ?? 0,
    })),
  });
}

/** Exclure un membre (nécessite can_exclude_member ou owner). */
export async function excludeMember(request, reply) {
  const { userId } = request.user;
  const targetUserId = Number(request.params?.userId);
  if (!targetUserId) {
    return reply.status(400).send({ error: 'userId required' });
  }

  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) return reply.status(404).send({ error: 'not in a holding' });
  if (!data.permissions.can_exclude_member) {
    return reply.status(403).send({ error: 'no permission to exclude members' });
  }
  if (targetUserId === userId) {
    return reply.status(400).send({ error: 'cannot exclude yourself' });
  }

  const target = data.members.find((m) => m.user_id === targetUserId);
  if (!target) return reply.status(404).send({ error: 'member not found' });
  if (target.role === 'owner') {
    return reply.status(403).send({ error: 'cannot exclude the owner' });
  }

  await holdingRepository.removeMember(request, targetUserId);
  const updated = await holdingRepository.getHoldingMembers(
    request,
    data.holding.id
  );
  return reply.send({
    members: updated.map((m) => ({
      user_id: m.user_id,
      pseudo: m.pseudo ?? null,
      role: m.role,
      role_id: m.role_id ?? null,
      role_name: m.role === 'owner' ? null : (m.role_name ?? 'member'),
      contribution_percent: m.contribution_percent ?? 0,
    })),
  });
}

/** GET /holding/roles — Liste des rôles (accès si can_create_roles ou can_change_roles ou owner). */
export async function listRoles(request, reply) {
  const { userId } = request.user;
  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) return reply.status(404).send({ error: 'not in a holding' });
  if (!canAccessAdmin(data.permissions)) {
    return reply.status(403).send({ error: 'no access to admin' });
  }
  const roles = await holdingRoleRepository.getRolesByHolding(
    request,
    data.holding.id
  );
  return reply.send({
    roles: roles.map((r) => ({
      id: r.id,
      holding_id: r.holding_id,
      name: r.name,
      can_manage_join_requests: !!r.can_manage_join_requests,
      can_buy_upgrades: !!r.can_buy_upgrades,
      can_exclude_member: !!r.can_exclude_member,
      can_change_roles: !!r.can_change_roles,
      can_create_roles: !!r.can_create_roles,
      is_bras_droit: !!r.is_bras_droit,
    })),
  });
}

/** POST /holding/roles — Créer un rôle (can_create_roles ou owner). */
export async function createRole(request, reply) {
  const { userId } = request.user;
  const body = request.body ?? {};
  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) return reply.status(404).send({ error: 'not in a holding' });
  if (!data.permissions.can_create_roles) {
    return reply.status(403).send({ error: 'no permission to create roles' });
  }
  const name = (body.name || '').trim();
  if (!name) return reply.status(400).send({ error: 'name required' });
  const id = await holdingRoleRepository.createRole(request, data.holding.id, {
    name,
    can_manage_join_requests: !!body.can_manage_join_requests,
    can_buy_upgrades: !!body.can_buy_upgrades,
    can_exclude_member: !!body.can_exclude_member,
    can_change_roles: !!body.can_change_roles,
    can_create_roles: !!body.can_create_roles,
  });
  const roles = await holdingRoleRepository.getRolesByHolding(
    request,
    data.holding.id
  );
  const r = roles.find((x) => x.id === id);
  return reply.code(201).send({
    role: r ? {
      id: r.id,
      name: r.name,
      can_manage_join_requests: !!r.can_manage_join_requests,
      can_buy_upgrades: !!r.can_buy_upgrades,
      can_exclude_member: !!r.can_exclude_member,
      can_change_roles: !!r.can_change_roles,
      can_create_roles: !!r.can_create_roles,
      is_bras_droit: !!r.is_bras_droit,
    } : { id, name },
  });
}

/** PUT /holding/roles/:id — Modifier un rôle (nom + permissions). Bras droit modifiable par can_change_roles ou can_create_roles, mais pas supprimable. */
export async function updateRole(request, reply) {
  const { userId } = request.user;
  const roleId = Number(request.params?.id);
  const body = request.body ?? {};
  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) return reply.status(404).send({ error: 'not in a holding' });
  if (!data.permissions.can_change_roles && !data.permissions.can_create_roles) {
    return reply.status(403).send({ error: 'no permission to edit roles' });
  }
  const updated = await holdingRoleRepository.updateRole(
    request,
    roleId,
    data.holding.id,
    {
      name: body.name !== undefined ? String(body.name).trim() : undefined,
      can_manage_join_requests: body.can_manage_join_requests,
      can_buy_upgrades: body.can_buy_upgrades,
      can_exclude_member: body.can_exclude_member,
      can_change_roles: body.can_change_roles,
      can_create_roles: body.can_create_roles,
    }
  );
  if (!updated) return reply.status(404).send({ error: 'role not found' });
  const roles = await holdingRoleRepository.getRolesByHolding(
    request,
    data.holding.id
  );
  const r = roles.find((x) => x.id === roleId);
  return reply.send({
    role: r ? {
      id: r.id,
      name: r.name,
      can_manage_join_requests: !!r.can_manage_join_requests,
      can_buy_upgrades: !!r.can_buy_upgrades,
      can_exclude_member: !!r.can_exclude_member,
      can_change_roles: !!r.can_change_roles,
      can_create_roles: !!r.can_create_roles,
      is_bras_droit: !!r.is_bras_droit,
    } : null,
  });
}

/** DELETE /holding/roles/:id — Supprimer un rôle (pas le Bras droit). */
export async function deleteRole(request, reply) {
  const { userId } = request.user;
  const roleId = Number(request.params?.id);
  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) return reply.status(404).send({ error: 'not in a holding' });
  if (!data.permissions.can_create_roles) {
    return reply.status(403).send({ error: 'no permission to delete roles' });
  }
  const deleted = await holdingRoleRepository.deleteRole(
    request,
    roleId,
    data.holding.id
  );
  if (!deleted) {
    return reply.status(400).send({ error: 'role not found or cannot delete (Bras droit)' });
  }
  return reply.send({ deleted: true });
}

export async function listJoinRequests(request, reply) {
  const { userId } = request.user;
  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) {
    return reply.status(404).send({ error: 'not in a holding' });
  }
  if (!data.permissions.can_manage_join_requests) {
    return reply.status(403).send({ error: 'no permission to manage join requests' });
  }
  const holding = data.holding;
  const requests = await holdingRepository.getJoinRequestsForHolding(
    request,
    holding.id
  );
  return reply.send({
    requests: requests.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      holding_id: r.holding_id,
      pseudo: r.pseudo ?? null,
      email: r.email ?? null,
      created_at: r.created_at,
    })),
  });
}

export async function handleJoinRequest(request, reply) {
  const { userId } = request.user;
  const { requestId, action } = request.body ?? {};
  const id = Number(requestId);
  if (!id || !['approve', 'reject'].includes(action)) {
    return reply
      .status(400)
      .send({ error: 'requestId and action (approve|reject) required' });
  }

  const data = await loadHoldingWithPermissions(request, userId);
  if (!data) {
    return reply.status(404).send({ error: 'not in a holding' });
  }
  if (!data.permissions.can_manage_join_requests) {
    return reply.status(403).send({ error: 'no permission to manage join requests' });
  }
  const holding = data.holding;

  const requests = await holdingRepository.getJoinRequestsForHolding(
    request,
    holding.id
  );
  const req = requests.find((r) => r.id === id);
  if (!req) {
    return reply.status(404).send({ error: 'request not found' });
  }

  if (action === 'approve') {
    // vérifier que l'utilisateur n'est pas déjà dans une holding
    const targetHolding = await holdingRepository.getUserHolding(
      request,
      req.user_id
    );
    if (!targetHolding) {
      await holdingRepository.addMember(request, req.user_id, holding.id);
    }
  }

  await holdingRepository.deleteJoinRequest(request, id);

  const remaining = await holdingRepository.getJoinRequestsForHolding(
    request,
    holding.id
  );
  return reply.send({
    remaining: remaining.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      holding_id: r.holding_id,
      pseudo: r.pseudo ?? null,
      email: r.email ?? null,
      created_at: r.created_at,
    })),
  });
}

export async function myJoinRequests(request, reply) {
  const { userId } = request.user;
  const rows = await holdingRepository.getJoinRequestsForUser(request, userId);
  return reply.send({
    requests: rows.map((r) => ({
      id: r.id,
      holding_id: r.holding_id,
      holding_name: r.holding_name,
      created_at: r.created_at,
    })),
  });
}

/** Évènement holding : récupérer l'évènement visible (actif ou terminé < 1h) */
export async function eventGet(request, reply) {
  const { userId } = request.user;
  const userHolding = await holdingRepository.getUserHolding(request, userId);
  if (!userHolding) {
    return reply.status(403).send({ error: 'not in a holding' });
  }
  const nowMs = Date.now();
  let event = await holdingEventRepository.getVisibleEventForHolding(
    request,
    userHolding.id,
    nowMs
  );
  if (event) {
    event = await tickEventIfNeeded(request, event);
  }
  if (!event || event.visible_until_ms <= nowMs) {
    return reply.send({ event: null });
  }
  const contributions = await holdingEventRepository.getEventContributions(
    request,
    event.id
  );
  const totalEuros = contributions.reduce((s, c) => s + (c.euros_cents ?? 0), 0);
  const totalSkill = contributions.reduce((s, c) => s + (c.skill ?? 0), 0);
  const totalRep = contributions.reduce((s, c) => s + (c.reputation ?? 0), 0);
  const eventPayload = {
    id: event.id,
    name: event.name,
    difficulty: event.difficulty,
    startAtMs: event.start_at_ms,
    endAtMs: event.end_at_ms,
    visibleUntilMs: event.visible_until_ms,
    active: !!event.active,
    completed: !!event.completed,
    success: !!event.success,
    targetEuros: event.target_euros ?? 0,
    targetSkill: event.target_skill ?? 0,
    targetReputation: event.target_reputation ?? 0,
    contributedEuros: totalEuros,
    contributedSkill: totalSkill,
    contributedReputation: totalRep,
    remainingEuros: Math.max(0, (event.target_euros ?? 0) - totalEuros),
    remainingSkill: Math.max(0, (event.target_skill ?? 0) - totalSkill),
    remainingReputation: Math.max(0, (event.target_reputation ?? 0) - totalRep),
    contributions: contributions.map((c) => ({
      userId: c.user_id,
      pseudo: c.pseudo ?? null,
      eurosCents: c.euros_cents ?? 0,
      skill: c.skill ?? 0,
      reputation: c.reputation ?? 0,
    })),
  };
  if (event.completed && event.success) {
    const myReward = await holdingEventRepository.getEventRewardForUser(
      request,
      event.id,
      userId
    );
    if (myReward) {
      eventPayload.myGains = {
        eurosCents: myReward.euros_cents ?? 0,
        skill: myReward.skill ?? 0,
        reputation: myReward.reputation ?? 0,
      };
    }
  }
  if (event.active && !event.completed) {
    const state = await getStateForUserId(request, userId);
    const prod = state?.production ?? {};
    const memberTalentKeys = await talentNodeRepository.getCompanyTalentNodeKeyNames(
      request,
      userId
    );
    const hasEvenementiel = memberTalentKeys.includes('holding_evenementiel');
    eventPayload.rewardsIfSuccess = {
      individual: getIndividualRewardPreview(event.difficulty, prod, hasEvenementiel),
      holdingDescriptions: getHoldingRewardDescriptions(event.difficulty),
    };
  }
  return reply.send({ event: eventPayload });
}

/** Évènement holding : contribuer */
export async function eventContribute(request, reply) {
  const { userId } = request.user;
  const { euros, skill, reputation } = request.body ?? {};
  const userHolding = await holdingRepository.getUserHolding(request, userId);
  if (!userHolding) {
    return reply.status(403).send({ error: 'not in a holding' });
  }
  const nowMs = Date.now();
  const event = await holdingEventRepository.getActiveEventForHolding(
    request,
    userHolding.id
  );
  if (!event) {
    return reply.status(404).send({ error: 'no active event' });
  }
  if (nowMs >= event.end_at_ms) {
    return reply.status(400).send({ error: 'event already ended' });
  }

  const eurosCents = Math.max(0, Math.floor(Number(euros ?? 0) * 100));
  const skillVal = Math.max(0, Number(skill ?? 0));
  const repVal = Math.max(0, Number(reputation ?? 0));

  if (eurosCents === 0 && skillVal === 0 && repVal === 0) {
    return reply.status(400).send({ error: 'provide at least euros, skill or reputation' });
  }

  const company = await companyRepository.getCompanyByUserId(request, userId);
  if (!company) {
    return reply.status(404).send({ error: 'company not found' });
  }

  const currentEuros = company.euros_cents ?? 0;
  const currentSkill = company.skill_points ?? 0;
  const currentRep = company.reputation_points ?? 0;

  if (eurosCents > currentEuros || skillVal > currentSkill || repVal > currentRep) {
    return reply.status(400).send({ error: 'insufficient resources' });
  }

  await companyRepository.updateCompanyAllResources(
    request,
    userId,
    currentEuros - eurosCents,
    currentSkill - skillVal,
    currentRep - repVal,
    company.tickets ?? 0
  );
  await holdingEventRepository.addContribution(
    request,
    event.id,
    userId,
    eurosCents,
    skillVal,
    repVal
  );

  // Vérifier tout de suite si l'objectif est atteint → récompenses immédiates
  event = await tickEventIfNeeded(request, event);

  const contributions = await holdingEventRepository.getEventContributions(
    request,
    event.id
  );
  const totalEuros = contributions.reduce((s, c) => s + (c.euros_cents ?? 0), 0);
  const totalSkill = contributions.reduce((s, c) => s + (c.skill ?? 0), 0);
  const totalRep = contributions.reduce((s, c) => s + (c.reputation ?? 0), 0);

  return reply.send({
    contributed: { eurosCents, skill: skillVal, reputation: repVal },
    remainingEuros: Math.max(0, (event.target_euros ?? 0) - totalEuros),
    remainingSkill: Math.max(0, (event.target_skill ?? 0) - totalSkill),
    remainingReputation: Math.max(0, (event.target_reputation ?? 0) - totalRep),
  });
}

/** Chat holding : lister les messages (membres uniquement) */
export async function chatList(request, reply) {
  const { userId } = request.user;
  const userHolding = await holdingRepository.getUserHolding(request, userId);
  if (!userHolding) {
    return reply.status(403).send({ error: 'not in a holding' });
  }
  const limit = Math.min(parseInt(request.query?.limit, 10) || 100, 200);
  const beforeId = request.query?.before ? parseInt(request.query.before, 10) : null;
  const messages = await holdingChatRepository.getRecentMessages(
    request,
    userHolding.id,
    limit,
    beforeId
  );
  return { messages };
}

/** Chat holding : envoyer un message (membres uniquement) */
export async function chatSend(request, reply) {
  const { userId } = request.user;
  const userHolding = await holdingRepository.getUserHolding(request, userId);
  if (!userHolding) {
    return reply.status(403).send({ error: 'not in a holding' });
  }
  const { message } = request.body || {};
  const id = await holdingChatRepository.insertMessage(
    request,
    userHolding.id,
    userId,
    message
  );
  if (id == null) {
    return reply.status(400).send({ error: 'message required (max 500 chars)' });
  }
  const event = await holdingEventRepository.getActiveEventForHolding(
    request,
    userHolding.id
  );
  const state = await getStateForUserId(request, userId);
  if (state) {
    await checkAchievements(request, userId, state, {
      eventActive: !!(event && !event.completed),
    });
  }
  return reply.status(201).send({ id });
}
