/**
 * Système de la Roue des Événements – 20 segments, alternance stricte des couleurs.
 * Probabilités exactes : 5% par segment (20 × 5% = 100%).
 */

export const WHEEL_COLORS = {
  yellow: '#FFD700',
  violet: '#8A2BE2',
  blue: '#3498DB',
  gray: '#B0B0B0',
};

/** Récompenses avec weight = nombre de segments (total 20) */
export const wheelRewards = [
  { id: 'jackpot', color: 'yellow', weight: 1, type: 'all', duration: 60 },
  { id: 'euros_1h', color: 'violet', weight: 1, type: 'euros', duration: 60 },
  { id: 'skills_1h', color: 'violet', weight: 1, type: 'skills', duration: 60 },
  { id: 'rep_1h', color: 'violet', weight: 1, type: 'rep', duration: 60 },
  { id: 'tickets_3', color: 'violet', weight: 1, type: 'tickets', amount: 3 },
  { id: 'euros_30m', color: 'blue', weight: 2, type: 'euros', duration: 30 },
  { id: 'skills_30m', color: 'blue', weight: 2, type: 'skills', duration: 30 },
  { id: 'rep_30m', color: 'blue', weight: 2, type: 'rep', duration: 30 },
  { id: 'all_10m', color: 'gray', weight: 9, type: 'all', duration: 10 },
];

/** Layout fixe : alternance stricte (jamais deux couleurs identiques côte à côte) */
const FIXED_LAYOUT = [
  { color: 'yellow', rewardId: 'jackpot', label: 'Jackpot' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'blue', rewardId: 'euros_30m', label: '30min €' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'violet', rewardId: 'euros_1h', label: '1h €' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'blue', rewardId: 'skills_30m', label: '30min Comp' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'violet', rewardId: 'skills_1h', label: '1h Comp' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'blue', rewardId: 'rep_30m', label: '30min Rép' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'violet', rewardId: 'rep_1h', label: '1h Rép' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'blue', rewardId: 'euros_30m', label: '30min €' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'violet', rewardId: 'tickets_3', label: '+3 Tickets' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
  { color: 'blue', rewardId: 'skills_30m', label: '30min Comp' },
  { color: 'gray', rewardId: 'all_10m', label: '10min' },
];

/** Retourne les 20 segments pour le dessin (layout fixe, même ordre que le backend) */
export function buildWheelSegments() {
  return FIXED_LAYOUT.map((seg, i) => ({
    index: i,
    color: seg.color,
    hex: WHEEL_COLORS[seg.color],
    rewardId: seg.rewardId,
    label: seg.label,
  }));
}

/** Alias pour compatibilité (generateWheelLayout) */
export function generateWheelLayout() {
  return buildWheelSegments();
}

/** Map eventType backend → rewardId frontend */
export const EVENT_TO_REWARD = {
  jackpot: 'jackpot',
  euros_1h: 'euros_1h',
  skills_1h: 'skills_1h',
  rep_1h: 'rep_1h',
  tickets_3: 'tickets_3',
  euros_30m: 'euros_30m',
  skills_30m: 'skills_30m',
  rep_30m: 'rep_30m',
  all_10m: 'all_10m',
};

/** Message popup selon le type de gain */
export function getPopupMessage(data) {
  if (!data) return { title: '', message: '' };
  const { eventType } = data;
  switch (eventType) {
    case 'jackpot':
      return {
        title: '🎰 JACKPOT !',
        message: 'Tu remportes 1h de production totale !',
        color: WHEEL_COLORS.yellow,
      };
    case 'euros_1h':
      return {
        title: '💰 Euros 1h',
        message: '+1h de production d\'Euros !',
        color: WHEEL_COLORS.violet,
      };
    case 'skills_1h':
      return {
        title: '🧠 Compétences 1h',
        message: '+1h de production de Compétences !',
        color: WHEEL_COLORS.violet,
      };
    case 'rep_1h':
      return {
        title: '⭐ Réputation 1h',
        message: '+1h de production de Réputation !',
        color: WHEEL_COLORS.violet,
      };
    case 'tickets_3':
      return {
        title: '🎟️ +3 Tickets',
        message: '3 tickets ajoutés !',
        color: WHEEL_COLORS.violet,
      };
    case 'euros_30m':
      return {
        title: '🔵 Euros 30min',
        message: '+30 minutes de production d\'Euros !',
        color: WHEEL_COLORS.blue,
      };
    case 'skills_30m':
      return {
        title: '🔵 Compétences 30min',
        message: '+30 minutes de production de Compétences !',
        color: WHEEL_COLORS.blue,
      };
    case 'rep_30m':
      return {
        title: '🔵 Réputation 30min',
        message: '+30 minutes de production de Réputation !',
        color: WHEEL_COLORS.blue,
      };
    case 'all_10m':
      return {
        title: '⚙️ Production globale',
        message: '+10 minutes de production globale !',
        color: WHEEL_COLORS.gray,
      };
    default:
      return { title: '', message: '', color: WHEEL_COLORS.gray };
  }
}
