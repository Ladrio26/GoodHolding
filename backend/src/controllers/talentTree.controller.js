import * as talentTreeService from '../services/talentTree.service.js';
import * as companyRepository from '../repositories/company.repository.js';

export async function getTree(request, reply) {
  const { userId } = request.user;
  const tree = await talentTreeService.getTalentTree(request, userId);
  const company = await companyRepository.getCompanyByUserId(request, userId);
  const resetCount = company?.talent_reset_count ?? 0;
  const resetCost = talentTreeService.getResetCost(resetCount);
  return reply.send({
    nodes: tree,
    talentPoints: company?.talent_points ?? 0,
    resetCost: {
      euros_cents: resetCost.euros_cents,
      skill: resetCost.skill,
    },
    resetCount,
  });
}

export async function buy(request, reply) {
  const { userId } = request.user;
  const { talentId } = request.body ?? {};
  if (!talentId) {
    return reply.status(400).send({ error: 'talentId required' });
  }
  const result = await talentTreeService.buyTalentNode(request, userId, Number(talentId));
  if (!result.ok) {
    const status = result.error === 'insufficient talent points' ? 402 : 400;
    return reply.status(status).send({ error: result.error });
  }
  return reply.send({ bought: true });
}

export async function reset(request, reply) {
  const { userId } = request.user;
  const result = await talentTreeService.resetTalentTree(request, userId);
  if (!result.ok) {
    const status = result.error === 'insufficient euros' || result.error === 'insufficient skill' ? 402 : 400;
    return reply.status(status).send({ error: result.error });
  }
  return reply.send({ reset: true, refunded_points: result.refunded_points });
}
