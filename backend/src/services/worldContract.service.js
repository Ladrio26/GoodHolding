/**
 * Contrats Mondiaux : cycle 48h (20:00 Paris), score, malus, finalisation, buffs.
 * Récompenses principales dynamiques (tirage pondéré à la création).
 */
import * as worldContractRepo from '../repositories/worldContract.repository.js';
import * as companyRepository from '../repositories/company.repository.js';
import { getDb } from '../lib/getDb.js';
import {
  WORLD_CONTRACT_REWARD_POOL,
  pickWeightedReward,
  rewardToSnapshotText,
} from '../config/worldContractRewards.js';

const CONTRACT_DURATION_MS = 48 * 3600 * 1000;

/** Score de base : 9€ = 3 comp = 1 rép => 1€ = 1/9, 1 comp = 1/3, 1 rép = 1. */
export function computeScoreBase(euros, skills, reputation) {
  const e = Number(euros) || 0;
  const s = Number(skills) || 0;
  const r = Number(reputation) || 0;
  return e / 9 + s / 3 + r;
}

/** 20:00 Europe/Paris ≈ 19:00 UTC (hiver). Fenêtre 48h alignée sur 19:00 UTC. */
export function getCurrentContractWindow(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  let startMs = Date.UTC(y, m, day, 19, 0, 0, 0);
  if (hour >= 19 || (hour === 18 && d.getUTCMinutes() >= 0)) {
    startMs += 24 * 3600 * 1000;
  }
  while (startMs + CONTRACT_DURATION_MS <= nowMs) {
    startMs += CONTRACT_DURATION_MS;
  }
  const endMs = startMs + CONTRACT_DURATION_MS;
  return { start_at: startMs, end_at: endMs };
}

/** Phase d'infos publiques : TOTALS (0–36h), TOP3 (36–46h), BLACKOUT (46–48h). */
export function getPhase(contract) {
  if (!contract) return 'BLACKOUT';
  const now = Date.now();
  const elapsed = now - Number(contract.start_at);
  const duration = Number(contract.end_at) - Number(contract.start_at);
  const elapsedHours = elapsed / (3600 * 1000);
  const durationHours = duration / (3600 * 1000);
  if (elapsedHours >= durationHours - 2) return 'BLACKOUT';
  if (elapsedHours >= durationHours - 12) return 'TOP3';
  return 'TOTALS';
}

const PERMANENT_MALUS_PER_WIN = 0.1;
const TEMP_MALUS_AFTER_WIN = 0.2;
const MALUS_CAP = 0.75;

/**
 * Efficacité du joueur pour un contrat (1 - total_malus).
 * total_malus = min(MALUS_CAP, permanent_malus + temp_malus pour ce contrat).
 */
export async function getPlayerEfficiency(ctx, userId, contractId) {
  const stats = await worldContractRepo.getPlayerStats(ctx, userId);
  let permanent = Number(stats?.permanent_malus ?? 0);
  let temp = 0;
  if (stats?.next_temp_malus > 0 && Number(stats?.temp_malus_contract_id) === Number(contractId)) {
    temp = Number(stats.next_temp_malus);
  }
  const total = Math.min(MALUS_CAP, permanent + temp);
  return { efficiency: 1 - total, total_malus: total, permanent_malus: permanent, temp_malus: temp };
}

const BUFF_DURATION_MS = 7 * 24 * 3600 * 1000;
const CONTRACT_NAMES = [
  'Projet Hyperloop Continental',
  'Alliance Luni-Solaire',
  'Réseau Orbital Global',
  'Mission Mars One',
  'Station Lagrange Alpha',
];

function nextContractName(seed) {
  const idx = Math.abs(seed) % CONTRACT_NAMES.length;
  return CONTRACT_NAMES[idx];
}

/** Tire une récompense et retourne { type, value, label, snapshotText }. */
function pickRewardForContract() {
  const reward = pickWeightedReward(WORLD_CONTRACT_REWARD_POOL);
  return {
    type: reward.type,
    value: reward.value,
    label: reward.label,
    snapshotText: rewardToSnapshotText(reward),
  };
}

/**
 * Finalise le contrat actif (winner, result, buff, malus), crée le suivant.
 * À appeler sous GET_LOCK pour éviter double exécution.
 */
export async function finalizeAndCreateNext(ctx) {
  const db = getDb(ctx);
  const active = await worldContractRepo.getActiveContract(ctx);
  if (!active) return null;
  const now = Date.now();
  if (Number(active.end_at) > now) return null;

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Réinitialiser le malus temporaire pour les joueurs qui l'avaient sur CE contrat
    await conn.query(
      'UPDATE world_contract_player_stats SET next_temp_malus = 0, temp_malus_contract_id = NULL WHERE temp_malus_contract_id = ?',
      [active.id]
    );

    const winner = await worldContractRepo.getWinnerCandidate(ctx, active.id);
    let winnerUserId = null;
    let winnerPseudo = null;
    let winnerScore = null;
    const rewardText = active.reward_text_snapshot ?? `+${Math.round((Number(active.reward_value) ?? 0.2) * 100)}% production totale pendant 7 jours`;

    const window = getCurrentContractWindow(now);
    const nextReward = pickRewardForContract();
    const nextName = nextContractName(active.id + now);
    const nextId = await worldContractRepo.createContract(
      ctx,
      nextName,
      nextReward.type,
      nextReward.value,
      nextReward.snapshotText,
      window.start_at,
      window.end_at,
      conn
    );

    if (winner && Number(winner.score_effective) > 0) {
      winnerUserId = winner.user_id;
      winnerScore = Number(winner.score_effective);
      const [[userRow]] = await conn.query('SELECT pseudo FROM users WHERE id = ? LIMIT 1', [winnerUserId]);
      winnerPseudo = userRow?.pseudo ?? 'Joueur';

      await worldContractRepo.insertResult(ctx, active.id, winnerUserId, winnerPseudo, winnerScore, rewardText, Number(active.end_at), conn);

      await worldContractRepo.addOrRefreshPlayerBuff(
        ctx,
        winnerUserId,
        active.reward_type ?? 'GLOBAL_PROD_MULT',
        Number(active.reward_value ?? 0.2),
        now,
        now + BUFF_DURATION_MS,
        'WORLD_CONTRACT',
        active.id,
        conn
      );

      const stats = await worldContractRepo.getPlayerStats(ctx, winnerUserId);
      const winsCount = (stats?.wins_count ?? 0) + 1;
      const permanentMalus = Math.min(MALUS_CAP, winsCount * PERMANENT_MALUS_PER_WIN);
      await worldContractRepo.upsertPlayerStats(ctx, winnerUserId, winsCount, permanentMalus, TEMP_MALUS_AFTER_WIN, nextId, conn);
    } else {
      await worldContractRepo.insertResult(ctx, active.id, null, null, null, rewardText, Number(active.end_at), conn);
    }

    await worldContractRepo.setContractEnded(ctx, active.id, conn);

    await conn.commit();
    return { finalizedId: active.id, nextId };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * S'assure qu'un contrat actif existe. Si le contrat actif est terminé, finalise et crée le suivant.
 * Utilise GET_LOCK pour éviter double finalisation.
 */
export async function ensureActiveWorldContract(ctx) {
  const db = getDb(ctx);
  let active = await worldContractRepo.getActiveContract(ctx);
  const now = Date.now();
  if (active && Number(active.end_at) <= now) {
    const lockName = 'world_contract_finalize';
    const [lockRows] = await db.query("SELECT GET_LOCK(?, 5) AS acquired", [lockName]);
    const acquired = lockRows?.[0]?.acquired === 1;
    try {
      if (acquired) await finalizeAndCreateNext(ctx);
    } finally {
      if (acquired) await db.query("SELECT RELEASE_LOCK(?)", [lockName]);
    }
    active = await worldContractRepo.getActiveContract(ctx);
  }
  if (!active) {
    const window = getCurrentContractWindow(now);
    const name = nextContractName(now);
    const reward = pickRewardForContract();
    await worldContractRepo.createContract(
      ctx,
      name,
      reward.type,
      reward.value,
      reward.snapshotText,
      window.start_at,
      window.end_at
    );
    active = await worldContractRepo.getActiveContract(ctx);
  }
  return active;
}
