/**
 * Calcule les bonus globaux à partir des projets (avec niveau) et des talents.
 * Projets : recrutement_optimise 0.95^N, formation_interne 1.02^N,
 *           marketing_digital 1.05^N, agrandissement_locaux +3*N.
 * Talents : bonus additifs comme avant.
 * @param {Array<{ key_name?: string, level?: number, bonus_type: string, bonus_value: number }>} projectBonuses - avec key_name et level
 * @param {Array<{ bonus_type: string, bonus_value: number }>} talentBonuses
 * @returns {{ hireCostMultiplier, hireCostReduction, productionGlobalMultiplier, reputationMultiplier, employeeCapBonus }}
 */
export function computeGlobalBonuses(projectBonuses, talentBonuses) {
  let hireCostMultiplier = 1;
  let productionGlobalMultiplier = 1;
  let reputationMultiplier = 1;
  let employeeCapBonus = 0;
  let hireCostReduction = 0;
  let productionGlobalSum = 0;
  let reputationBoostSum = 0;
  let prodEurosSum = 0;
  let prodSkillSum = 0;
  let prodRepSum = 0;
  let prodGlobalSum = 0;
  let researcherEfficiencyMultiplier = 1;
  let prodExponentialPer50 = 0;
  let projectCostReduction = 0;
  let projectDurationReduction = 0;
  let projectDurationHalveLevel = 0; // Pensée optimale : durée × 0.5^N
  let projectRewardSum = 0;
  let projectManagerCapBonus = 0;
  let companyCapBonus = 0;

  // projectRewardMultiplier from talents (appliqué aux bonus des projets)
  let projectRewardMultiplier = 1;
  for (const b of talentBonuses ?? []) {
    if ((b.bonus_type ?? '') === 'project_reward') projectRewardMultiplier += Number(b.bonus_value) || 0;
  }

  for (const b of projectBonuses ?? []) {
    const key = b.key_name ?? '';
    const level = Math.max(1, Number(b.level) || 1);
    if (key === 'recrutement_optimise') {
      hireCostMultiplier *= 0.95 ** level;
    } else if (key === 'formation_interne') {
      // Formation interne : +1 % de production globale par niveau, modulé par les talents "Bonus projets"/"Méga-projets".
      // Exemple : niveau 1 → +1 % ; niveau 2 → +2 % (hors talents).
      productionGlobalMultiplier *= 1 + (0.01 * level) * projectRewardMultiplier;
    } else if (key === 'marketing_digital') {
      reputationMultiplier *= 1 + (1.05 ** level - 1) * projectRewardMultiplier;
    } else if (key === 'agrandissement_locaux') {
      employeeCapBonus += 3 * level;
    } else if (key === 'chef_de_projets') {
      const type = b.bonus_type ?? '';
      const value = Number(b.bonus_value) || 0;
      if (type === 'project_manager_cap') projectManagerCapBonus += value * level;
    } else if (key === 'gafa') {
      const type = b.bonus_type ?? '';
      const value = Number(b.bonus_value) || 0;
      if (type === 'company_cap') companyCapBonus += value * level;
    } else if (key === 'pensee_optimale') {
      projectDurationHalveLevel += level;
    }

    const type = b.bonus_type ?? '';
    const value = Number(b.bonus_value) || 0;
    if (type === 'prod_euros') {
      prodEurosSum += level * value * projectRewardMultiplier;
    } else if (type === 'prod_skill') {
      prodSkillSum += level * value * projectRewardMultiplier;
    } else if (type === 'prod_rep') {
      prodRepSum += level * value * projectRewardMultiplier;
    } else if (type === 'prod_global') {
      prodGlobalSum += level * value * projectRewardMultiplier;
    }
  }

  for (const b of talentBonuses ?? []) {
    const type = b.bonus_type ?? '';
    const value = Number(b.bonus_value) || 0;
    if (type === 'hire_cost_reduction') hireCostReduction += value;
    else if (type === 'production_global') productionGlobalSum += value;
    else if (type === 'reputation_boost') reputationBoostSum += value;
    else if (type === 'project_cost') projectCostReduction += value;
    else if (type === 'project_duration') projectDurationReduction += value;
    else if (type === 'project_reward') projectRewardSum += value;
    else if (type === 'prod_euros') prodEurosSum += value;
    else if (type === 'prod_skill') prodSkillSum += value;
    else if (type === 'prod_rep') prodRepSum += value;
    else if (type === 'prod_global') prodGlobalSum += value;
    else if (type === 'researcher_efficiency') researcherEfficiencyMultiplier *= value;
    else if (type === 'prod_exponential') prodExponentialPer50 += value;
  }

  return {
    hireCostMultiplier,
    hireCostReduction,
    productionGlobalMultiplier: productionGlobalMultiplier * (1 + productionGlobalSum) * (1 + prodGlobalSum),
    reputationMultiplier: reputationMultiplier * (1 + reputationBoostSum),
    employeeCapBonus,
    projectCostReduction,
    projectDurationReduction,
    projectDurationHalveLevel,
    projectRewardMultiplier: 1 + projectRewardSum,
    prodEurosMultiplier: 1 + prodEurosSum,
    prodSkillMultiplier: 1 + prodSkillSum,
    prodRepMultiplier: 1 + prodRepSum,
    researcherEfficiencyMultiplier,
    prodExponentialPer50,
    projectManagerCapBonus,
    companyCapBonus,
  };
}

const DEFAULT_HOLDING_BONUSES = {
  productionGlobalMultiplier: 1,
  hireCostReduction: 0,
  projectDurationReduction: 0,
  reputationMultiplier: 1,
  talentGainMultiplier: 1,
  employeeCapBonus: 0,
};

/**
 * Fusionne les bonus projets+talents+arbre avec les bonus holding.
 */
export function mergeAllBonuses(globalBonuses, holdingBonuses = null) {
  const h = holdingBonuses ?? DEFAULT_HOLDING_BONUSES;
  return {
    productionGlobalMultiplier:
      globalBonuses.productionGlobalMultiplier * (h.productionGlobalMultiplier ?? 1),
    hireCostMultiplier: globalBonuses.hireCostMultiplier ?? 1,
    hireCostReduction: globalBonuses.hireCostReduction + (h.hireCostReduction ?? 0),
    reputationMultiplier:
      globalBonuses.reputationMultiplier * (h.reputationMultiplier ?? 1),
    projectDurationReduction: (globalBonuses.projectDurationReduction ?? 0) + (h.projectDurationReduction ?? 0),
    projectDurationHalveLevel: globalBonuses.projectDurationHalveLevel ?? 0,
    projectCostReduction: (globalBonuses.projectCostReduction ?? 0) + (h.projectCostReduction ?? 0),
    projectRewardMultiplier: globalBonuses.projectRewardMultiplier ?? 1,
    prodEurosMultiplier: globalBonuses.prodEurosMultiplier ?? 1,
    prodSkillMultiplier: globalBonuses.prodSkillMultiplier ?? 1,
    prodRepMultiplier: globalBonuses.prodRepMultiplier ?? 1,
    researcherEfficiencyMultiplier: globalBonuses.researcherEfficiencyMultiplier ?? 1,
    prodExponentialPer50: globalBonuses.prodExponentialPer50 ?? 0,
    projectManagerCapBonus: globalBonuses.projectManagerCapBonus ?? 0,
    companyCapBonus: globalBonuses.companyCapBonus ?? 0,
    talentGainMultiplier: h.talentGainMultiplier ?? 1,
    employeeCapBonus: (globalBonuses.employeeCapBonus ?? 0) + (h.employeeCapBonus ?? 0),
  };
}
