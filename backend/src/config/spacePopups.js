/**
 * Catalogue de popups narratives aléatoires (Conquête Spatiale).
 * Affichées au maximum une fois par mission, à la résolution.
 * Aucun impact gameplay. Optionnel et désactivable à l'avenir.
 */

/** @typedef {{ id: string, text: string, tags?: string[], enabled: boolean }} PopupEntry */

/** Catalogue statique. Tirage uniforme parmi les popups enabled. */
export const POPUPS = [
  // --- RENCONTRES ÉTRANGES ---
  { id: 'alien_1', text: '« Votre mission a croisé un petit homme vert qui vous a demandé son chemin. Vous n\'êtes toujours pas sûr de lui avoir répondu correctement. »', tags: ['alien', 'absurde'], enabled: true },
  { id: 'alien_2', text: '« Un alien vous a salué poliment avant de repartir à reculons dans l\'espace. »', tags: ['alien'], enabled: true },
  { id: 'alien_3', text: '« Rencontre avec une espèce inconnue. Ils ont trouvé votre fusée… "mignonne". »', tags: ['alien', 'equipage'], enabled: true },
  { id: 'alien_4', text: '« Un extraterrestre a tenté d\'échanger une vache contre votre moteur. Offre refusée. »', tags: ['alien', 'absurde'], enabled: true },
  { id: 'alien_5', text: '« Un alien a essayé de vous vendre une assurance intergalactique. »', tags: ['alien'], enabled: true },
  { id: 'alien_6', text: '« Une civilisation avancée vous a observés pendant 3 minutes… puis s\'est ennuyée. »', tags: ['alien'], enabled: true },
  { id: 'alien_7', text: '« Un être lumineux est apparu, a hoché la tête, puis a disparu. Personne ne sait pourquoi. »', tags: ['alien'], enabled: true },
  { id: 'alien_8', text: '« Rencontre avec un alien qui affirmait être vous, mais dans le futur. »', tags: ['alien', 'absurde'], enabled: true },
  { id: 'alien_9', text: '« Un alien vous a demandé si la Terre existe vraiment. »', tags: ['alien'], enabled: true },
  // --- VIE À BORD ---
  { id: 'bord_1', text: '« Un astronaute a oublié son sandwich dans un compartiment pressurisé. Incident classé. »', tags: ['equipage'], enabled: true },
  { id: 'bord_2', text: '« Dispute à bord : faut-il dire pain au chocolat ou chocolatine dans l\'espace ? »', tags: ['equipage', 'absurde'], enabled: true },
  { id: 'bord_3', text: '« L\'équipage a organisé un concours du meilleur casque personnalisé. »', tags: ['equipage'], enabled: true },
  { id: 'bord_4', text: '« Quelqu\'un a appuyé sur un bouton rouge "juste pour voir". »', tags: ['equipage'], enabled: true },
  { id: 'bord_5', text: '« Un astronaute a tenté une sieste en apesanteur. Résultat mitigé. »', tags: ['equipage'], enabled: true },
  { id: 'bord_6', text: '« Le commandant a raconté une blague. Silence gêné dans toute la fusée. »', tags: ['equipage'], enabled: true },
  { id: 'bord_7', text: '« Une chaussette a disparu. Mystère total. »', tags: ['equipage', 'absurde'], enabled: true },
  { id: 'bord_8', text: '« L\'équipage a regardé le vide spatial pendant 12 minutes. Très reposant. »', tags: ['equipage'], enabled: true },
  // --- SCIENCE DOUTEUSE ---
  { id: 'science_1', text: '« Vos scientifiques ont pris beaucoup de notes… mais personne ne comprend lesquelles. »', tags: ['science'], enabled: true },
  { id: 'science_2', text: '« Une expérience a été lancée, arrêtée, puis relancée sans raison claire. »', tags: ['science'], enabled: true },
  { id: 'science_3', text: '« Un astronaute affirme avoir ressenti quelque chose. Aucun rapport disponible. »', tags: ['science', 'equipage'], enabled: true },
  { id: 'science_4', text: '« Les capteurs ont détecté un truc bizarre. Finalement, c\'était juste un bug. »', tags: ['science'], enabled: true },
  { id: 'science_5', text: '« Un phénomène inexpliqué a été classé "pas urgent". »', tags: ['science'], enabled: true },
  { id: 'science_6', text: '« Les scientifiques sont très excités. Personne ne sait pourquoi. »', tags: ['science'], enabled: true },
  // --- TECHNO & BRICOLAGE ---
  { id: 'tech_1', text: '« Quelqu\'un a réparé un module avec du scotch spatial. Succès total. »', tags: ['techno'], enabled: true },
  { id: 'tech_2', text: '« Une pièce en trop a été retrouvée après maintenance. On l\'a rangée. »', tags: ['techno'], enabled: true },
  { id: 'tech_3', text: '« Le moteur a fait un bruit étrange. Puis plus rien. Tout va bien. »', tags: ['techno'], enabled: true },
  { id: 'tech_4', text: '« Un voyant clignotait. On a éteint le voyant. »', tags: ['techno'], enabled: true },
  { id: 'tech_5', text: '« Un redémarrage complet a résolu absolument tous les problèmes. »', tags: ['techno'], enabled: true },
  // --- OBSERVATIONS COSMIQUES ---
  { id: 'cosmo_1', text: '« L\'équipage a observé une supernova. Très jolie. »', tags: ['cosmos'], enabled: true },
  { id: 'cosmo_2', text: '« Un astronaute a cru voir une forme familière dans une nébuleuse. »', tags: ['cosmos', 'equipage'], enabled: true },
  { id: 'cosmo_3', text: '« Observation d\'un phénomène rare. Personne n\'a pensé à enregistrer. »', tags: ['cosmos'], enabled: true },
  { id: 'cosmo_4', text: '« Un coucher de soleil vu depuis l\'espace a fait taire tout le monde. »', tags: ['cosmos'], enabled: true },
  { id: 'cosmo_5', text: '« Le vide spatial est toujours aussi vide. »', tags: ['cosmos'], enabled: true },
  // --- MÉTA / ABSURDE ---
  { id: 'meta_1', text: '« Le narrateur n\'a aucune idée de ce qu\'il se passe réellement. »', tags: ['meta', 'absurde'], enabled: true },
  { id: 'meta_2', text: '« Cette mission aurait pu être racontée, mais personne n\'était attentif. »', tags: ['meta'], enabled: true },
  { id: 'meta_3', text: '« Il s\'est passé quelque chose d\'important. Peut-être. »', tags: ['meta'], enabled: true },
  { id: 'meta_4', text: '« Un événement notable s\'est produit. Détails indisponibles. »', tags: ['meta'], enabled: true },
  { id: 'meta_5', text: '« Cette popup existe uniquement pour te faire sourire. »', tags: ['meta', 'absurde'], enabled: true },
];

/** Liste des popups activées (pour tirage). */
export function getEnabledPopups() {
  return POPUPS.filter((p) => p.enabled);
}

/**
 * Retourne une popup déterministe pour une mission (seed = missionId + ownerId).
 * Une seule popup par mission, reproductible.
 */
export function pickPopupForMission(missionId, ownerId) {
  const list = getEnabledPopups();
  if (list.length === 0) return null;
  const seed = Number(missionId) + Number(ownerId) * 31;
  const idx = Math.abs((seed * 2654435761) >>> 0) % list.length;
  return list[idx];
}
