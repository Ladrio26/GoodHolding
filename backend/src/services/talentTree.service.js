import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import * as companyRepository from '../repositories/company.repository.js';

const TALENT_COST_POINTS = 1;
const RESET_BASE_EUROS_CENTS = 500000; // 5000 €
const RESET_BASE_SKILL = 5000;

/**
 * Retourne l'arbre complet avec statut par talent : owned, unlocked (prérequis ok), locked.
 */
export async function getTalentTree(fastify, userId) {
  const nodes = await talentNodeRepository.getAllTalentNodes(fastify);
  const requirements = await talentNodeRepository.getTalentRequirements(fastify);
  const ownedIds = new Set(
    await talentNodeRepository.getCompanyTalentNodeIds(fastify, userId)
  );

  const reqByTalent = new Map();
  for (const r of requirements) {
    if (!reqByTalent.has(r.talent_id)) reqByTalent.set(r.talent_id, []);
    reqByTalent.get(r.talent_id).push(r.required_talent_id);
  }

  const tree = nodes.map((n) => {
    const owned = ownedIds.has(n.id);
    const reqs = reqByTalent.get(n.id) ?? [];
    const allReqsMet = reqs.every((rid) => ownedIds.has(rid));
    const unlocked = !owned && allReqsMet;
    const locked = !owned && !allReqsMet;
    return {
      id: n.id,
      key_name: n.key_name,
      name: n.name,
      description: n.description ?? '',
      branch: n.branch,
      tier: n.tier,
      position: n.position,
      bonus_type: n.bonus_type,
      bonus_value: n.bonus_value,
      cost_points: TALENT_COST_POINTS,
      owned,
      unlocked,
      locked,
      required_talent_ids: reqs,
    };
  });

  return tree;
}

/**
 * Achat d'un talent : vérifie points, prérequis, pas déjà acheté. Retire 1 point et insère.
 */
export async function buyTalentNode(fastify, userId, talentId) {
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return { ok: false, error: 'company not found' };

  const nodes = await talentNodeRepository.getAllTalentNodes(fastify);
  const node = nodes.find((n) => n.id === talentId);
  if (!node) return { ok: false, error: 'talent not found' };

  const ownedIds = new Set(
    await talentNodeRepository.getCompanyTalentNodeIds(fastify, userId)
  );
  if (ownedIds.has(talentId)) return { ok: false, error: 'already owned' };

  const requirements = await talentNodeRepository.getTalentRequirements(fastify);
  const reqs = requirements.filter((r) => r.talent_id === talentId).map((r) => r.required_talent_id);
  const allReqsMet = reqs.every((rid) => ownedIds.has(rid));
  if (!allReqsMet) return { ok: false, error: 'requirements not met' };

  const talentPoints = company.talent_points ?? 0;
  if (talentPoints < TALENT_COST_POINTS) return { ok: false, error: 'insufficient talent points' };

  await talentNodeRepository.buyTalentNode(fastify, userId, talentId);
  await companyRepository.updateCompanyTalentPoints(
    fastify,
    userId,
    talentPoints - TALENT_COST_POINTS
  );

  return { ok: true };
}

/**
 * Coût du reset : 5000€ * 2^count, 5000 comp * 2^count.
 */
export function getResetCost(resetCount) {
  const mult = 2 ** (resetCount ?? 0);
  return {
    euros_cents: RESET_BASE_EUROS_CENTS * mult,
    skill: RESET_BASE_SKILL * mult,
  };
}

/**
 * Reset : vérifie ressources, supprime tous les talent nodes achetés, rembourse les points, incrémente reset count.
 */
export async function resetTalentTree(fastify, userId) {
  const company = await companyRepository.getCompanyByUserId(fastify, userId);
  if (!company) return { ok: false, error: 'company not found' };

  const resetCount = company.talent_reset_count ?? 0;
  const cost = getResetCost(resetCount);

  if ((company.euros_cents ?? 0) < cost.euros_cents)
    return { ok: false, error: 'insufficient euros' };
  if ((company.skill_points ?? 0) < cost.skill)
    return { ok: false, error: 'insufficient skill' };

  const ownedCount = await talentNodeRepository.resetTalentNodes(fastify, userId);
  const refundPoints = ownedCount;
  const newTalentPoints = (company.talent_points ?? 0) + refundPoints;
  const newEuros = (company.euros_cents ?? 0) - cost.euros_cents;
  const newSkill = (company.skill_points ?? 0) - cost.skill;

  await companyRepository.updateCompanyTalentPoints(fastify, userId, newTalentPoints);
  await companyRepository.updateCompanyResources(
    fastify,
    userId,
    newEuros,
    newSkill,
    company.reputation_points ?? 0,
    company.reputation_accumulator ?? 0,
    company.last_tick_at_ms
  );
  await talentNodeRepository.incrementTalentResetCount(fastify, userId);

  return { ok: true, refunded_points: refundPoints };
}
