/**
 * Bureaux : coût doublé à chaque achat, augmente la limite d'employés.
 */

export const BASE_EMPLOYEE_CAP = 20;

export const OFFICE_CONFIG = {
  small: {
    key: 'small',
    name: 'Petits Bureaux',
    capIncrease: 10,
    cost: { euros_cents: 100000, skill: 0, reputation: 0 },
    costMult: 2,
    maxPurchases: 3,
  },
  medium: {
    key: 'medium',
    name: 'Bureaux moyens',
    capIncrease: 15,
    cost: { euros_cents: 200000, skill: 200, reputation: 0 },
    costMult: 2,
    maxPurchases: 3,
  },
  large: {
    key: 'large',
    name: 'Grand Bureaux',
    capIncrease: 20,
    cost: { euros_cents: 400000, skill: 1000, reputation: 25 },
    costMult: 2,
    maxPurchases: null,
  },
  salle_pause: {
    key: 'salle_pause',
    name: 'Salle de pause',
    capIncrease: 0,
    effectDescription: '+2% Production des Commerciaux',
    cost: { euros_cents: 400000, skill: 0, reputation: 0 },
    costMult: 2,
    maxPurchases: null,
    productionBonus: { commercial: 0.02 },
  },
  cafeteria: {
    key: 'cafeteria',
    name: 'Cafeteria',
    capIncrease: 0,
    effectDescription: '+2% Production des Ingénieurs',
    cost: { euros_cents: 0, skill: 1000, reputation: 0 },
    costMult: 2,
    maxPurchases: null,
    productionBonus: { engineer: 0.02 },
  },
  open_space: {
    key: 'open_space',
    name: 'Open Space',
    capIncrease: 0,
    effectDescription: '+2% Production des Responsables Marketing',
    cost: { euros_cents: 0, skill: 0, reputation: 200 },
    costMult: 2,
    maxPurchases: null,
    productionBonus: { marketing: 0.02 },
  },
};

export function getNextOfficeCost(key, currentQty) {
  const cfg = OFFICE_CONFIG[key];
  if (!cfg) return { euros_cents: 0, skill: 0, reputation: 0 };
  const mult = cfg.costMult ** currentQty;
  return {
    euros_cents: Math.floor((cfg.cost.euros_cents || 0) * mult),
    skill: Math.floor((cfg.cost.skill || 0) * mult),
    reputation: Math.floor((cfg.cost.reputation || 0) * mult),
  };
}

export function getEmployeeCap(offices, projectCapBonus = 0) {
  let cap = BASE_EMPLOYEE_CAP;
  const small = (offices?.small_offices ?? 0) || 0;
  const medium = (offices?.medium_offices ?? 0) || 0;
  const large = (offices?.large_offices ?? 0) || 0;
  cap += (OFFICE_CONFIG.small?.capIncrease ?? 0) * small;
  cap += (OFFICE_CONFIG.medium?.capIncrease ?? 0) * medium;
  cap += (OFFICE_CONFIG.large?.capIncrease ?? 0) * large;
  cap += projectCapBonus;
  return cap;
}

/** Bonus de production par type (commercial, engineer, marketing) : 1 + somme des (qty * rate). */
export function getOfficeProductionBonuses(offices) {
  const commercial = 1 + (offices?.salle_pause_offices ?? 0) * (OFFICE_CONFIG.salle_pause?.productionBonus?.commercial ?? 0);
  const engineer = 1 + (offices?.cafeteria_offices ?? 0) * (OFFICE_CONFIG.cafeteria?.productionBonus?.engineer ?? 0);
  const marketing = 1 + (offices?.open_space_offices ?? 0) * (OFFICE_CONFIG.open_space?.productionBonus?.marketing ?? 0);
  return { commercial, engineer, marketing };
}
