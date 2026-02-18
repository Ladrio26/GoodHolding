/**
 * Configuration des employés : coûts évolutifs, production par niveau, effets.
 * Coût au niveau n (pour acheter le n-ième) = base * (multiplier ^ (n-1))
 * Production totale avec N employés (sans bonus) :
 *   base_per_h * (prod_mult ^ (N-1))
 * c'est-à-dire +20% sur la production globale à chaque nouvel employé.
 */

import { getOfficeProductionBonuses } from './offices.js';

const PER_HOUR_TO_PER_SEC = 1 / 3600;

export const EMPLOYEE_CONFIG = {
  commercial: {
    name: 'Commercial',
    cost: { euros_cents: 6000, skill: 10, reputation: 0 },
    cost_mult: 1.5,
    production: { euros_per_hour: 1440, skill_per_hour: 0, reputation_per_hour: 0 },
    prod_mult: 1.2,
    cost_evolution: '+50% par niveau',
    prod_evolution: '+20% par niveau',
    boosted_by: 'service_manager',
    boost_per_level: 0.1,
  },
  engineer: {
    name: 'Ingénieur',
    cost: { euros_cents: 4800, skill: 15, reputation: 0 },
    cost_mult: 1.6,
    production: { euros_per_hour: 0, skill_per_hour: 960, reputation_per_hour: 0 },
    prod_mult: 1.2,
    cost_evolution: '+60% par niveau',
    prod_evolution: '+20% par niveau',
    boosted_by: 'cto',
    boost_per_level: 0.1,
  },
  marketing: {
    name: 'Responsable Marketing',
    cost: { euros_cents: 22500, skill: 75, reputation: 20 },
    cost_mult: 1.5,
    production: { euros_per_hour: 0, skill_per_hour: 0, reputation_per_hour: 80 },
    prod_mult: 1.2,
    cost_evolution: '+50% par niveau',
    prod_evolution: '+20% par niveau',
    boosted_by: 'expert',
    boost_per_level: 0.1,
  },
  service_manager: {
    name: 'Chef de service',
    cost: { euros_cents: 150000, skill: 300, reputation: 0 },
    cost_mult: 2,
    production: null,
    cost_evolution: '+100% par niveau',
    prod_evolution: '+5% production Commercial par niveau',
    boosts: 'commercial',
    boost_per_level: 0.05,
  },
  cto: {
    name: 'Directeur technique',
    cost: { euros_cents: 100000, skill: 500, reputation: 0 },
    cost_mult: 2,
    production: null,
    cost_evolution: '+100% par niveau',
    prod_evolution: '+5% production Ingénieurs par niveau',
    boosts: 'engineer',
    boost_per_level: 0.05,
  },
  expert: {
    name: 'Expert',
    cost: { euros_cents: 150000, skill: 500, reputation: 100 },
    cost_mult: 2,
    production: null,
    cost_evolution: '+100% par niveau',
    prod_evolution: '+5% production Responsables Marketing par niveau',
    boosts: 'marketing',
    boost_per_level: 0.05,
  },
  researcher: {
    name: 'Chercheur',
    cost: { euros_cents: 10000, skill: 30, reputation: 0 },
    cost_mult: 2,
    production: null,
    cost_evolution: '+100% par niveau',
    prod_evolution: 'Durée projets × 1/(1+N)',
    project_duration_factor: true, // duration * 1/(1+N)
  },
  project_manager: {
    name: 'Chef de projet',
    cost: { euros_cents: 100000, skill: 5000, reputation: 500 },
    cost_mult: 2,
    production: null,
    cost_evolution: '+100% par niveau',
    prod_evolution: '+1% production globale par Chef de projet',
    cap_base: 2, // cap augmenté uniquement via le projet Chef de projets
  },
};

/**
 * Coût pour acheter le prochain employé (niveau = qty actuel, on achète le qty+1 ème).
 */
export function getNextCost(keyName, currentQty) {
  const cfg = EMPLOYEE_CONFIG[keyName];
  if (!cfg) return { euros_cents: 0, skill: 0, reputation: 0 };
  const mult = cfg.cost_mult ** currentQty;
  return {
    euros_cents: Math.floor((cfg.cost.euros_cents || 0) * mult),
    skill: Math.floor((cfg.cost.skill || 0) * mult),
    reputation: Math.floor((cfg.cost.reputation || 0) * mult),
  };
}

/**
 * Production par seconde pour un type productif (commercial, engineer, marketing).
 * Total avec N employés (sans bonus) = base_per_sec * (prod_mult ^ (N-1))
 * → la production globale augmente de +prod_mult à chaque nouvel employé.
 */
export function getProductionPerSec(keyName, qty) {
  const cfg = EMPLOYEE_CONFIG[keyName];
  if (!cfg || !cfg.production || qty <= 0) return { euros: 0, skill: 0, reputation: 0 };
  const mult = cfg.prod_mult;
  const factor = mult ** (qty - 1); // N ≥ 1 → prod = base * mult^(N-1)
  return {
    euros: ((cfg.production.euros_per_hour || 0) * PER_HOUR_TO_PER_SEC * factor),
    skill: ((cfg.production.skill_per_hour || 0) * PER_HOUR_TO_PER_SEC * factor),
    reputation: ((cfg.production.reputation_per_hour || 0) * PER_HOUR_TO_PER_SEC * factor),
  };
}

/**
 * Production totale (euros, skill, reputation par seconde) en prenant en compte les boosts
 * (Chef de service, CTO, Expert) et optionnellement les bonus bureaux (Salle de pause, Cafeteria, Open Space).
 */
export function computeTotalProduction(qtyByKey, offices = null) {
  const commercialQty = qtyByKey.commercial ?? 0;
  const engineerQty = qtyByKey.engineer ?? 0;
  const marketingQty = qtyByKey.marketing ?? 0;
  const serviceManagerQty = qtyByKey.service_manager ?? 0;
  const ctoQty = qtyByKey.cto ?? 0;
  const expertQty = qtyByKey.expert ?? 0;

  let commercialBoost = 1 + serviceManagerQty * 0.05;
  let engineerBoost = 1 + ctoQty * 0.05;
  let marketingBoost = 1 + expertQty * 0.05;

  if (offices) {
    const officeBonus = getOfficeProductionBonuses(offices);
    commercialBoost *= officeBonus.commercial;
    engineerBoost *= officeBonus.engineer;
    marketingBoost *= officeBonus.marketing;
  }

  const commercialProd = getProductionPerSec('commercial', commercialQty);
  const engineerProd = getProductionPerSec('engineer', engineerQty);
  const marketingProd = getProductionPerSec('marketing', marketingQty);

  return {
    eurosPerSec: commercialProd.euros * commercialBoost,
    skillPerSec: engineerProd.skill * engineerBoost,
    reputationPerSec: marketingProd.reputation * marketingBoost,
    commercialBoost,
    engineerBoost,
    marketingBoost,
  };
}

/**
 * Production affichée (par heure) pour le frontend.
 */
export function getProductionPerHour(keyName, qty) {
  const cfg = EMPLOYEE_CONFIG[keyName];
  if (!cfg || !cfg.production || qty <= 0) return { euros: 0, skill: 0, reputation: 0 };
  const mult = cfg.prod_mult;
  const factor = mult ** (qty - 1); // même logique que getProductionPerSec
  return {
    euros: Math.round((cfg.production.euros_per_hour || 0) * factor),
    skill: Math.round((cfg.production.skill_per_hour || 0) * factor),
    reputation: Math.round((cfg.production.reputation_per_hour || 0) * factor),
  };
}

/**
 * Production par heure pour un type productif, avec tous les bonus :
 * - boosts Chef de service/CTO/Expert, bureaux (salle pause, cafeteria, open space)
 * - projets/spécialisations (prod_euros, prod_skill, prod_rep, prod_global, prod_exponential)
 * - chefs de projet (+10% production globale chacun)
 * @param {object} [options.offices] - bureaux pour bonus Salle de pause/Cafeteria/Open Space
 * @param {number} [options.projectManagerQty] - nombre de chefs de projet (toutes entreprises) pour +1% chacun
 * @param {number} [options.totalEmployeesForUser] - total employés du joueur (toutes entreprises) pour bonus exponentiel
 */
export function getProductionPerHourWithBonuses(
  keyName,
  qtyByKey,
  mergedBonuses,
  options = {}
) {
  const raw = getProductionPerHour(keyName, qtyByKey[keyName] ?? 0);
  if (!raw || ((raw.euros ?? 0) === 0 && (raw.skill ?? 0) === 0 && (raw.reputation ?? 0) === 0)) {
    return { euros: 0, skill: 0, reputation: 0 };
  }
  let boost = 1;
  if (keyName === 'commercial') boost = 1 + (qtyByKey.service_manager ?? 0) * 0.05;
  else if (keyName === 'engineer') boost = 1 + (qtyByKey.cto ?? 0) * 0.05;
  else if (keyName === 'marketing') boost = 1 + (qtyByKey.expert ?? 0) * 0.05;

  const officeBonus = options.offices ? getOfficeProductionBonuses(options.offices) : null;
  if (officeBonus) {
    if (keyName === 'commercial') boost *= officeBonus.commercial;
    else if (keyName === 'engineer') boost *= officeBonus.engineer;
    else if (keyName === 'marketing') boost *= officeBonus.marketing;
  }

  const prodEurosMult = mergedBonuses?.prodEurosMultiplier ?? 1;
  const prodSkillMult = mergedBonuses?.prodSkillMultiplier ?? 1;
  const prodRepMult = mergedBonuses?.prodRepMultiplier ?? 1;
  const globalMult = mergedBonuses?.productionGlobalMultiplier ?? 1;
  const repMult = mergedBonuses?.reputationMultiplier ?? 1;
  const totalEmployees = options.totalEmployeesForUser ?? Object.values(qtyByKey).reduce((s, q) => s + (Number(q) || 0), 0);
  const exponentialBonus = (mergedBonuses?.prodExponentialPer50 ?? 0) * Math.floor(totalEmployees / 50);
  const prodGlobalMult = 1 + exponentialBonus;
  const projectManagerMult = 1 + 0.01 * (options.projectManagerQty ?? 0);

  let euros = (raw.euros ?? 0) * boost * prodEurosMult * globalMult * prodGlobalMult * projectManagerMult;
  let skill = (raw.skill ?? 0) * boost * prodSkillMult * globalMult * prodGlobalMult * projectManagerMult;
  let reputation = (raw.reputation ?? 0) * boost * prodRepMult * globalMult * prodGlobalMult * projectManagerMult;
  if (keyName === 'marketing') reputation *= repMult;

  return {
    euros: Math.round(euros),
    skill: Math.round(skill),
    reputation: Math.round(reputation),
  };
}
