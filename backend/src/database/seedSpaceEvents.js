/**
 * Seed des événements Conquête Spatiale (24 événements).
 */

export async function seedSpaceEvents(fastify) {
  const events = [
    { outcome: 'intact', title: 'Sillage de Comète', description: 'La fusée traverse une traînée de particules lumineuses. Les instruments enregistrent des données précieuses. Mission accomplie sans encombre.' },
    { outcome: 'intact', title: 'Balise Antique Dérivante', description: 'Découverte d\'une balise spatiale ancienne. Ses signaux sont décodés et fournissent des informations sur d\'anciennes civilisations.' },
    { outcome: 'intact', title: 'Contrat de Diffusion Orbitale', description: 'Un contrat de diffusion en direct depuis l\'orbite. Les sponsors paient généreusement pour cette visibilité mondiale.' },
    { outcome: 'intact', title: 'Cartographie Parfaite', description: 'Les cartes stellaires sont mises à jour avec une précision jamais atteinte. Les données sont vendues aux agences spatiales.' },
    { outcome: 'intact', title: 'Fenêtre de Tir Idéale', description: 'Conditions atmosphériques parfaites. Le voyage se déroule sans la moindre anomalie. Un modèle de mission réussie.' },
    { outcome: 'intact', title: 'Poussières Rares Capturées', description: 'Des échantillons de poussière interstellaire sont collectés. Les laboratoires paient une fortune pour les analyser.' },
    { outcome: 'intact', title: 'Couverture Médiatique Mondiale', description: 'La mission est suivie par des milliards de téléspectateurs. Les droits de retransmission rapportent gros.' },
    { outcome: 'intact', title: 'Récupération de Micro-satellites', description: 'Des micro-satellites abandonnés sont récupérés et ramenés. Leur valeur en composants compense largement l\'effort.' },

    { outcome: 'damaged', title: 'Micrométéorites', description: 'Une pluie de micrométéorites endommage légèrement la coque. L\'équipage parvient à colmater les brèches et à rentrer.' },
    { outcome: 'damaged', title: 'Fuite d\'Oxygène Maîtrisée', description: 'Une fuite dans le système de vie est détectée et réparée in extremis. La mission continue mais avec des réserves réduites.' },
    { outcome: 'damaged', title: 'Tempête Solaire', description: 'Une tempête solaire expose l\'équipage à des radiations. Des systèmes électroniques sont endommagés. Retour précipité.' },
    { outcome: 'damaged', title: 'Panne d\'Ordinateur de Bord', description: 'L\'ordinateur principal tombe en panne. L\'équipage utilise les systèmes de secours et rentre en mode dégradé.' },
    { outcome: 'damaged', title: 'Manœuvre d\'Évitement', description: 'Un débris spatial oblige à une manœuvre brusque. La fusée subit des contraintes structurelles importantes.' },
    { outcome: 'damaged', title: 'Atterrissage Brutal', description: 'Un vent de travers complique l\'atterrissage. La fusée touche le sol plus violemment que prévu. Dommages mineurs.' },
    { outcome: 'damaged', title: 'Perte de Communication', description: 'Le contact est perdu pendant plusieurs heures. L\'équipage suit les procédures et rentre. Quelques systèmes de liaison endommagés.' },
    { outcome: 'damaged', title: 'Contamination de Soute', description: 'Une fuite chimique contamine la soute. L\'équipage s\'en sort mais la fusée nécessite une révision approfondie.' },
    { outcome: 'damaged', title: 'Défaillance Propulseur', description: 'Un des propulseurs secondaires tombe en panne. La mission est raccourcie. La fusée revient avec des capacités réduites.' },
    { outcome: 'damaged', title: 'Équipage Épuisé', description: 'L\'équipage est épuisé après une série d\'incidents. Le retour se fait dans des conditions difficiles.' },

    { outcome: 'catastrophe', title: 'Explosion au Retour', description: 'Une explosion dans les réservoirs détruit la fusée à l\'approche de la Terre. Aucun survivant.' },
    { outcome: 'catastrophe', title: 'Trajectoire Perdue', description: 'Une erreur de navigation envoie la fusée dans l\'espace profond. Le contact est perdu définitivement.' },
    { outcome: 'catastrophe', title: 'Collision Orbitale', description: 'Une collision avec un débris à haute vitesse pulvérise la fusée. Aucune trace de l\'équipage.' },
    { outcome: 'catastrophe', title: 'Décompression Totale', description: 'Une brèche dans la coque provoque une décompression instantanée. L\'équipage ne survit pas.' },
    { outcome: 'catastrophe', title: 'Signal Éteint', description: 'Le signal de la fusée s\'éteint brutalement. Aucune explication. La fusée et l\'équipage sont portés disparus.' },
    { outcome: 'catastrophe', title: 'Anomalie Gravitationnelle', description: 'Une anomalie gravitationnelle inexpliquée dévie la trajectoire. La fusée disparaît dans l\'espace. Cas rare et troublant.' },
  ];

  const [rows] = await fastify.mysql.query('SELECT COUNT(*) AS n FROM space_events');
  if (rows[0].n === 0) {
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      await fastify.mysql.query(
        'INSERT INTO space_events (outcome, title, description, sort_order) VALUES (?, ?, ?, ?)',
        [e.outcome, e.title, e.description ?? null, i + 1]
      );
    }
  }

  fastify.log.info('Space events seeded');
}
