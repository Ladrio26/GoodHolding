/**
 * Zones quotidiennes : génération et lecture.
 * 7 zones par jour (3 faciles, 2 moyennes, 1 difficile, 1 impossible), identiques pour tous.
 */

import * as spaceDailyZonesRepository from '../repositories/spaceDailyZones.repository.js';
import {
  DIFFICULTIES,
  ZONE_COUNTS,
  BASE_PROBAS,
  GAIN_MULTIPLIER,
  LOOT_PROFILE,
  WHEEL_TICKETS,
  NAME_POOLS,
  DAILY_MODIFIERS,
  getImageUrlForZoneName,
} from '../config/spaceZones.js';

const SHOP_REFRESH_MS = 2 * 60 * 60 * 1000; // 2h

/** Date key YYYY-MM-DD en Europe/Paris. */
export function getDateKeyNow() {
  const now = new Date();
  return now.toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/-/g, '-');
}

/** Seed déterministe à partir de date_key. */
function seedFromDate(dateKey) {
  const str = String(dateKey);
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h << 5) - h + str.charCodeAt(i);
  return h >>> 0;
}

function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

/** Tire N indices sans remise dans [0, max). */
function pickIndices(seed, n, max) {
  const indices = [];
  const used = new Set();
  let s = seed;
  while (indices.length < n && indices.length < max) {
    const r = seededRandom(s++);
    const idx = Math.floor(r * max) % max;
    if (!used.has(idx)) {
      used.add(idx);
      indices.push(idx);
    }
  }
  return indices;
}

/** Applique un modificateur aux probas (sans toucher à LOST). */
function applyModifierToProbas(probas, mod) {
  const p = { ...probas };
  if (mod.intactPct) {
    p.intact = Math.max(0, (p.intact ?? 0) + mod.intactPct);
    p.damaged = (p.damaged ?? 0) + (mod.damagedPct ?? 0);
  }
  if (mod.damagedPct && !mod.intactPct) p.damaged = Math.max(0, (p.damaged ?? 0) + mod.damagedPct);
  p.damaged = 100 - (p.intact ?? 0) - (p.lost ?? 0);
  if (p.damaged < 0) {
    p.intact = 100 - (p.lost ?? 0);
    p.damaged = 0;
  }
  return p;
}

/** Génère les 7 zones pour une date. */
function generateZonesForDate(dateKey) {
  const seed = seedFromDate(dateKey);
  const zones = [];
  let zoneIndex = 0;
  for (const diff of DIFFICULTIES) {
    const count = ZONE_COUNTS[diff];
    const pool = NAME_POOLS[diff];
    const indices = pickIndices(seed + diff.length * 1000, count, pool.length);
    for (let i = 0; i < count; i++) {
      const name = pool[indices[i] ?? 0];
      const baseProbas = { ...BASE_PROBAS[diff] };
      let dailyModifier = null;
      const modSeed = seed + zoneIndex * 7 + 42;
      if (seededRandom(modSeed) < 0.4) {
        const modIdx = Math.floor(seededRandom(modSeed + 1) * DAILY_MODIFIERS.length) % DAILY_MODIFIERS.length;
        const mod = DAILY_MODIFIERS[modIdx];
        dailyModifier = { id: mod.id, name: mod.name };
        const withMod = applyModifierToProbas(baseProbas, mod);
        baseProbas.intact = withMod.intact;
        baseProbas.damaged = withMod.damaged;
        baseProbas.lost = withMod.lost ?? baseProbas.lost;
      }
      zones.push({
        id: `${diff}_${zoneIndex}`,
        name,
        difficulty: diff,
        intact: baseProbas.intact,
        damaged: baseProbas.damaged,
        lost: baseProbas.lost,
        gainMultiplier: GAIN_MULTIPLIER[diff],
        lootProfile: LOOT_PROFILE[diff],
        wheelTickets: WHEEL_TICKETS[diff],
        dailyModifier,
        imageUrl: getImageUrlForZoneName(name),
      });
      zoneIndex++;
    }
  }
  return zones;
}

/** Applique l’URL d’image à chaque zone (nom -> image ou placeholder). */
function applyZoneImages(zones) {
  return (zones || []).map((z) => ({ ...z, imageUrl: getImageUrlForZoneName(z.name) }));
}

/** Retourne les zones du jour (génère et persiste si besoin). */
export async function getZonesForToday(fastify) {
  const dateKey = getDateKeyNow();
  let row = await spaceDailyZonesRepository.getByDateKey(fastify, dateKey);
  if (!row?.zones_json) {
    const zones = generateZonesForDate(dateKey);
    const zonesJson = JSON.stringify(zones);
    await spaceDailyZonesRepository.setZones(fastify, dateKey, zonesJson);
    return applyZoneImages(zones);
  }
  try {
    const zones = JSON.parse(row.zones_json);
    return applyZoneImages(zones);
  } catch {
    const zones = generateZonesForDate(dateKey);
    const zonesJson = JSON.stringify(zones);
    await spaceDailyZonesRepository.setZones(fastify, dateKey, zonesJson);
    return applyZoneImages(zones);
  }
}

/** Prochain refresh boutique (2h) à partir de now. */
export function nextShopRefreshAt(now = Date.now()) {
  const windowMs = SHOP_REFRESH_MS;
  return Math.ceil(now / windowMs) * windowMs;
}

export { SHOP_REFRESH_MS, BASE_PROBAS, GAIN_MULTIPLIER, LOOT_PROFILE, WHEEL_TICKETS };
