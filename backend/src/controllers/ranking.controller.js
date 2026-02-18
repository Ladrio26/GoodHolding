import * as rankingRepository from '../repositories/ranking.repository.js';
import * as worldContractRepository from '../repositories/worldContract.repository.js';
import { getProductionRatesForUser } from './game.controller.js';
import { getString } from '../lib/ServerSettings.js';
import { getDb } from '../lib/getDb.js';

const ADMIN_PSEUDO = 'Ladrio';
const RANKING_TYPES = ['score', 'production_euros', 'production_skill', 'production_reputation', 'production_total'];

export async function list(request, reply) {
  const type = (request.query?.type ?? 'score').toLowerCase();
  const userPseudo = request.user?.pseudo ?? request.user?.email ?? '';
  const isAdmin = String(userPseudo).trim() === ADMIN_PSEUDO;

  if (type === 'pvp') {
    const enablePvp = (await getString(getDb(request), 'enable_pvp', '0')) === '1';
    if (!enablePvp) {
      return reply.status(400).send({ error: 'pvp_disabled', ranking: [], ranking_type: 'score' });
    }
    try {
      const rows = await rankingRepository.getPvpRanking(request);
      const userIds = (rows ?? []).map((r) => r.user_id);
      const lastWins = await worldContractRepository.getLastWinsByUserIds(request, userIds);
      const winByUserId = Object.fromEntries((lastWins ?? []).map((w) => [w.user_id, w]));
      const ranking = (rows ?? []).map((row, index) => {
        const win = winByUserId[row.user_id];
        return {
          rank: index + 1,
          user_id: row.user_id,
          email: row.email,
          pseudo: row.pseudo || null,
          holding_name: row.holding_name || null,
          company_count: Number(row.company_count ?? 0),
          employee_count: Number(row.employee_count ?? 0),
          score: Number(row.pvp_score ?? 1000),
          ranking_type: 'pvp',
          attacks_won: Number(row.attacks_won ?? 0),
          attacks_lost: Number(row.attacks_lost ?? 0),
          last_world_contract_win: win ? { contract_name: win.contract_name, reward_text: win.reward_text, ended_at: win.ended_at } : null,
        };
      });
      return reply.send({ ranking, ranking_type: 'pvp' });
    } catch (e) {
      if (e.code === 'ER_NO_SUCH_TABLE') {
        return reply.send({ ranking: [], ranking_type: 'pvp' });
      }
      throw e;
    }
  }

  const effectiveType = isAdmin && RANKING_TYPES.includes(type) ? type : 'score';

  if (effectiveType === 'score') {
    const rows = await rankingRepository.getRanking(request);
    const userIds = (rows ?? []).map((r) => r.user_id);
    const lastWins = await worldContractRepository.getLastWinsByUserIds(request, userIds);
    const winByUserId = Object.fromEntries((lastWins ?? []).map((w) => [w.user_id, w]));
    const ranking = rows.map((row, index) => {
      const eurosSpent = Number(row.total_euros_spent_cents ?? 0) / 100;
      const skillSpent = Number(row.total_skill_spent ?? 0);
      const score = (eurosSpent + skillSpent) / 1000;
      const win = winByUserId[row.user_id];
      return {
        rank: index + 1,
        user_id: row.user_id,
        email: row.email,
        pseudo: row.pseudo || null,
        holding_name: row.holding_name || null,
        company_count: Number(row.company_count ?? 0),
        employee_count: Number(row.employee_count ?? 0),
        total_euros_spent: eurosSpent,
        total_skill_spent: skillSpent,
        score: Math.floor(score * 1000) / 1000,
        ranking_type: 'score',
        last_activity_at_ms: row.last_activity_at_ms ?? null,
        last_world_contract_win: win ? { contract_name: win.contract_name, reward_text: win.reward_text, ended_at: win.ended_at } : null,
      };
    });
    return reply.send({ ranking, ranking_type: 'score' });
  }

  const rows = await rankingRepository.getRankingDataUnordered(request);
  const withProduction = await Promise.all(
    rows.map(async (row) => {
      const prod = await getProductionRatesForUser(request, row.user_id);
      const eurosPerHour = (prod.eurosPerSec ?? 0) * 3600;
      const skillPerHour = (prod.skillPerSec ?? 0) * 3600;
      const repPerHour = (prod.reputationPerSec ?? 0) * 3600;
      const totalPerHour = eurosPerHour + skillPerHour + repPerHour;
      return {
        ...row,
        euros_per_hour: eurosPerHour,
        skill_per_hour: skillPerHour,
        reputation_per_hour: repPerHour,
        total_production_per_hour: totalPerHour,
      };
    })
  );

  let sortKey = 'euros_per_hour';
  if (effectiveType === 'production_skill') sortKey = 'skill_per_hour';
  else if (effectiveType === 'production_reputation') sortKey = 'reputation_per_hour';
  else if (effectiveType === 'production_total') sortKey = 'total_production_per_hour';

  withProduction.sort((a, b) => (b[sortKey] ?? 0) - (a[sortKey] ?? 0));

  const userIds = (withProduction ?? []).map((r) => r.user_id);
  const lastWins = await worldContractRepository.getLastWinsByUserIds(request, userIds);
  const winByUserId = Object.fromEntries((lastWins ?? []).map((w) => [w.user_id, w]));

  const ranking = withProduction.map((row, index) => {
    const win = winByUserId[row.user_id];
    return {
      rank: index + 1,
      user_id: row.user_id,
      email: row.email,
      pseudo: row.pseudo || null,
      holding_name: row.holding_name || null,
      company_count: Number(row.company_count ?? 0),
      employee_count: Number(row.employee_count ?? 0),
      score: Math.round((row[sortKey] ?? 0) * 1000) / 1000,
      ranking_type: effectiveType,
      last_activity_at_ms: row.last_activity_at_ms ?? null,
      last_world_contract_win: win ? { contract_name: win.contract_name, reward_text: win.reward_text, ended_at: win.ended_at } : null,
    };
  });

  return reply.send({ ranking, ranking_type: effectiveType });
}
