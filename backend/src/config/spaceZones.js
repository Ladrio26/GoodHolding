/**
 * Pools de noms de zones et modificateurs journaliers.
 * 3 faciles, 2 moyennes, 1 difficile, 1 impossible par jour.
 */

export const DIFFICULTIES = ['easy', 'medium', 'hard', 'impossible'];

export const ZONE_COUNTS = { easy: 3, medium: 2, hard: 1, impossible: 1 };

/** Probas de base (intact, damaged, lost) par difficulté. */
export const BASE_PROBAS = {
  easy: { intact: 50, damaged: 40, lost: 10 },
  medium: { intact: 25, damaged: 50, lost: 25 },
  hard: { intact: 20, damaged: 30, lost: 50 },
  impossible: { intact: 5, damaged: 10, lost: 85 },
};

/** Multiplicateur de gains par difficulté. */
export const GAIN_MULTIPLIER = {
  easy: 0.5,
  medium: 1.0,
  hard: 2.0,
  // Légère réduction : impossible passe de x5 à x4.
  impossible: 4.0,
};

/** Profil loot (€, comp, rep) en % par difficulté. */
export const LOOT_PROFILE = {
  easy: { eur: 70, comp: 20, rep: 10 },
  medium: { eur: 45, comp: 40, rep: 15 },
  hard: { eur: 25, comp: 45, rep: 30 },
  impossible: { eur: 15, comp: 45, rep: 40 },
};

/** Tickets roue par difficulté (si mission revient intact/damaged). */
export const WHEEL_TICKETS = { easy: 0, medium: 0, hard: 1, impossible: 5 };

/** Perte max niveaux fusée en DAMAGED par difficulté. */
export const BASE_ROCKET_LEVEL_LOSS_MAX = {
  easy: 1,
  medium: 2,
  hard: 3,
  impossible: 4,
};

const NAMES_EASY = [
  'Orbite Marchande', 'Relais Abandonné', 'Anneaux Civils', 'Station Frontalière',
  'Nuage de Débris Légal', 'Couloir Commercial Alpha', 'Balise de Transit', 'Dock Silencieux',
  'Orbe de Surveillance', 'Trajet Éco-Navette',
];
const NAMES_MEDIUM = [
  'Ceinture d\'Astéroïdes', 'Lunes Désolées', 'Faille Magnétique', 'Orbite Instable',
  'Champ de Ruines Orbitales', 'Courant Solaire', 'Cimetière de Satellites', 'Bordure Fracturée',
];
const NAMES_HARD = [
  'Vestiges d\'Helios', 'Chantier Alien', 'Noyau Déchiré', 'Faille Rouge',
  'Station Fantôme', 'Épave Royale',
];
const NAMES_IMPOSSIBLE = [
  'Faille Obscure', 'Ruines Primordiales', 'Cœur du Néant', 'Singularité Errante',
  'Vestige des Anciens', 'Horizon Noir',
];

export const NAME_POOLS = {
  easy: NAMES_EASY,
  medium: NAMES_MEDIUM,
  hard: NAMES_HARD,
  impossible: NAMES_IMPOSSIBLE,
};

/** Modificateurs journaliers (0 ou 1 par zone). Ne jamais modifier LOST. */
export const DAILY_MODIFIERS = [
  { id: 'fenetre_favorable', name: 'Fenêtre Favorable', intactPct: 5, damagedPct: -5 },
  { id: 'instabilite_gravitationnelle', name: 'Instabilité Gravitationnelle', intactPct: -5, damagedPct: 5 },
  { id: 'champ_parasite', name: 'Champ Parasité', eurPct: -10, compPct: 10 },
  { id: 'relais_mediatique', name: 'Relais Médiatique', repPct: 15, eurPct: -15 },
  { id: 'anomalie_technique', name: 'Anomalie Technique', extraLevelLoss: 1 },
];

export const PLACEHOLDER_IMAGE = '/assets/zones/placeholder.svg';

/**
 * Mapping nom de zone (tel que dans les pools) -> nom du fichier image dans /images/.
 * Les images sont dans frontend/public/images/ (servies en /images/).
 */
export const ZONE_IMAGE_MAP = {
  'Anneaux Civils': 'Anneaux Civils.png',
  'Balise de Transit': 'Balise de Transit.png',
  'Bordure Fracturée': 'Bordure Fracturée.png',
  'Ceinture d\'Astéroïdes': 'Ceinture d\'asteroides.png',
  'Champ de Ruines Orbitales': 'Champ de ruines orbitales.png',
  'Cimetière de Satellites': 'Cimetière des sattelites.png',
  'Couloir Commercial Alpha': 'Couloir Commercial Alpha.png',
  'Courant Solaire': 'Courant Solaire.png',
  'Cœur du Néant': 'Coeur du néant.png',
  'Dock Silencieux': 'Dock Silencieux.png',
  'Faille Magnétique': 'Faille Magnétique.png',
  'Faille Obscure': 'Faille Obscure.png',
  'Horizon Noir': 'Horizon noir.png',
  'Lunes Désolées': 'Lunes Désolées.png',
  'Nuage de Débris Légal': 'Nuage de débris legal.png',
  'Orbe de Surveillance': 'Orbe de surveillance.png',
  'Orbite Instable': 'Orbite instable.png',
  'Orbite Marchande': 'Orbite Marchande.png',
  'Relais Abandonné': 'Relais Abandonné.png',
  'Station Frontalière': 'Station Frontalière.png',
  'Trajet Éco-Navette': 'Trajet Eco Navette.png',
  'Vestige des Anciens': 'Temple des anciens.png',
  'Vestiges d\'Helios': 'Vestiges d\'helios.png',
};

/** Retourne l’URL de l’image pour une zone (nom du pool), ou le placeholder. */
export function getImageUrlForZoneName(zoneName) {
  const filename = ZONE_IMAGE_MAP[zoneName];
  if (!filename) return PLACEHOLDER_IMAGE;
  return '/images/' + encodeURIComponent(filename);
}
