export async function seedTalents(fastify) {
  // Ne jamais supprimer company_talents (données joueurs) ni talents au démarrage.
  // Nouvelles spécialisations à ajouter ici si besoin.
  fastify.log.info('Talents seeded (vide, en attente de nouvelles spécialisations)');
}
