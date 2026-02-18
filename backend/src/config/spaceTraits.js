/**
 * Catalogue des traits (avantages/désavantages) pour les astronautes.
 * Raretés : common, rare, epic, legendary.
 * Un astronaute a au moins 1 avantage, 0 ou 1 désavantage.
 * Max 1 trait épique OU légendaire par astronaute.
 * Si avantage >= Rare : désavantage obligatoire.
 */

export const RARITIES = ['common', 'rare', 'epic', 'legendary'];

export const RARITY_WEIGHTS = { common: 60, rare: 30, epic: 9, legendary: 1 };

/** Avantages par rareté. Chaque entrée : { id, name, rarity, ...effects } */
export const PERKS = [
  // COMMUNS
  { id: 'ingenieur', name: 'Ingénieur', rarity: 'common', gainCompPct: 10 },
  { id: 'collecteur', name: 'Collecteur', rarity: 'common', gainEurPct: 10 },
  { id: 'mediatique', name: 'Médiatique', rarity: 'common', gainRepPct: 10 },
  { id: 'technicien', name: 'Technicien', rarity: 'common', rocketLevelLossPct: -5 },
  { id: 'prudent', name: 'Prudent', rarity: 'common', lostPct: -5 },
  { id: 'operateur_efficace', name: 'Opérateur Efficace', rarity: 'common', durationPct: -5 },
  // RARES
  { id: 'architecte_spatial', name: 'Architecte Spatial', rarity: 'rare', gainCompPctDanger: 15 },
  { id: 'extracteur_profond', name: 'Extracteur Profond', rarity: 'rare', gainEurPctDanger: 15 },
  { id: 'icone_galactique', name: 'Icône Galactique', rarity: 'rare', gainRepPctDanger: 15 },
  { id: 'optimisateur', name: 'Optimisateur', rarity: 'rare', gainTotalPct: 5 },
  { id: 'veteran_endurci', name: 'Vétéran Endurci', rarity: 'rare', lostPctDanger: -10 },
  { id: 'maitre_mecanicien', name: 'Maître-Mécanicien', rarity: 'rare', rocketLevelLossPctDanger: -10 },
  { id: 'coordinateur_tactique', name: 'Coordinateur Tactique', rarity: 'rare', durationPctDanger: -10 },
  // ÉPIQUES
  { id: 'pilote_elite', name: "Pilote d'Élite", rarity: 'epic', gainTotalPctDanger: 10 },
  { id: 'visionnaire', name: 'Visionnaire', rarity: 'epic', gainTotalPct: 5, gainTotalPctDanger: 10 },
  { id: 'stratege_orbital', name: 'Stratège Orbital', rarity: 'epic', lostPct: -10, gainTotalPct: -5 },
  { id: 'stabilisateur_crise', name: 'Stabilisateur de Crise', rarity: 'epic', ignoreLevelLossChance: 50 },
  // LÉGENDAIRES
  { id: 'heros_galactique', name: 'Héros Galactique', rarity: 'legendary', gainTotalPct: 20, lostPct: 10 },
  { id: 'commandant_impossible', name: "Commandant de l'Impossible", rarity: 'legendary', gainTotalPctDanger: 25, lostPctDanger: 15 },
  { id: 'ame_sacrifiee', name: 'Âme Sacrifiée', rarity: 'legendary', lostPct: -20, dieIfDamaged: true },
];

/** Désavantages. Chaque entrée : { id, name, rarity, ...effects } */
export const FLAWS = [
  // COMMUNS
  { id: 'instable', name: 'Instable', rarity: 'common', deathIfDamagedPct: 5 },
  { id: 'lent', name: 'Lent', rarity: 'common', durationPct: 5 },
  { id: 'cupide', name: 'Cupide', rarity: 'common', gainTotalPct: -5 },
  // RARES
  { id: 'fragile', name: 'Fragile', rarity: 'rare', deathIfDamagedPct: 10 },
  { id: 'tres_lent', name: 'Très Lent', rarity: 'rare', durationPct: 10 },
  { id: 'malchanceux', name: 'Malchanceux', rarity: 'rare', damagedPct: 5 },
  { id: 'opportuniste', name: 'Opportuniste', rarity: 'rare', gainTotalPctDanger: -5 },
  // ÉPIQUES
  { id: 'condamne', name: 'Condamné', rarity: 'epic', deathIfDamagedPct: 15 },
  { id: 'imprevisible', name: 'Imprévisible', rarity: 'epic', lostPct: 5, damagedPct: 5 },
  { id: 'poids_mort', name: 'Poids Mort', rarity: 'epic', gainTotalPct: -10, lostPct: -10 },
];

export function getPerkById(id) {
  return PERKS.find((p) => p.id === id) ?? null;
}

export function getFlawById(id) {
  return FLAWS.find((f) => f.id === id) ?? null;
}

/** Description lisible de l'effet d'un avantage (pour boutique / liste). */
export function getPerkEffectText(perk) {
  if (!perk) return '';
  const parts = [];
  if (perk.gainCompPct) parts.push(`+${perk.gainCompPct}% gains compétences`);
  if (perk.gainEurPct) parts.push(`+${perk.gainEurPct}% gains €`);
  if (perk.gainRepPct) parts.push(`+${perk.gainRepPct}% gains réputation`);
  if (perk.rocketLevelLossPct != null) parts.push(`${perk.rocketLevelLossPct}% perte niveaux fusée (si endommagée)`);
  if (perk.lostPct != null && perk.lostPct < 0) parts.push(`${perk.lostPct}% risque perte`);
  if (perk.lostPct != null && perk.lostPct > 0) parts.push(`+${perk.lostPct}% risque perte`);
  if (perk.durationPct != null && perk.durationPct < 0) parts.push(`mission ${Math.abs(perk.durationPct)}% plus courte`);
  if (perk.gainCompPctDanger) parts.push(`+${perk.gainCompPctDanger}% comp. (zone dangereuse)`);
  if (perk.gainEurPctDanger) parts.push(`+${perk.gainEurPctDanger}% € (zone dangereuse)`);
  if (perk.gainRepPctDanger) parts.push(`+${perk.gainRepPctDanger}% rép. (zone dangereuse)`);
  if (perk.gainTotalPct != null && perk.gainTotalPct > 0) parts.push(`+${perk.gainTotalPct}% gains totaux`);
  if (perk.gainTotalPct != null && perk.gainTotalPct < 0) parts.push(`${perk.gainTotalPct}% gains totaux`);
  if (perk.lostPctDanger != null) parts.push(`${perk.lostPctDanger > 0 ? '+' : ''}${perk.lostPctDanger}% risque perte (zone dangereuse)`);
  if (perk.rocketLevelLossPctDanger != null) parts.push(`${perk.rocketLevelLossPctDanger}% perte niveaux fusée (zone dangereuse)`);
  if (perk.durationPctDanger != null) parts.push(`mission ${Math.abs(perk.durationPctDanger)}% plus courte (zone dangereuse)`);
  if (perk.gainTotalPctDanger) parts.push(`+${perk.gainTotalPctDanger}% gains totaux (zone dangereuse)`);
  if (perk.ignoreLevelLossChance) parts.push(`${perk.ignoreLevelLossChance}% chance d'éviter perte niveaux si endommagée`);
  if (perk.dieIfDamaged) parts.push(`meurt automatiquement si mission endommagée`);
  return parts.length ? parts.join('. ') : perk.name;
}

/** Description lisible de l'effet d'un désavantage. */
export function getFlawEffectText(flaw) {
  if (!flaw) return '';
  const parts = [];
  if (flaw.deathIfDamagedPct) parts.push(`+${flaw.deathIfDamagedPct}% chance de mourir si endommagée`);
  if (flaw.durationPct) parts.push(`+${flaw.durationPct}% durée mission`);
  if (flaw.gainTotalPct != null) parts.push(`${flaw.gainTotalPct}% gains totaux`);
  if (flaw.damagedPct) parts.push(`+${flaw.damagedPct}% risque endommagée`);
  if (flaw.gainTotalPctDanger != null) parts.push(`${flaw.gainTotalPctDanger}% gains (zone dangereuse)`);
  if (flaw.lostPct != null && flaw.lostPct < 0) parts.push(`${flaw.lostPct}% risque perte`);
  if (flaw.lostPct != null && flaw.lostPct > 0) parts.push(`+${flaw.lostPct}% risque perte`);
  return parts.length ? parts.join('. ') : flaw.name;
}

export function getPerksByRarity(rarity) {
  return PERKS.filter((p) => p.rarity === rarity);
}

export function getFlawsByRarity(rarity) {
  return FLAWS.filter((f) => f.rarity === rarity);
}

/** Pour la boutique : tire une rareté selon les poids (60/30/9/1). */
export function rollRarity(seed) {
  const s = Math.sin(seed) * 10000;
  const r = (s - Math.floor(s));
  const total = RARITY_WEIGHTS.common + RARITY_WEIGHTS.rare + RARITY_WEIGHTS.epic + RARITY_WEIGHTS.legendary;
  let cumul = 0;
  for (const rarity of RARITIES) {
    cumul += RARITY_WEIGHTS[rarity];
    if (r * total < cumul) return rarity;
  }
  return 'common';
}

/** Retourne un avantage aléatoire pour la rareté donnée (seed déterministe). */
export function rollPerkForRarity(rarity, seed) {
  const list = getPerksByRarity(rarity);
  if (!list.length) return PERKS[0];
  const idx = Math.floor((Math.sin(seed) * 10000 - Math.floor(Math.sin(seed) * 10000)) * list.length) % list.length;
  return list[idx];
}

/** Retourne un désavantage aléatoire (optionnel si rareté >= rare). */
export function rollFlaw(seed, required = false) {
  if (!required && (Math.sin(seed + 1) * 10000 - Math.floor(Math.sin(seed + 1) * 10000)) < 0.5) return null;
  const idx = Math.floor((Math.sin(seed + 2) * 10000 - Math.floor(Math.sin(seed + 2) * 10000)) * FLAWS.length) % FLAWS.length;
  return FLAWS[idx];
}
