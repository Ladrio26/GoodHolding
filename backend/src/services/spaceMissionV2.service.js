/**
 * Logique missions V2 (zones + traits) : probas, gains, dégâts.
 * Utilisé quand mission.zone_id est défini.
 */

import { getPerkById, getFlawById } from '../config/spaceTraits.js';
import { BASE_PROBAS, GAIN_MULTIPLIER, LOOT_PROFILE, WHEEL_TICKETS, BASE_ROCKET_LEVEL_LOSS_MAX } from '../config/spaceZones.js';

const LOST_MIN_GLOBAL = 10;
const INTACT_MIN_IMPOSSIBLE = 5;
const INTACT_MIN_OTHER = 10;

function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function isDangerZone(difficulty) {
  return difficulty === 'hard' || difficulty === 'impossible';
}

/** Agrège les modifs de risque (lost/damaged) depuis les traits des astronautes. */
function aggregateTraitEffects(astronauts, zone) {
  const danger = isDangerZone(zone?.difficulty);
  let deltaLost = 0;
  let deltaDamaged = 0;
  for (const a of astronauts) {
    const perk = a.perk_id ? getPerkById(a.perk_id) : null;
    const flaw = a.flaw_id ? getFlawById(a.flaw_id) : null;
    if (perk?.lostPct) deltaLost += perk.lostPct;
    if (perk?.lostPctDanger != null && danger) deltaLost += perk.lostPctDanger;
    if (flaw?.lostPct) deltaLost += flaw.lostPct;
    if (flaw?.damagedPct) deltaDamaged += flaw.damagedPct;
  }
  return { deltaLost, deltaDamaged };
}

/** Calcule les probas finales (intact, damaged, lost) après zone + durée + traits + clamps. */
export function computeOutcomeProbasV2(zone, durationHours, astronauts) {
  const base = zone?.intact != null ? { intact: zone.intact, damaged: zone.damaged, lost: zone.lost } : BASE_PROBAS[zone?.difficulty ?? 'medium'];
  let intact = base.intact ?? 25;
  let damaged = base.damaged ?? 50;
  let lost = base.lost ?? 25;

  const hours = Math.max(1, Math.floor(Number(durationHours) || 1));
  const deltaH = Math.max(0, hours - 1);
  intact -= deltaH * 2;
  damaged += deltaH * 2;
  intact = Math.max(0, intact);
  damaged = 100 - intact - lost;

  const { deltaLost, deltaDamaged } = aggregateTraitEffects(astronauts || [], zone);
  lost += deltaLost;
  damaged += deltaDamaged;
  intact -= (deltaLost + deltaDamaged);
  if (intact < 0) intact = 0;
  damaged = 100 - intact - lost;
  if (damaged < 0) damaged = 0;

  const minIntact = zone?.difficulty === 'impossible' ? INTACT_MIN_IMPOSSIBLE : INTACT_MIN_OTHER;
  lost = Math.max(LOST_MIN_GLOBAL, lost);
  intact = Math.max(minIntact, intact);
  damaged = 100 - intact - lost;
  if (damaged < 0) {
    intact = 100 - lost - 10;
    damaged = 10;
  }
  return { intact, damaged, lost };
}

/** Tirage outcome déterministe. */
export function rollOutcomeV2(missionId, zoneId, startAt, probs) {
  const seed = missionId + (typeof zoneId === 'string' ? zoneId.split('').reduce((a, c) => a + c.charCodeAt(0), 0) : zoneId || 0) + startAt;
  const r = seededRandom(seed) * 100;
  if (r < (probs.intact ?? 0)) return 'intact';
  if (r < (probs.intact ?? 0) + (probs.damaged ?? 0)) return 'damaged';
  return 'lost';
}

/** Bonus gains totaux (en %) depuis les traits. Chaque trait s'applique tel quel : +10% = +10% sur les gains. */
function totalGainBonusPct(astronauts, zone) {
  const danger = isDangerZone(zone?.difficulty ?? 'medium');
  let total = 0;
  for (const a of astronauts) {
    const perk = a.perk_id ? getPerkById(a.perk_id) : null;
    const flaw = a.flaw_id ? getFlawById(a.flaw_id) : null;
    if (perk?.gainTotalPct) total += perk.gainTotalPct;
    if (perk?.gainTotalPctDanger && danger) total += perk.gainTotalPctDanger;
    if (flaw?.gainTotalPct) total += flaw.gainTotalPct;
    if (flaw?.gainTotalPctDanger && danger) total += flaw.gainTotalPctDanger;
  }
  return total;
}

/** Multiplicateur de durée en fonction des traits (avantages/désavantages). */
export function getDurationMultiplierFromTraits(zone, astronauts) {
  const danger = isDangerZone(zone?.difficulty ?? 'medium');
  let totalPct = 0;
  for (const a of astronauts || []) {
    const perk = a.perk_id ? getPerkById(a.perk_id) : null;
    const flaw = a.flaw_id ? getFlawById(a.flaw_id) : null;
    if (perk?.durationPct != null) totalPct += perk.durationPct;
    if (danger && perk?.durationPctDanger != null) totalPct += perk.durationPctDanger;
    if (flaw?.durationPct != null) totalPct += flaw.durationPct;
  }
  const mult = 1 + totalPct / 100;
  // Clamp pour éviter les extrêmes : entre 0.5x et 2x
  return Math.max(0.5, Math.min(2, mult));
}

/** Bonus par ressource (eur/comp/rep) en ratio. */
function resourceBonusRatios(astronauts, zone) {
  const danger = isDangerZone(zone?.difficulty ?? 'medium');
  let eur = 0; let comp = 0; let rep = 0;
  for (const a of astronauts) {
    const perk = a.perk_id ? getPerkById(a.perk_id) : null;
    if (perk?.gainEurPct) eur += perk.gainEurPct / 100;
    if (perk?.gainEurPctDanger && danger) eur += perk.gainEurPctDanger / 100;
    if (perk?.gainCompPct) comp += perk.gainCompPct / 100;
    if (perk?.gainCompPctDanger && danger) comp += perk.gainCompPctDanger / 100;
    if (perk?.gainRepPct) rep += perk.gainRepPct / 100;
    if (perk?.gainRepPctDanger && danger) rep += perk.gainRepPctDanger / 100;
  }
  return { eur, comp, rep };
}

/** Durée max des missions V2 (heures). */
export const MAX_MISSION_DURATION_HOURS = 12;

/** Multiplicateur dégressif par durée : 1h→1, 2h→1.8, 3h→2.6, 4h→3.4, 5h→4.2, 6h→5, etc. (1 + (h-1)*0.8). */
export function getDurationMultiplier(hours) {
  const h = Math.max(1, Math.min(MAX_MISSION_DURATION_HOURS, Math.floor(Number(hours) || 1)));
  return 1 + (h - 1) * 0.8;
}

/** Calcule le loot final (eur, comp, rep) et tickets. Formule dégressive : plus la mission est longue, moins elle est rentable (multiplieur durée au lieu de h).
 * @param {number} [gainsMultiplier=0.5] - Multiplicateur global des gains (0.5 = divisé par 2, 1 = plein gains, etc.)
 */
export function computeLootV2(zone, durationHours, astronauts, rocketValueCents, prodEurPerSec, prodCompPerSec, prodRepPerSec, gainsMultiplier = 0.5) {
  const mult = GAIN_MULTIPLIER[zone?.difficulty ?? 'medium'];
  const profile = LOOT_PROFILE[zone?.difficulty ?? 'medium'] || { eur: 33, comp: 33, rep: 34 };
  const h = Math.max(1, Math.min(MAX_MISSION_DURATION_HOURS, Math.floor(Number(durationHours) || 1)));
  const durationMult = getDurationMultiplier(h);
  const eurosPerHour = (prodEurPerSec ?? 0) * 3600;
  const compPerHour = (prodCompPerSec ?? 0) * 3600;
  const repPerHour = (prodRepPerSec ?? 0) * 3600;
  const totalPerHour = eurosPerHour + compPerHour + repPerHour;
  if (totalPerHour <= 0) {
    return { rewardEur: 0, rewardComp: 0, rewardRep: 0, wheelTickets: WHEEL_TICKETS[zone?.difficulty] ?? 0 };
  }
  let baseTotal = totalPerHour * mult * durationMult;
  const bonusPct = totalGainBonusPct(astronauts || [], zone);
  baseTotal *= (1 + bonusPct / 100);
  /** Limite de stockage fusée = 5 × prix de la fusée (en €). */
  const rocketPriceEur = Number(rocketValueCents ?? 0) / 100;
  const capRocket = 5 * rocketPriceEur;
  const totalCapped = Math.min(baseTotal, totalPerHour * mult * durationMult, capRocket > 0 ? capRocket : baseTotal);
  const ratios = resourceBonusRatios(astronauts || [], zone);
  let weur = (profile.eur ?? 33) / 100 * (1 + (ratios.eur || 0));
  let wcomp = (profile.comp ?? 33) / 100 * (1 + (ratios.comp || 0));
  let wrep = (profile.rep ?? 34) / 100 * (1 + (ratios.rep || 0));
  const sum = weur + wcomp + wrep;
  if (sum > 0) {
    weur /= sum; wcomp /= sum; wrep /= sum;
  }
  /** Plafond par ressource : équivalent à (mult × durationMult) heures de production. */
  const maxEur = eurosPerHour * mult * durationMult;
  const maxComp = compPerHour * mult * durationMult;
  const maxRep = repPerHour * mult * durationMult;
  let rewardEur = Math.min(Math.floor(totalCapped * weur), Math.min(maxEur, capRocket > 0 ? capRocket : maxEur));
  let rewardComp = Math.min(Math.floor(totalCapped * wcomp), maxComp);
  let rewardRep = Math.min(Math.floor(totalCapped * wrep), maxRep);
  let wheelTickets = (zone?.difficulty === 'hard' || zone?.difficulty === 'impossible') ? (zone.difficulty === 'impossible' ? 5 : 1) : 0;
  const gainFactor = Number.isFinite(gainsMultiplier) && gainsMultiplier > 0 ? gainsMultiplier : 0.5;
  rewardEur = Math.floor(rewardEur * gainFactor);
  rewardComp = Math.floor(rewardComp * gainFactor);
  rewardRep = Math.floor(rewardRep * gainFactor);
  wheelTickets = Math.floor(wheelTickets * gainFactor);
  return { rewardEur, rewardComp, rewardRep, wheelTickets };
}

/** Perte de niveaux fusée en DAMAGED (base par difficulté + traits). */
export function rollRocketLevelLossV2(zone, astronauts, missionId, startAt) {
  const maxBase = BASE_ROCKET_LEVEL_LOSS_MAX[zone?.difficulty ?? 'medium'] ?? 2;
  let reductionPct = 0;
  const danger = isDangerZone(zone?.difficulty ?? 'medium');
  for (const a of astronauts) {
    const perk = a.perk_id ? getPerkById(a.perk_id) : null;
    if (perk?.rocketLevelLossPct) reductionPct += Math.abs(perk.rocketLevelLossPct);
    if (perk?.rocketLevelLossPctDanger && danger) reductionPct += Math.abs(perk.rocketLevelLossPctDanger);
  }
  let maxLoss = Math.max(0, Math.floor(maxBase * (1 - reductionPct / 100)));
  const seed = missionId + startAt + 23;
  const r = seededRandom(seed);
  const loss = Math.floor(r * (maxLoss + 1));
  const stabiliserSeed = missionId + startAt + 41;
  let ignoreLoss = false;
  for (const a of astronauts) {
    const perk = a.perk_id ? getPerkById(a.perk_id) : null;
    if (perk?.ignoreLevelLossChance && seededRandom(stabiliserSeed + a.id) * 100 < perk.ignoreLevelLossChance) {
      ignoreLoss = true;
      break;
    }
  }
  return ignoreLoss ? 0 : loss;
}

/** Détermine quels astronautes meurent en DAMAGED (ou tous en LOST). Retourne { lostIds, survivorIds }. */
export function rollAstronautDeathsV2(astronautList, outcome, missionId, startAt) {
  if (outcome === 'lost') {
    return { lostIds: astronautList.map((a) => a.id), survivorIds: [] };
  }
  if (outcome !== 'damaged') return { lostIds: [], survivorIds: astronautList.map((a) => a.id) };
  const lostIds = [];
  const survivorIds = [];
  for (const a of astronautList) {
    const perk = a.perk_id ? getPerkById(a.perk_id) : null;
    if (perk?.dieIfDamaged) {
      lostIds.push(a.id);
      continue;
    }
    let deathChance = 20;
    const flaw = a.flaw_id ? getFlawById(a.flaw_id) : null;
    if (flaw?.deathIfDamagedPct) deathChance += flaw.deathIfDamagedPct;
    const seed = missionId + startAt + a.id * 7;
    if (seededRandom(seed) * 100 < deathChance) lostIds.push(a.id);
    else survivorIds.push(a.id);
  }
  return { lostIds, survivorIds };
}
