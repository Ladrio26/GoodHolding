import * as achievementRepository from '../repositories/achievement.repository.js';
import * as achievementService from '../services/achievement.service.js';
import * as pushRepository from '../repositories/push.repository.js';
import * as pushService from '../services/push.service.js';

export async function list(request, reply) {
  const { userId } = request.user;

  const achievements = await achievementRepository.getAllAchievements(
    request
  );
  const unlockedIds = new Set(
    await achievementRepository.getCompanyAchievementIds(
      request,
      userId
    )
  );
  const pendingIds = new Set(
    await achievementRepository.getCompanyPendingAchievementIds(
      request,
      userId
    )
  );

  return reply.send(
    achievements.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description ?? '',
      condition_type: a.condition_type ?? null,
      condition_value: a.condition_value != null ? Number(a.condition_value) : null,
      unlocked: unlockedIds.has(a.id),
      completed_but_not_claimed: pendingIds.has(a.id),
      reward_euros_cents: a.reward_euros_cents ?? 0,
      reward_skill: a.reward_skill ?? 0,
      reward_reputation: a.reward_reputation ?? 0,
      reward_tickets: a.reward_tickets ?? 0,
      reward_talent_points: a.reward_talent_points ?? 0,
    }))
  );
}

export async function claim(request, reply) {
  const { userId } = request.user;
  const { achievementId } = request.body ?? {};
  const id = Number(achievementId);
  if (!Number.isInteger(id) || id <= 0) {
    return reply.status(400).send({ error: 'invalid_achievement_id' });
  }
  const result = await achievementService.claimAchievement(request, userId, id);
  if (!result.ok) {
    const status = result.error === 'not_pending' ? 400 : 404;
    return reply.status(status).send({ error: result.error });
  }
  const achievements = await achievementRepository.getAllAchievements(request);
  const achievement = achievements.find((a) => a.id === id);
  const subs = await pushRepository.getUserSubscriptions(request, userId);
  if (subs.length > 0 && achievement) {
    await pushService.sendToUser(request, userId, {
      title: '🎯 Objectif validé',
      body: achievement.name,
      url: '/achievements',
      tag: 'achievement',
      data: { achievementId: id },
    });
  }
  return reply.send({ success: true });
}
