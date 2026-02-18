import { getDb } from '../lib/getDb.js';
import { getString } from '../lib/ServerSettings.js';
import * as talentNodeRepository from '../repositories/talentNode.repository.js';
import * as pvpRepository from '../repositories/pvp.repository.js';
import * as rankingRepository from '../repositories/ranking.repository.js';

async function ensurePvpEnabled(request, reply) {
  const db = getDb(request);
  const enablePvp = (await getString(db, 'enable_pvp', '0')) === '1';
  if (!enablePvp) {
    reply.status(400).send({ error: 'pvp_disabled' });
    return false;
  }
  return true;
}

async function ensureCyberDoctrine(request, reply) {
  const userId = request.user?.userId;
  const keyNames = await talentNodeRepository.getCompanyTalentNodeKeyNames(request, userId);
  if (!keyNames.includes('cyber_doctrine')) {
    reply.status(403).send({ error: 'cyber_doctrine_required' });
    return false;
  }
  return true;
}

/** GET /api/pvp/status — statut PvP du joueur (niveaux, puissances, cooldowns, attaque en cours). */
export async function status(request, reply) {
  if (!(await ensurePvpEnabled(request, reply))) return;
  if (!(await ensureCyberDoctrine(request, reply))) return;
  const userId = request.user?.userId;
  const db = getDb(request);

  const power = await pvpRepository.getPvpPower(request, userId);
  const cooldownRemainingMs = await pvpRepository.getCooldownRemainingMs(request, userId);
  const protectionRemainingMs = await pvpRepository.getProtectionRemainingMs(request, userId);
  const activeAsAttacker = await pvpRepository.getActiveAttackAsAttacker(request, userId);
  const activeAsDefender = await pvpRepository.getActiveAttackAsDefender(request, userId);

  let injuredUntil = null;
  try {
    const [rows] = await db.query('SELECT injured_until FROM pvp_stats WHERE user_id = ?', [userId]);
    injuredUntil = rows?.[0]?.injured_until ?? null;
  } catch {
    // colonne peut être absente avant migration
  }

  const state = {
    enablePvp: true,
    unlocked: true,
    hackingLevel: power.hackingLevel,
    cyberLevel: power.cyberLevel,
    powerAttack: power.powerAttack,
    powerDefense: power.powerDefense,
    cooldownRemainingMs,
    protectionRemainingMs,
    injuredUntil: injuredUntil != null ? Number(injuredUntil) : null,
    activeAttack: null,
    activeDefense: null,
  };

  if (activeAsAttacker) {
    state.activeAttack = {
      id: activeAsAttacker.id,
      defender_id: activeAsAttacker.defender_id,
      started_at: Number(activeAsAttacker.started_at),
      resolve_at: Number(activeAsAttacker.resolve_at),
      success_probability: Number(activeAsAttacker.success_probability),
      attacker_spend: Number(activeAsAttacker.attacker_spend ?? 0),
      defender_spend: Number(activeAsAttacker.defender_spend ?? 0),
    };
  }
  if (activeAsDefender) {
    state.activeDefense = {
      id: activeAsDefender.id,
      attacker_id: activeAsDefender.attacker_id,
      started_at: Number(activeAsDefender.started_at),
      resolve_at: Number(activeAsDefender.resolve_at),
      success_probability: Number(activeAsDefender.success_probability),
      detected: Number(activeAsDefender.detected ?? 0) === 1,
      attacker_spend: Number(activeAsDefender.attacker_spend ?? 0),
      defender_spend: Number(activeAsDefender.defender_spend ?? 0),
    };
  }

  return reply.send(state);
}

/** GET /api/pvp/history — historique des attaques et défenses résolues. */
export async function history(request, reply) {
  if (!(await ensurePvpEnabled(request, reply))) return;
  if (!(await ensureCyberDoctrine(request, reply))) return;
  const userId = request.user?.userId;
  const attacks = await pvpRepository.getAttackHistory(request, userId);
  const defenses = await pvpRepository.getDefenseHistory(request, userId);
  return reply.send({ attacks, defenses });
}

/** GET /api/pvp/targets — cibles disponibles pour attaque. */
export async function targets(request, reply) {
  if (!(await ensurePvpEnabled(request, reply))) return;
  if (!(await ensureCyberDoctrine(request, reply))) return;
  const userId = request.user?.userId;

  const ranking = await rankingRepository.getRanking(request);
  const myRow = ranking.find((r) => Number(r.user_id) === userId);
  const myScore = myRow ? pvpRepository.scoreFromRow(myRow) : 0;
  let myPvpScore = 1000;
  try {
    const db = getDb(request);
    const [rows] = await db.query('SELECT pvp_score FROM pvp_stats WHERE user_id = ?', [userId]);
    if (rows?.[0]) myPvpScore = Number(rows[0].pvp_score);
  } catch {}

  const list = await pvpRepository.getTargets(request, userId, myScore, myPvpScore);
  return reply.send({ targets: list });
}

/** POST /api/pvp/attack — lancer une attaque. Body: { defender_id }. */
export async function launchAttack(request, reply) {
  if (!(await ensurePvpEnabled(request, reply))) return;
  if (!(await ensureCyberDoctrine(request, reply))) return;
  const userId = request.user?.userId;
  const defenderId = Number(request.body?.defender_id);
  if (!defenderId || defenderId === userId) {
    return reply.status(400).send({ error: 'invalid_defender' });
  }

  const power = await pvpRepository.getPvpPower(request, userId);
  if (power.hackingLevel < 1) {
    return reply.status(400).send({ error: 'hacking_level_required' });
  }
  if (power.hackingLevel > power.cyberLevel + 2) {
    return reply.status(400).send({ error: 'hacking_level_constraint' });
  }

  const cooldownMs = await pvpRepository.getCooldownRemainingMs(request, userId);
  if (cooldownMs > 0) {
    return reply.status(400).send({ error: 'cooldown_4h', cooldownRemainingMs: cooldownMs });
  }
  const sameTargetMs = await pvpRepository.getSameTargetCooldownMs(request, userId, defenderId);
  if (sameTargetMs > 0) {
    return reply.status(400).send({ error: 'same_target_12h', cooldownRemainingMs: sameTargetMs });
  }
  const protectionMs = await pvpRepository.getProtectionRemainingMs(request, defenderId);
  if (protectionMs > 0) {
    return reply.status(400).send({ error: 'defender_protected_8h' });
  }

  const defPower = await pvpRepository.getPvpPower(request, defenderId);
  const A = power.powerAttack;
  const D = defPower.powerDefense;
  const attack = await pvpRepository.createAttack(request, userId, defenderId, A, D);
  return reply.send({
    attack: {
      id: attack.id,
      defender_id: defenderId,
      started_at: attack.started_at,
      resolve_at: attack.resolve_at,
      success_probability: attack.success_probability,
    },
  });
}

/** POST /api/pvp/attack/:id/invest — investir réputation dans une attaque. Body: { amount }. */
export async function invest(request, reply) {
  if (!(await ensurePvpEnabled(request, reply))) return;
  if (!(await ensureCyberDoctrine(request, reply))) return;
  const userId = request.user?.userId;
  const attackId = request.params?.id;
  const amount = request.body?.amount;
  if (!attackId) return reply.status(400).send({ error: 'attack_id_required' });

  const attack = await pvpRepository.getAttackById(request, attackId);
  if (!attack) return reply.status(404).send({ error: 'attack_not_found' });
  const isAttacker = Number(attack.attacker_id) === userId;
  const isDefender = Number(attack.defender_id) === userId;
  if (!isAttacker && !isDefender) return reply.status(403).send({ error: 'not_attacker_or_defender' });
  const role = isAttacker ? 'attacker' : 'defender';

  const result = await pvpRepository.investInAttack(request, attackId, userId, amount, role);
  if (result.error) {
    const code = result.error === 'insufficient_reputation' ? 402 : 400;
    return reply.status(code).send({ error: result.error });
  }
  return reply.send({
    success_probability: result.success_probability,
    attacker_spend: result.attacker_spend,
    defender_spend: result.defender_spend,
  });
}

/** GET /api/pvp/attack/:id — détail d'une attaque (si on est attaquant ou défenseur). */
export async function getAttack(request, reply) {
  if (!(await ensurePvpEnabled(request, reply))) return;
  const userId = request.user?.userId;
  const attackId = request.params?.id;
  const attack = await pvpRepository.getAttackById(request, attackId);
  if (!attack) return reply.status(404).send({ error: 'attack_not_found' });
  const isAttacker = Number(attack.attacker_id) === userId;
  const isDefender = Number(attack.defender_id) === userId;
  if (!isAttacker && !isDefender) return reply.status(403).send({ error: 'forbidden' });
  return reply.send({
    id: attack.id,
    attacker_id: attack.attacker_id,
    defender_id: attack.defender_id,
    status: attack.status,
    started_at: Number(attack.started_at),
    resolve_at: Number(attack.resolve_at),
    success_probability: Number(attack.success_probability),
    attacker_spend: Number(attack.attacker_spend ?? 0),
    defender_spend: Number(attack.defender_spend ?? 0),
    result: attack.result,
    reputation_stolen: attack.reputation_stolen != null ? Number(attack.reputation_stolen) : null,
    detected: Number(attack.detected ?? 0) === 1,
  });
}
