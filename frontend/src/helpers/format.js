/**
 * Formate des secondes en mm:ss (ex: 125 → "02:05")
 * @param {number} seconds
 * @returns {string}
 */
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds)));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * Formate des secondes en hh:mm:ss pour les comptes à rebours (ex: 3661 → "01:01:01")
 * @param {number} seconds
 * @returns {string}
 */
export function formatDurationHMS(seconds) {
  const sec = Math.max(0, Math.floor(Number(seconds)));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [
    String(h).padStart(2, '0'),
    String(m).padStart(2, '0'),
    String(s).padStart(2, '0'),
  ].join(':');
}
