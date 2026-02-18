/**
 * Pool de récompenses principales des Contrats Mondiaux (tirage pondéré à la création).
 */
export const WORLD_CONTRACT_REWARD_POOL = [
  { type: 'GLOBAL_PROD_MULT', value: 0.2, weight: 20, label: "+20% production totale" },
  { type: 'EURO_PROD_MULT', value: 0.4, weight: 30, label: "+40% production d'€" },
  { type: 'SKILL_PROD_MULT', value: 0.45, weight: 25, label: '+45% production de Compétences' },
  { type: 'REPUTATION_PROD_MULT', value: 0.6, weight: 25, label: "+60% production de Réputation" },
];

/**
 * Tirage aléatoire pondéré dans la pool.
 * @param {Array<{ weight: number }>} pool
 * @returns {typeof WORLD_CONTRACT_REWARD_POOL[0]}
 */
export function pickWeightedReward(pool) {
  const totalWeight = pool.reduce((sum, r) => sum + r.weight, 0);
  const random = Math.random() * totalWeight;
  let cumulative = 0;
  for (const reward of pool) {
    cumulative += reward.weight;
    if (random <= cumulative) return reward;
  }
  return pool[0];
}

/** Texte affiché pour une récompense (label + durée). */
export function rewardToSnapshotText(reward) {
  return `${reward.label} pendant 7 jours`;
}
