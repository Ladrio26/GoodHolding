/**
 * Calcule les bonus de la holding à partir des upgrades achetés + bonus évènements.
 * - production_global : Formule * (1 + 0.01*N)
 * - hire_cost_reduction : Formule coût * 0.99^N
 * - project_duration_reduction : Formule durée * 0.99^N
 * - reputation_boost : Formule * (1 + 0.02*N)
 * - employee_cap : +1 par niveau (inchangé)
 * - event: prod_global, project_cost, employee_cap, reputation, treasury_passive
 * @param {Array<{ level: number, bonus_type: string, bonus_value: number }>} purchasedUpgrades - depuis holding_upgrades
 * @param {Array<{ bonus_type: string, value: number }>} eventBonuses - depuis holding_event_bonuses
 * @returns {{ productionGlobalMultiplier: number, hireCostReduction: number, projectDurationReduction: number, projectCostReduction: number, reputationMultiplier: number, talentGainMultiplier: number, employeeCapBonus: number, treasuryPassiveCentsPerSec: number }}
 */
export function computeHoldingBonuses(purchasedUpgrades, eventBonuses = []) {
  let productionGlobalSum = 0;
  let hireCostLevelSum = 0;
  let projectDurationLevelSum = 0;
  let projectCostReductionSum = 0;
  let reputationBoostSum = 0;
  let talentGainSum = 0;
  let employeeCapBonus = 0;
  let treasuryPassiveCentsPerSec = 0;

  for (const u of purchasedUpgrades ?? []) {
    const type = u.bonus_type ?? '';
    const value = Number(u.bonus_value) || 0;
    const level = Math.max(0, Number(u.level) || 0);

    if (type === 'production_global') {
      productionGlobalSum += 0.01 * level;
    } else if (type === 'hire_cost_reduction') {
      hireCostLevelSum += level;
    } else if (type === 'project_duration_reduction') {
      projectDurationLevelSum += level;
    } else if (type === 'reputation_boost') {
      reputationBoostSum += 0.02 * level;
    } else if (type === 'talent_gain') {
      talentGainSum += value * level;
    } else if (type === 'employee_cap') {
      employeeCapBonus += value * level;
    }
  }

  for (const e of eventBonuses ?? []) {
    const type = e.bonus_type ?? '';
    const value = Number(e.value) || 0;
    if (type === 'prod_global') productionGlobalSum += value;
    else if (type === 'project_cost') projectCostReductionSum += value;
    else if (type === 'employee_cap') employeeCapBonus += value;
    else if (type === 'reputation') reputationBoostSum += value;
    else if (type === 'treasury_passive') treasuryPassiveCentsPerSec += value;
  }

  return {
    productionGlobalMultiplier: 1 + productionGlobalSum,
    hireCostReduction: 1 - Math.pow(0.99, hireCostLevelSum),
    projectDurationReduction: 1 - Math.pow(0.99, projectDurationLevelSum),
    projectCostReduction: projectCostReductionSum,
    reputationMultiplier: 1 + reputationBoostSum,
    talentGainMultiplier: 1 + talentGainSum,
    employeeCapBonus: Math.floor(employeeCapBonus),
    treasuryPassiveCentsPerSec,
  };
}
