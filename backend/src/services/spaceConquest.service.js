/**
 * Conquête Spatiale V2 : utilitaires partagés (fusées, durée).
 */

export function getRocketCountForLevel(projectLevel) {
  return 1 + Math.floor((projectLevel - 1) / 3);
}

export function getMaxDurationHours(projectLevel) {
  return Math.min(projectLevel, 12);
}
