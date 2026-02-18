import crypto from 'crypto';
import { getDb } from '../lib/getDb.js';
import * as projectRepository from './project.repository.js';
import * as rankingRepository from './ranking.repository.js';
import * as companyRepository from './company.repository.js';

const POWER_BASE = 100;
const POWER_MULT = 1.6;

/** Puissance attaque = 100 * 1.6^(level-1), niveau = projet Hacking. */
export function powerHacking(level) {
  if (!level || level < 1) return 0;
  return POWER_BASE * Math.pow(POWER_MULT, level - 1);
}

/** Puissance défense = 100 * 1.6^(level-1), niveau = projet Cybersécurité. */
export function powerDefense(level) {
  if (!level || level < 1) return 0;
  return POWER_BASE * Math.pow(POWER_MULT, level - 1);
}

/** Niveaux Hacking et Cybersécurité + puissances pour un user. */
export async function getPvpPower(ctx, userId) {
  const hackingLevel = await projectRepository.getProjectLevelByKey(ctx, userId, 'project_hacking');
  const cyberLevel = await projectRepository.getProjectLevelByKey(ctx, userId, 'project_cyber_security');
  return {
    hackingLevel: Number(hackingLevel ?? 0),
    cyberLevel: Number(cyberLevel ?? 0),
    powerAttack: powerHacking(hackingLevel),
    powerDefense: powerDefense(cyberLevel),
  };
}

/** Score global (euros/100 + skill)/1000 pour le classement. */
export function scoreFromRow(row) {
  const euros = Number(row?.total_euros_spent_cents ?? 0) / 100;
  const skill = Number(row?.total_skill_spent ?? 0);
  return (euros + skill) / 1000;
}

/** Cooldown global : dernière attaque lancée par userId. Retourne ms restants (0 si aucun). */
export async function getCooldownRemainingMs(ctx, userId) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT started_at FROM pvp_attacks
     WHERE attacker_id = ? AND started_at IS NOT NULL
     ORDER BY started_at DESC LIMIT 1`,
    [userId]
  );
  if (!rows?.length) return 0;
  const startedAt = Number(rows[0].started_at ?? 0);
  const endAt = startedAt + 4 * 3600 * 1000;
  return Math.max(0, endAt - Date.now());
}

/** Cooldown même cible 12h : ms restants avant de pouvoir réattaquer defenderId. */
export async function getSameTargetCooldownMs(ctx, userId, defenderId) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT started_at FROM pvp_attacks
     WHERE attacker_id = ? AND defender_id = ?
     ORDER BY started_at DESC LIMIT 1`,
    [userId, defenderId]
  );
  if (!rows?.length) return 0;
  const startedAt = Number(rows[0].started_at ?? 0);
  const endAt = startedAt + 12 * 3600 * 1000;
  return Math.max(0, endAt - Date.now());
}

/** Protection défenseur 8h : si userId a été défenseur d'une attaque résolue il y a moins de 8h. Retourne ms restants. */
export async function getProtectionRemainingMs(ctx, userId) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT resolve_at FROM pvp_attacks
     WHERE defender_id = ? AND result IS NOT NULL
     ORDER BY resolve_at DESC LIMIT 1`,
    [userId]
  );
  if (!rows?.length) return 0;
  const resolveAt = Number(rows[0].resolve_at ?? 0);
  const endProtection = resolveAt + 8 * 3600 * 1000;
  return Math.max(0, endProtection - Date.now());
}

/** Historique des attaques (où userId est attaquant), résolues, dernière en premier. */
export async function getAttackHistory(ctx, userId, limit = 30) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT a.id, a.defender_id, a.result, a.reputation_stolen, a.resolve_at,
            u.pseudo AS other_pseudo
     FROM pvp_attacks a
     LEFT JOIN users u ON u.id = a.defender_id
     WHERE a.attacker_id = ? AND a.status = 'resolved' AND a.result IS NOT NULL
     ORDER BY a.resolve_at DESC
     LIMIT ?`,
    [userId, Math.min(limit, 100)]
  );
  return (rows ?? []).map((r) => ({
    id: r.id,
    other_pseudo: r.other_pseudo ?? `Joueur ${r.defender_id}`,
    result: r.result,
    reputation_stolen: r.reputation_stolen != null ? Number(r.reputation_stolen) : null,
    resolve_at: Number(r.resolve_at),
  }));
}

/** Historique des défenses (où userId est défenseur), résolues, dernière en premier. */
export async function getDefenseHistory(ctx, userId, limit = 30) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT a.id, a.attacker_id, a.result, a.reputation_stolen, a.resolve_at,
            u.pseudo AS other_pseudo
     FROM pvp_attacks a
     LEFT JOIN users u ON u.id = a.attacker_id
     WHERE a.defender_id = ? AND a.status = 'resolved' AND a.result IS NOT NULL
     ORDER BY a.resolve_at DESC
     LIMIT ?`,
    [userId, Math.min(limit, 100)]
  );
  return (rows ?? []).map((r) => ({
    id: r.id,
    other_pseudo: r.other_pseudo ?? `Joueur ${r.attacker_id}`,
    result: r.result,
    reputation_stolen: r.reputation_stolen != null ? Number(r.reputation_stolen) : null,
    resolve_at: Number(r.resolve_at),
  }));
}

/** Attaque en cours dont userId est attaquant (pending). */
export async function getActiveAttackAsAttacker(ctx, userId) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT id, defender_id, started_at, resolve_at, attack_power_snapshot, defense_power_snapshot,
            attacker_spend, defender_spend, success_probability, status, detected
     FROM pvp_attacks
     WHERE attacker_id = ? AND status = 'pending' AND resolve_at > ?
     ORDER BY started_at DESC LIMIT 1`,
    [userId, Date.now()]
  );
  return rows?.[0] ?? null;
}

/** Attaque en cours dont userId est défenseur (pending), optionnellement détectée. */
export async function getActiveAttackAsDefender(ctx, userId) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT id, attacker_id, started_at, resolve_at, attack_power_snapshot, defense_power_snapshot,
            attacker_spend, defender_spend, success_probability, status, detected
     FROM pvp_attacks
     WHERE defender_id = ? AND status = 'pending' AND resolve_at > ?
     ORDER BY started_at DESC LIMIT 1`,
    [userId, Date.now()]
  );
  return rows?.[0] ?? null;
}

/** Cibles disponibles : score dans [myScore*0.5, myScore*2], pas soi, pas 12h même cible, pas cooldown 4h, cible pas protégée 8h. */
export async function getTargets(ctx, userId, myScore, myPvpScore) {
  const all = await rankingRepository.getRanking(ctx);
  const db = getDb(ctx);
  const cooldownMs = await getCooldownRemainingMs(ctx, userId);
  if (cooldownMs > 0) return [];

  const minScore = myScore * 0.5;
  const maxScore = myScore * 2;
  const candidates = all.filter((r) => {
    const uid = Number(r.user_id);
    if (uid === userId) return false;
    const s = scoreFromRow(r);
    if (s < minScore || s > maxScore) return false;
    return true;
  });

  const myPower = await getPvpPower(ctx, userId);
  const targets = [];
  for (const r of candidates) {
    const defenderId = Number(r.user_id);
    const sameTargetMs = await getSameTargetCooldownMs(ctx, userId, defenderId);
    if (sameTargetMs > 0) continue;
    const protectionMs = await getProtectionRemainingMs(ctx, defenderId);
    if (protectionMs > 0) continue;

    const defPower = await getPvpPower(ctx, defenderId);
    const A = myPower.powerAttack;
    const D = defPower.powerDefense;
    const S0 = A + D <= 0 ? 0.5 : A / (A + D);

    const pvpScore = Number(r.pvp_score ?? 1000);
    const row = await db.query(
      'SELECT pvp_score FROM pvp_stats WHERE user_id = ?',
      [defenderId]
    ).then(([rows]) => rows?.[0]);
    const defenderPvpScore = Number(row?.pvp_score ?? 1000);

    targets.push({
      user_id: defenderId,
      pseudo: r.pseudo ?? r.email ?? `Joueur ${defenderId}`,
      score: scoreFromRow(r),
      pvp_score: defenderPvpScore,
      success_probability_s0: Math.round(S0 * 10000) / 10000,
    });
  }
  return targets;
}

/** Probabilité de détection par le défenseur : P = clamp(0.10 + 0.80*D/(D+A), 0.10, 0.90). */
function detectionProbability(A, D) {
  if (A + D <= 0) return 0.5;
  const p = 0.1 + 0.8 * (D / (A + D));
  return Math.max(0.1, Math.min(0.9, p));
}

/** Créer une attaque. Snapshot A, D; S0 = A/(A+D); détection aléatoire. */
export async function createAttack(ctx, attackerId, defenderId, A, D) {
  const db = getDb(ctx);
  const S0 = A + D <= 0 ? 0.5 : A / (A + D);
  const now = Date.now();
  const resolveAt = now + 30 * 60 * 1000;
  const id = crypto.randomUUID();
  const detected = Math.random() < detectionProbability(A, D) ? 1 : 0;
  try {
    await db.query(
      `INSERT INTO pvp_attacks (id, attacker_id, defender_id, status, started_at, resolve_at,
        attack_power_snapshot, defense_power_snapshot, attacker_spend, defender_spend, success_probability, detected)
       VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, 0, 0, ?, ?)`,
      [id, attackerId, defenderId, now, resolveAt, A, D, S0, detected]
    );
  } catch (e) {
    if (e.code === 'ER_BAD_FIELD_ERROR') {
      await db.query(
        `INSERT INTO pvp_attacks (id, attacker_id, defender_id, status, started_at, resolve_at,
          attack_power_snapshot, defense_power_snapshot, attacker_spend, defender_spend, success_probability)
         VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, 0, 0, ?)`,
        [id, attackerId, defenderId, now, resolveAt, A, D, S0]
      );
    } else throw e;
  }
  return { id, started_at: now, resolve_at: resolveAt, success_probability: S0, detected };
}

/** Récupérer une attaque par id. */
export async function getAttackById(ctx, id) {
  const db = getDb(ctx);
  const [rows] = await db.query(
    `SELECT id, attacker_id, defender_id, status, started_at, resolve_at,
            attack_power_snapshot, defense_power_snapshot, attacker_spend, defender_spend,
            success_probability, result, reputation_stolen, detected
     FROM pvp_attacks WHERE id = ?`,
    [id]
  );
  return rows?.[0] ?? null;
}

/** Recalcul S avec dépenses : S = clamp(S0 + 0.25*ln(1+x) - 0.25*ln(1+y), 0.15, 0.85). */
function recalcSuccessProbability(S0, attackerSpend, defenderSpend, repHourlyAttacker, repHourlyDefender) {
  const x = repHourlyAttacker <= 0 ? 0 : attackerSpend / repHourlyAttacker;
  const y = repHourlyDefender <= 0 ? 0 : defenderSpend / repHourlyDefender;
  let S = S0 + 0.25 * Math.log(1 + x) - 0.25 * Math.log(1 + y);
  S = Math.max(0.15, Math.min(0.85, S));
  return S;
}

/** Investir dans une attaque (attaquant ou défenseur). Déduit réputation, met à jour spend et success_probability. */
export async function investInAttack(ctx, attackId, userId, amount, role) {
  const db = getDb(ctx);
  const attack = await getAttackById(ctx, attackId);
  if (!attack || attack.status !== 'pending') return { error: 'attack_not_found_or_resolved' };
  if (Number(attack.resolve_at) <= Date.now()) return { error: 'attack_already_ended' };
  const isAttacker = role === 'attacker';
  if (!isAttacker && role !== 'defender') return { error: 'invalid_role' };
  const authorizedId = isAttacker ? Number(attack.attacker_id) : Number(attack.defender_id);
  if (authorizedId !== userId) return { error: 'not_attacker_or_defender' };

  const amountInt = Math.max(0, Math.floor(Number(amount) || 0));
  if (amountInt <= 0) return { error: 'invalid_amount' };

  const company = await companyRepository.getCompanyByUserId(ctx, userId);
  const repCurrent = Number(company?.reputation_points ?? 0);
  if (repCurrent < amountInt) return { error: 'insufficient_reputation' };

  const S0 = Number(attack.success_probability);
  const attackerSpend = Number(attack.attacker_spend ?? 0);
  const defenderSpend = Number(attack.defender_spend ?? 0);
  let newAttackerSpend = attackerSpend;
  let newDefenderSpend = defenderSpend;
  if (isAttacker) newAttackerSpend += amountInt;
  else newDefenderSpend += amountInt;

  const attackerId = Number(attack.attacker_id);
  const defenderId = Number(attack.defender_id);
  const { getProductionRatesForUser } = await import('../controllers/game.controller.js');
  const prodAtt = await getProductionRatesForUser(ctx, attackerId);
  const prodDef = await getProductionRatesForUser(ctx, defenderId);
  const repHourlyAttacker = (prodAtt?.reputationPerSec ?? 0) * 3600;
  const repHourlyDefender = (prodDef?.reputationPerSec ?? 0) * 3600;

  const maxAttacker = Math.floor(0.5 * repHourlyAttacker);
  const maxDefender = Math.floor(0.35 * repHourlyDefender);
  if (isAttacker && newAttackerSpend > maxAttacker) return { error: 'cap_attacker_exceeded' };
  if (!isAttacker && newDefenderSpend > maxDefender) return { error: 'cap_defender_exceeded' };

  const newProb = recalcSuccessProbability(S0, newAttackerSpend, newDefenderSpend, repHourlyAttacker, repHourlyDefender);

  await db.query(
    `UPDATE companies SET reputation_points = reputation_points - ? WHERE user_id = ?`,
    [amountInt, userId]
  );
  await db.query(
    `UPDATE pvp_attacks SET attacker_spend = ?, defender_spend = ?, success_probability = ? WHERE id = ?`,
    [newAttackerSpend, newDefenderSpend, newProb, attackId]
  );
  return { success_probability: newProb, attacker_spend: newAttackerSpend, defender_spend: newDefenderSpend };
}

/** Attaques à résoudre (pending, resolve_at <= now). */
export async function getPendingResolutions(ctx) {
  const db = getDb(ctx);
  const now = Date.now();
  const [rows] = await db.query(
    `SELECT id, attacker_id, defender_id, attack_power_snapshot, defense_power_snapshot,
            attacker_spend, defender_spend, success_probability
     FROM pvp_attacks
     WHERE status = 'pending' AND resolve_at <= ?`,
    [now]
  );
  return rows ?? [];
}

/** Mettre à jour le résultat d'une attaque et appliquer transfert + stats + Elo. */
export async function resolveAttack(ctx, attackId, success, connection) {
  const db = connection ?? getDb(ctx);
  const [rows] = await db.query(
    `SELECT id, attacker_id, defender_id, success_probability FROM pvp_attacks WHERE id = ? AND status = 'pending'`,
    [attackId]
  );
  const attack = rows?.[0];
  if (!attack) return;

  const attackerId = Number(attack.attacker_id);
  const defenderId = Number(attack.defender_id);
  const prob = Number(attack.success_probability);

  let reputationStolen = 0;
  if (success) {
    const defCompany = await companyRepository.getCompanyByUserId(ctx, defenderId);
    const { getProductionRatesForUser } = await import('../controllers/game.controller.js');
    const prodDef = await getProductionRatesForUser(ctx, defenderId);
    const repHourlyDef = (prodDef?.reputationPerSec ?? 0) * 3600;
    const repCurrent = Number(defCompany?.reputation_points ?? 0);
    reputationStolen = Math.min(repHourlyDef, repCurrent);
    reputationStolen = Math.max(0, Math.floor(reputationStolen));

    if (reputationStolen > 0) {
      await db.query(
        'UPDATE companies SET reputation_points = reputation_points - ? WHERE user_id = ?',
        [reputationStolen, defenderId]
      );
      await db.query(
        'UPDATE companies SET reputation_points = reputation_points + ? WHERE user_id = ?',
        [reputationStolen, attackerId]
      );
    }
  }

  await db.query(
    `UPDATE pvp_attacks SET status = 'resolved', result = ?, reputation_stolen = ? WHERE id = ?`,
    [success ? 'success' : 'fail', reputationStolen, attackId]
  );

  const K = 20;
  const getExpected = (myScore, oppScore) => 1 / (1 + Math.pow(10, (oppScore - myScore) / 400));

  const [[attackerStats]] = await db.query(
    'SELECT pvp_score FROM pvp_stats WHERE user_id = ?',
    [attackerId]
  );
  const [[defenderStats]] = await db.query(
    'SELECT pvp_score FROM pvp_stats WHERE user_id = ?',
    [defenderId]
  );
  const attackerScore = Number(attackerStats?.pvp_score ?? 1000);
  const defenderScore = Number(defenderStats?.pvp_score ?? 1000);

  if (success) {
    const expectedAtt = getExpected(attackerScore, defenderScore);
    const newAtt = Math.round(attackerScore + K * (1 - expectedAtt));
    const expectedDef = getExpected(defenderScore, attackerScore);
    const newDef = Math.round(defenderScore + K * (0 - expectedDef));
    await db.query(
      `INSERT INTO pvp_stats (user_id, pvp_score, attacks_won, total_reputation_stolen)
       VALUES (?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         pvp_score = VALUES(pvp_score),
         attacks_won = attacks_won + 1,
         total_reputation_stolen = total_reputation_stolen + VALUES(total_reputation_stolen)`,
      [attackerId, Math.max(1, newAtt), reputationStolen]
    );
    await db.query(
      `INSERT INTO pvp_stats (user_id, pvp_score, attacks_lost, total_reputation_lost)
       VALUES (?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         pvp_score = VALUES(pvp_score),
         attacks_lost = attacks_lost + 1,
         total_reputation_lost = total_reputation_lost + VALUES(total_reputation_lost)`,
      [defenderId, Math.max(1, newDef), reputationStolen]
    );
  } else {
    const expectedAtt = getExpected(attackerScore, defenderScore);
    const newAtt = Math.round(attackerScore + K * (0 - expectedAtt));
    const expectedDef = getExpected(defenderScore, attackerScore);
    const newDef = Math.round(defenderScore + K * (1 - expectedDef));
    await db.query(
      `INSERT INTO pvp_stats (user_id, pvp_score, attacks_lost)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE pvp_score = VALUES(pvp_score), attacks_lost = attacks_lost + 1`,
      [attackerId, Math.max(1, newAtt)]
    );
    await db.query(
      `INSERT INTO pvp_stats (user_id, pvp_score, attacks_won)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE pvp_score = VALUES(pvp_score), attacks_won = attacks_won + 1`,
      [defenderId, Math.max(1, newDef)]
    );
    const injuredChance = 0.3;
    if (Math.random() < injuredChance) {
      try {
        const injuredUntil = Date.now() + 2 * 3600 * 1000;
        await db.query(
          `INSERT INTO pvp_stats (user_id, injured_until) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE injured_until = GREATEST(COALESCE(injured_until, 0), ?)`,
          [attackerId, injuredUntil, injuredUntil]
        );
      } catch (e) {
        if (e.code !== 'ER_BAD_FIELD_ERROR') throw e;
      }
    }
  }
}
