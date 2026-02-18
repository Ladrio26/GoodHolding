/**
 * Logique de rentabilité des entreprises.
 * - Principale (1ère) → 100 %
 * - Première non principale (si une seule autre) → 80 %
 * - Dernière entreprise (si ≥ 3) → 70 %
 * - Avant-dernière → 80 %
 * - Toutes les autres → 100 %
 * Jamais plus de 2 entreprises pénalisées en même temps.
 */

/**
 * Calcule le multiplicateur de rentabilité pour chaque entreprise.
 * @param {Array<{ id: number }>} companies - Entreprises triées par ordre de création (id ASC)
 * @returns {Map<number, number>} Map companyId -> multiplicateur (0.7, 0.8 ou 1.0)
 */
export function computeRentabilityMap(companies) {
  const map = new Map();
  const n = companies?.length ?? 0;
  if (n === 0) return map;
  if (n === 1) {
    map.set(companies[0].id, 1.0);
    return map;
  }
  if (n === 2) {
    map.set(companies[0].id, 1.0);
    map.set(companies[1].id, 0.8);
    return map;
  }
  // n >= 3 : toutes à 100 % sauf avant-dernière (80 %) et dernière (70 %)
  for (let i = 0; i < n - 2; i++) {
    map.set(companies[i].id, 1.0);
  }
  map.set(companies[n - 2].id, 0.8);
  map.set(companies[n - 1].id, 0.7);
  return map;
}

/**
 * Retourne les mises à jour à appliquer après création d'une nouvelle entreprise.
 * Nouvelle = 0.7, celle à 0.7 → 0.8, celle à 0.8 → 1.0.
 * @param {Array<{ id: number, profitability_multiplier: number }>} companiesBefore - Entreprises avant création (triées par id ASC)
 * @returns {Array<{ id: number, profitability_multiplier: number }>} Liste des updates { id, profitability_multiplier }
 */
export function getRentabilityUpdatesForNewCompany(companiesBefore) {
  const updates = [];
  const n = companiesBefore.length;
  if (n === 0) return updates; // Pas d'entreprise existante
  if (n === 1) {
    // Une seule (principale à 100 %), pas de mise à jour
    return updates;
  }
  if (n === 2) {
    // Deux : la 2e était à 80 %, elle passe à 100 %
    updates.push({ id: companiesBefore[1].id, profitability_multiplier: 1.0 });
    return updates;
  }
  // n >= 3 : la dernière (0.7) → 0.8, l'avant-dernière (0.8) → 1.0
  const last = companiesBefore[n - 1];
  const secondLast = companiesBefore[n - 2];
  const lastMult = Number(last.profitability_multiplier ?? 0.7);
  const secondLastMult = Number(secondLast.profitability_multiplier ?? 0.8);
  if (Math.abs(lastMult - 0.7) < 0.01) {
    updates.push({ id: last.id, profitability_multiplier: 0.8 });
  }
  if (Math.abs(secondLastMult - 0.8) < 0.01) {
    updates.push({ id: secondLast.id, profitability_multiplier: 1.0 });
  }
  return updates;
}
