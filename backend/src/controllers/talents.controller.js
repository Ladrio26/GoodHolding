import * as talentRepository from '../repositories/talent.repository.js';
import * as companyRepository from '../repositories/company.repository.js';

export async function list(request, reply) {
  const { userId } = request.user;

  const talents = await talentRepository.getAllTalents(request);
  const owned = await talentRepository.getCompanyTalents(request, userId);
  const ownedIds = new Set(owned.map((r) => r.talent_id));

  return talents.map((t) => ({
    id: t.id,
    key_name: t.key_name,
    name: t.name,
    cost_points: t.cost_points,
    bonus_type: t.bonus_type,
    bonus_value: t.bonus_value,
    owned: ownedIds.has(t.id),
  }));
}

export async function buy(request, reply) {
  const { userId } = request.user;
  const { talentId } = request.body || {};
  if (!talentId) {
    return reply.status(400).send({ error: 'talentId required' });
  }

  const company = await companyRepository.getCompanyByUserId(
    request,
    userId
  );
  if (!company) {
    return reply.status(404).send({ error: 'company not found' });
  }

  const talents = await talentRepository.getAllTalents(request);
  const talent = talents.find((t) => t.id === talentId);
  if (!talent) {
    return reply.status(404).send({ error: 'talent not found' });
  }

  const owned = await talentRepository.getCompanyTalents(
    request,
    userId
  );
  if (owned.some((r) => r.talent_id === talentId)) {
    return reply.status(409).send({ error: 'talent already owned' });
  }

  const talentPoints = company.talent_points ?? 0;
  if (talentPoints < talent.cost_points) {
    return reply.status(402).send({ error: 'insufficient talent points' });
  }

  await companyRepository.updateCompanyTalentPoints(
    request,
    userId,
    talentPoints - talent.cost_points
  );
  await talentRepository.buyTalent(request, userId, talentId);

  return reply.code(201).send({ bought: true });
}

export async function reset(request, reply) {
  const { userId } = request.user;

  const owned = await talentRepository.getCompanyTalents(
    request,
    userId
  );
  if (owned.length === 0) {
    return reply.send({ reset: true });
  }

  const talents = await talentRepository.getAllTalents(request);
  const talentById = Object.fromEntries(talents.map((t) => [t.id, t]));
  let pointsToRefund = 0;
  for (const o of owned) {
    const t = talentById[o.talent_id];
    if (t) pointsToRefund += t.cost_points;
  }

  await request.db.query(
    'DELETE FROM company_talents WHERE user_id = ?',
    [userId]
  );

  const company = await companyRepository.getCompanyByUserId(
    request,
    userId
  );
  const newTalentPoints = (company.talent_points ?? 0) + pointsToRefund;
  await companyRepository.updateCompanyTalentPoints(
    request,
    userId,
    newTalentPoints
  );

  return reply.send({ reset: true });
}
