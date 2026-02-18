/**
 * Contrats Mondiaux : état actuel, investissement, historique.
 */
import * as worldContractRepo from '../repositories/worldContract.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import {
  ensureActiveWorldContract,
  getPhase,
  getPlayerEfficiency,
  computeScoreBase,
} from '../services/worldContract.service.js';

async function isWorldContractUnlocked(request, userId) {
  const talentKeyNames = await talentNodeRepository.getCompanyTalentNodeKeyNames(request, userId);
  return talentKeyNames.includes('contrats_mondiaux');
}

/** GET /api/world-contract/current */
export async function current(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });

  const unlocked = await isWorldContractUnlocked(request, uid);
  if (!unlocked) {
    return reply.status(403).send({ error: 'feature_not_unlocked', contract: null, me: null });
  }

  const contract = await ensureActiveWorldContract(request);
  if (!contract) {
    return reply.send({
      contract: null,
      phase: 'BLACKOUT',
      public: null,
      me: null,
      reward: null,
    });
  }

  const phase = getPhase(contract);
  let publicData = null;
  if (phase === 'TOTALS') {
    const totals = await worldContractRepo.getBidsTotals(request, contract.id);
    publicData = {
      totals: {
        euros: Number(totals.total_euros ?? 0),
        skills: Number(totals.total_skills ?? 0),
        reputation: Number(totals.total_reputation ?? 0),
      },
    };
  } else if (phase === 'TOP3') {
    const top3 = await worldContractRepo.getTopBids(request, contract.id, 3);
    publicData = {
      top3: top3.map((row, i) => ({ rank: i + 1, score_effective: Number(row.score_effective ?? 0) })),
    };
  }

  const bid = await worldContractRepo.getBidByContractAndUser(request, contract.id, uid);
  const efficiencyData = await getPlayerEfficiency(request, uid, contract.id);
  const rewardText = contract.reward_text_snapshot ?? `+${Math.round((Number(contract.reward_value) ?? 0.2) * 100)}% production totale pendant 7 jours`;

  return reply.send({
    contract: {
      id: contract.id,
      name: contract.name,
      start_at: contract.start_at,
      end_at: contract.end_at,
    },
    phase,
    public: publicData,
    me: {
      invested: {
        euros: Number(bid?.euros_invested ?? 0),
        skills: Number(bid?.skills_invested ?? 0),
        reputation: Number(bid?.reputation_invested ?? 0),
      },
      score_base: Number(bid?.score_base ?? 0),
      score_effective: Number(bid?.score_effective ?? 0),
      efficiency: efficiencyData.efficiency,
      total_malus: efficiencyData.total_malus,
    },
    reward: rewardText,
  });
}

/** POST /api/world-contract/invest */
export async function invest(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });

  const unlocked = await isWorldContractUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const contract = await ensureActiveWorldContract(request);
  if (!contract) return reply.status(404).send({ error: 'no_active_contract' });

  const { euros = 0, skills = 0, reputation = 0 } = request.body ?? {};
  const addEuros = Math.max(0, Number(euros) || 0);
  const addSkills = Math.max(0, Number(skills) || 0);
  const addRep = Math.max(0, Number(reputation) || 0);
  if (addEuros === 0 && addSkills === 0 && addRep === 0) {
    return reply.status(400).send({ error: 'at_least_one_positive' });
  }

  const company = await companyRepository.getCompanyByUserId(request, uid);
  if (!company) return reply.status(404).send({ error: 'company_not_found' });

  const eurosCents = (company.euros_cents ?? 0);
  const skillPoints = (company.skill_points ?? 0);
  const repPoints = (company.reputation_points ?? 0);
  const costCents = Math.round(addEuros * 100);
  if (eurosCents < costCents) return reply.status(402).send({ error: 'insufficient_euros' });
  if (skillPoints < addSkills) return reply.status(402).send({ error: 'insufficient_skills' });
  if (repPoints < addRep) return reply.status(402).send({ error: 'insufficient_reputation' });

  const bid = await worldContractRepo.getBidByContractAndUser(request, contract.id, uid);
  const prevEuros = Number(bid?.euros_invested ?? 0);
  const prevSkills = Number(bid?.skills_invested ?? 0);
  const prevRep = Number(bid?.reputation_invested ?? 0);
  const newEuros = prevEuros + addEuros;
  const newSkills = prevSkills + addSkills;
  const newRep = prevRep + addRep;
  const scoreBase = computeScoreBase(newEuros, newSkills, newRep);
  const eff = await getPlayerEfficiency(request, uid, contract.id);
  const scoreEffective = scoreBase * eff.efficiency;

  const db = request.db;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      'UPDATE companies SET euros_cents = euros_cents - ?, skill_points = skill_points - ?, reputation_points = reputation_points - ? WHERE user_id = ?',
      [costCents, Math.floor(addSkills), Math.floor(addRep), uid]
    );
    await worldContractRepo.upsertBid(request, contract.id, uid, newEuros, newSkills, newRep, scoreBase, scoreEffective, conn);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    conn.release();
    throw e;
  }
  conn.release();

  const updated = await worldContractRepo.getBidByContractAndUser(request, contract.id, uid);
  const efficiencyData = await getPlayerEfficiency(request, uid, contract.id);
  const rewardText = contract.reward_text_snapshot ?? `+${Math.round((Number(contract.reward_value) ?? 0.2) * 100)}% production totale pendant 7 jours`;

  return reply.send({
    ok: true,
    contract: {
      id: contract.id,
      name: contract.name,
      start_at: contract.start_at,
      end_at: contract.end_at,
    },
    phase: getPhase(contract),
    me: {
      invested: {
        euros: Number(updated?.euros_invested ?? 0),
        skills: Number(updated?.skills_invested ?? 0),
        reputation: Number(updated?.reputation_invested ?? 0),
      },
      score_base: Number(updated?.score_base ?? 0),
      score_effective: Number(updated?.score_effective ?? 0),
      efficiency: efficiencyData.efficiency,
      total_malus: efficiencyData.total_malus,
    },
    reward: rewardText,
  });
}

/** GET /api/world-contract/history */
export async function history(request, reply) {
  const uid = request.user?.userId;
  if (!uid) return reply.status(401).send({ error: 'unauthorized' });

  const unlocked = await isWorldContractUnlocked(request, uid);
  if (!unlocked) return reply.status(403).send({ error: 'feature_not_unlocked' });

  const limit = Math.min(50, Math.max(1, parseInt(request.query?.limit, 10) || 20));
  const offset = Math.max(0, parseInt(request.query?.offset, 10) || 0);
  const rows = await worldContractRepo.getResultsHistory(request, limit, offset);

  return reply.send(
    rows.map((r) => ({
      id: r.id,
      contract_id: r.contract_id,
      contract_name: r.contract_name,
      start_at: r.start_at,
      end_at: r.ended_at,
      winner_pseudo: r.winner_pseudo_snapshot,
      winner_score_effective: r.winner_score_effective != null ? Number(r.winner_score_effective) : null,
      reward_text_snapshot: r.reward_text_snapshot,
    }))
  );
}
