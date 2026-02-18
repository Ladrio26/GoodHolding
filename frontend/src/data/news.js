/**
 * Liste des actualités du jeu. Les entrées les plus récentes en premier.
 * À chaque ajout, mettre la date/heure de la mise à jour (ISO 8601, UTC).
 */
export const NEWS_ITEMS = [
  {
    id: '2026-02-18-doctrine-cyber-pvp',
    publishedAt: '2026-02-18T14:00:00.000Z',
    title: 'Doctrine Cyber, projets Hacking & Cybersécurité, et classement PvP',
    type: 'major',
    items: [
      { title: 'Nouveau talent : Doctrine Cyber', description: "Un nouveau talent apparaît dans l'arbre de spécialisations (branche Projets), entre « Contrats Mondiaux » et « Conquête Spatiale ». Il s'appelle « Doctrine Cyber » et débloque le système PvP ainsi que deux nouveaux projets : Hacking et Cybersécurité. Pensez à le débloquer pour accéder à ces contenus." },
      { title: 'Projets Hacking et Cybersécurité', description: "Une fois la Doctrine Cyber débloquée, deux projets deviennent disponibles : Hacking (puissance d'attaque) et Cybersécurité (puissance de défense). Le niveau de Hacking ne peut jamais dépasser celui de Cybersécurité de plus de 2 : gardez la défense à jour pour pouvoir continuer à monter l'attaque. Les coûts et durées augmentent avec le niveau (comme les autres projets)." },
      { title: 'Système PvP (attaques)', description: "Le PvP permet d'attaquer d'autres joueurs ayant aussi débloqué la Doctrine Cyber. Une attaque dure 30 minutes. Votre chance de succès dépend de votre puissance Hacking face à la puissance Cybersécurité du défenseur. En cas de succès, vous pouvez lui « voler » une partie de sa réputation (plafonnée à l'équivalent d'une heure de sa production). Des limites existent : une attaque toutes les 4 h au maximum, 12 h minimum entre deux attaques sur la même cible, et 8 h de protection après avoir été attaqué." },
      { title: 'Classement PvP', description: "Dans l'onglet Classement, un nouveau mode « PvP » est disponible à côté du classement par Score. Il affiche le classement des joueurs selon leur score PvP (départ à 1000, qui évolue avec les victoires et défaites). Le classement par Score reste le mode par défaut." },
      { title: 'Activation du PvP', description: "Le mode PvP peut être désactivé temporairement par la configuration du serveur. Si l'onglet ou le classement PvP ne s'affiche pas, c'est qu'il est désactivé ; rien à changer de votre côté." },
    ],
  },
  {
    id: '2026-02-19-recompenses-dynamiques-contrats',
    publishedAt: '2026-02-18T12:00:00.000Z',
    title: 'Mise à jour : Récompenses Dynamiques des Contrats Mondiaux',
    type: 'major',
    items: [
      { title: 'Récompenses variables', description: "Les contrats offrent désormais des récompenses tirées au sort à chaque création (tous les 2 jours à 20 h Paris). Chaque contrat a sa propre récompense principale, affichée dans l'onglet pendant toute la durée (y compris en blackout)." },
      { title: 'Types possibles', description: "Quatre types peuvent être tirés : +20 % production totale ; +40 % production d'€ ; +45 % production de Compétences ; +60 % production de Réputation. Le tirage est pondéré : certaines récompenses sont un peu plus fréquentes." },
      { title: 'Buffs et cumul', description: "Les buffs ne se cumulent pas multiplicativement : si vous gagnez deux contrats avec le même type de récompense (ex. +40 % € deux fois), seule la durée est prolongée (refresh 7 jours). En revanche, des récompenses de types différents (ex. +40 % € et +60 % réputation) coexistent. Durée : 7 jours pour chaque récompense." },
    ],
  },
  {
    id: '2026-02-14-contrats-mondiaux',
    publishedAt: '2026-02-18T11:00:00.000Z',
    title: 'MAJ Contrats Mondiaux : nouveau mode compétitif',
    type: 'major',
    items: [
      { title: 'C’est quoi ?', description: "Un mode où vous dépensez des €, compétences et réputation pour monter un score. Le meilleur score à la fin du contrat gagne. Débloquez le talent « Contrats Mondiaux » (Spécialisations, branche Projets) pour accéder à l’onglet." },
      { title: 'Ressources non remboursées', description: "Tout ce que vous investissez est définitivement dépensé : aucun remboursement, que vous gagniez ou non. À garder en tête avant d’investir." },
      { title: 'Calendrier et récompense', description: "Un contrat dure 48 h et recommence tous les 2 jours à 20 h (Paris). Le gagnant reçoit un gros bonus pendant 7 jours. Mais lors de ses prochains contrats, il subira un malus pour l'investissement de ces futurs contrats (-20 % d'efficacité au prochain, puis -10 % en plus par victoire, max -75 %)." },
      { title: 'Ce qu’on voit (ou pas)', description: "Au début : totaux investis par tous. Au milieu : Top 3 des scores, sans pseudos. En fin de contrat (blackout) : plus aucune info publique. Les vainqueurs ont un badge 🏅 visible dans le classement." },
    ],
  },
  {
    id: '2026-02-08-dons-ressources',
    publishedAt: '2026-02-08T18:00:00.000Z', // 08/02/2026 19h Paris
    title: 'Dons de ressources entre joueurs',
    type: 'major',
    items: [
      {
        title: 'Nouvel onglet Dons',
        description: "Un onglet « Dons » permet désormais d'envoyer des ressources (€, compétences, réputation) à un autre joueur — à condition qu'il soit moins bien classé que vous. La recherche par pseudo affiche uniquement les joueurs éligibles.",
      },
      {
        title: 'Limites et taxe',
        description: "Les plafonds sont basés sur 4 h de production du receveur (ou minimum absolu : 20 000 €, 10 000 comp., 1 000 rép.). Une fenêtre glissante de 24 h limite les dons par couple donneur-receveur. Une taxe de 20 % est appliquée : le receveur reçoit 80 % des montants envoyés.",
      },
      {
        title: 'Anti-abus',
        description: "Impossible de donner à soi-même ou à un joueur mieux classé. Les vérifications sont effectuées côté serveur à chaque tentative. Les dons aident les joueurs plus faibles sans permettre de « power funnel ».",
      },
    ],
  },
  {
    id: '2026-02-08-conquete-spatiale',
    publishedAt: '2026-02-08T14:00:00.000Z', // 08/02/2026 15h Paris
    title: 'Conquête Spatiale : fusées, astronautes et missions',
    type: 'major',
    items: [
      {
        title: 'Nouvelle feature Conquête Spatiale',
        description: "Un nouvel onglet « Conquête Spatiale » est disponible. Pour le débloquer : prenez le talent « Conquête Spatiale » dans les Spécialisations (branche Projets), puis complétez le projet « Conquête Spatiale » au niveau 1. Vous recevrez automatiquement votre première fusée.",
      },
      {
        title: 'Fusées et astronautes',
        description: "Les fusées sont réutilisables et renommables. Vous pouvez en posséder plusieurs : +1 fusée tous les 3 niveaux du projet Conquête Spatiale (niveaux 1, 4, 7, 10…). Les astronautes se recrutent en compétences : coût de base 10 000 comp., doublé pour chaque astronaute vivant possédé. Améliorer une fusée coûte 1 % de votre production €/h totale.",
      },
      {
        title: 'Missions spatiales',
        description: "Lancez des missions en choisissant une fusée disponible, une durée (1h à 12h selon le niveau du projet) et des astronautes. À l'échéance, le résultat est tiré : intact (fusée et équipage OK, gains accordés), endommagée (pertes possibles, gains accordés) ou catastrophe (perte fusée + équipage, 0 gain). Plus la durée est longue et plus vous envoyez d'astronautes, plus les gains potentiels augmentent — mais aussi les risques.",
      },
      {
        title: 'Événements et lore',
        description: "Chaque mission terminée est associée à un événement aléatoire (ex. « Sillage de Comète », « Micrométéorites », « Collision Orbitale ») avec une description immersive. Les gains sont calculés selon votre production au retour, avec une table de loot variée (€, compétences, réputation).",
      },
      {
        title: 'Notifications et résolution asynchrone',
        description: "Les missions se résolvent même si vous êtes déconnecté. Vous recevrez une notification navigateur à la fin de chaque mission (si activées). Consultez l'onglet Tuto pour plus de détails.",
      },
    ],
  },
  {
    id: '2026-02-08-projet-gafa-rentabilite',
    publishedAt: '2026-02-08T10:00:00.000Z', // 08/02/2026 11h Paris
    title: 'Projet GAFA et nouvelle rentabilité des entreprises',
    type: 'major',
    items: [
      {
        title: 'Projet GAFA : augmentez votre cap d\'entreprises',
        description: "Un nouveau projet « GAFA » est disponible dans l'onglet Projets. Chaque niveau complété augmente le nombre maximum d'entreprises que vous pouvez posséder de +1. Coût niveau 1 : 10 000 €, 5 000 compétences, 100 réputation. Les coûts sont multipliés par 10 à chaque niveau, et la durée par 5 (30 minutes de base). Le cap de base est de 1 entreprise ; il augmente uniquement via ce projet.",
      },
      {
        title: 'Nouvelle rentabilité dynamique',
        description: "La rentabilité de chaque entreprise dépend désormais de son ordre de création. L'entreprise principale (la première) reste à 100 %. Les suivantes démarrent avec une rentabilité réduite : 80 % pour la 2ᵉ (si vous n'en avez que 2), 70 % pour la dernière et 80 % pour l'avant-dernière (si vous en avez 3 ou plus). Lors de la création d'une nouvelle entreprise, les rentabilités se mettent à jour automatiquement : la plus pénalisée progresse vers le niveau supérieur. Jamais plus de deux entreprises ne sont pénalisées en même temps.",
      },
      {
        title: 'Création d\'entreprises gratuite et instantanée',
        description: "La création d'une nouvelle entreprise est désormais gratuite et immédiate. Plus de coûts par palier : le bouton « Nouvelle entreprise » crée directement une entreprise sans popup de confirmation. Le bouton n'apparaît que si vous avez encore de la place (cap déterminé par votre niveau du projet GAFA).",
      },
    ],
  },
  {
    id: '2026-02-07-refonte-specialisations',
    publishedAt: '2026-02-07T10:00:00.000Z', // 07/02/2026 11h Paris
    title: 'Refonte du système de spécialisations',
    type: 'major',
    items: [
      {
        title: 'Nouvelle page Spécialisations',
        description: "L'arbre de talents a été entièrement repensé. Trois branches sont affichées côte à côte : Production (bonus €, compétences, réputation, croissance exponentielle), Projets (coût et durée projets, chercheurs, bonus projets, Méga-projets) et Holding (talents coopératifs). L'arbre est affiché racines en haut, avec des flèches entre les nœuds pour visualiser les prérequis.",
      },
      {
        title: 'Chef de projet : talent, projet et employé',
        description: "Le talent « Chef de projets » (branche Projets) débloque le projet du même nom. Une fois le projet « Chef de projets » complété au moins au niveau 1, le type d'employé « Chef de projet » apparaît dans la liste : vous pouvez en recruter (cap de base 2, +2 par niveau du projet). Chaque Chef de projet augmente la production globale de 10 %. Le Tuto a été mis à jour avec le détail du fonctionnement.",
      },
      {
        title: 'Bonus et holding',
        description: "Les talents de la branche Holding (Leader, Capitaliste, Communiste, Vision long terme, Effet réseau, Évènementiel) s'appliquent à la production et aux événements de l'entreprise holding lorsque vous faites partie d'une holding. Les bonus de l'arbre s'appliquent à toutes vos entreprises.",
      },
    ],
  },
  {
    id: '2026-02-07-talents-bonus-projets',
    publishedAt: '2026-02-07T21:30:00.000Z', // 07/02 22h30 Paris
    title: 'Talents « Bonus projets » et « Méga-projets » : on vous explique',
    type: 'major',
    items: [
      {
        title: 'À quoi servent ces talents ?',
        description: "Ils n'ajoutent pas directement des €, compétences ou réputation. Ils augmentent l'effet de tous les bonus fournis par vos projets d'entreprise (Formation interne, Marketing digital, Agrandissement locaux, etc.). Plus vous montez vos projets, plus ces talents sont rentables.",
      },
      {
        title: 'Bonus projets +20 %',
        description: "Ce talent multiplie par 1,20 tous les bonus issus de vos projets. Par exemple : Formation interne niveau 2 donne normalement environ +10 % de production globale ; avec ce talent, vous obtenez environ +12 %.",
      },
      {
        title: 'Méga-projets +25 %',
        description: "Ce talent ajoute encore +25 % sur ces mêmes bonus. Si vous avez les deux talents, le multiplicateur total est 1,45 : tous les bonus de vos projets (formation, marketing, etc.) sont augmentés de 45 %.",
      },
      {
        title: 'Où en savoir plus',
        description: "Le Tuto a été mis à jour : section « Spécialisations » pour le détail des talents, et section « Projets » pour le lien avec les bonus.",
      },
    ],
  },
  {
    id: '2026-02-07-rentabilite-holding-tranches',
    publishedAt: '2026-02-07T20:00:00.000Z', // 07/02 21h Paris
    title: 'Rentabilité Holding : nouveau calcul par tranches de parts',
    type: 'major',
    items: [
      {
        title: 'Comment ça marche',
        description: "La production totale de l'entreprise holding est inchangée (rentabilité de base 40 % + 20 % × nombre de membres, max 120 %). En revanche, la part que chaque membre reçoit ne dépend plus uniquement de ses parts : elle dépend d'une tranche selon votre % de parts, puis vous touchez un pourcentage fixe de la production totale + vos parts.",
      },
      {
        title: 'Les 5 tranches',
        description: "• Moins de 1 % des parts → 10 % de la prod totale + vos parts (entre 10 et 11 % au total). • Entre 1 % et moins de 5 % → 50 % de la prod + vos parts (50 à 55 %). • Entre 5 % et 10 % → 80 % de la prod + vos parts (80 à 90 %). • Entre 10 % et 20 % → 90 % de la prod + vos parts (100 à 110 %). • Au moins 20 % des parts → 100 % de la prod + vos parts, plafonné à 130 %.",
      },
      {
        title: 'Où voir les détails',
        description: "Dans l'onglet Entreprise Holding, un encart « Répartition par tranches » résume ce calcul. Le Tuto (section Entreprise Holding) a été mis à jour avec le tableau complet.",
      },
    ],
  },
  {
    id: '2026-02-07-marché-holding-infra',
    publishedAt: '2026-02-07T18:00:00.000Z', // 07/02 19h Paris
    title: 'Marché, Holding et Entreprise Holding : nouveautés',
    type: 'major',
    items: [
      {
        title: 'Historique du Marché',
        description: "Dans l'onglet Marché, une section « Historique des achats et ventes » affiche désormais toutes vos transactions passées (achats et ventes), avec le détail (montants, interlocuteur, date). Un bouton Rafraîchir permet de recharger l'historique.",
      },
      {
        title: 'Holding : un seul Bras droit',
        description: "Une seule personne peut avoir le rôle Bras droit à la fois. Si quelqu'un l'a déjà, vous ne pouvez pas l'attribuer à un autre membre. Lors de l'arrivée d'un nouveau membre, si le Bras droit est déjà pris, il reçoit automatiquement le rôle « Membre ».",
      },
      {
        title: 'Holding : transfert au Bras droit',
        description: "Si le propriétaire de la holding quitte, le membre ayant le rôle Bras droit devient automatiquement le nouveau propriétaire.",
      },
      {
        title: 'Entreprise Holding : compteurs d\'infrastructures',
        description: "Chaque infrastructure affiche maintenant le nombre acheté entre parenthèses, par exemple « Chaise de bureau (4) ». Les quantités sont propres à votre holding.",
      },
      {
        title: 'Nouvelles infrastructures',
        description: "Cinq nouveaux achats sont disponibles dans l'onglet Entreprise Holding, avec le même fonctionnement que les chaises : Stylos (10 €), Machines à café (300 €), Plantes vertes (50 €), Cactus (50 €), Poster de Johnny Halliday (25 €). Chacun a son propre compteur.",
      },
    ],
  },
  {
    id: '2026-02-07-web-push',
    publishedAt: '2026-02-07T12:00:00.000Z', // 07/02 13h Paris
    title: 'Notifications navigateur',
    type: 'major',
    items: [
      {
        title: 'Web Push activées',
        description: "Les notifications navigateur sont désormais disponibles. Vous serez notifié quand : 🎟️ vous gagnez un nouveau ticket de roue ; 📰 une news est publiée ; 🚨 un évènement de holding apparaît. Pour les activer : Accueil (Détail de la production) → section « Notifications navigateur » → cliquer sur « Activer les notifications » et accepter la demande du navigateur.",
      },
    ],
  },
  {
    id: '2026-02-06-holding-events',
    publishedAt: '2026-02-07T02:00:00.000Z', // 07/02 3h Paris
    title: 'Évènements coopératifs Holding',
    type: 'major',
    items: [
      {
        title: 'Évènements Holding',
        description: "Des évènements liés aux Holdings peuvent désormais se déclencher de manière aléatoire, entre 12h et 20h (heure de Paris). Chaque évènement demande de contribuer des ressources (€, compétences, réputation) pour atteindre des objectifs communs. Succès = récompenses individuelles scalées + remboursement des contributions + bonus permanents pour la holding. Échec = remboursement complet des contributions. Voir l'onglet Tuto pour plus de précisions.",
      },
      {
        title: 'Pity timer',
        description: "0 jour sans évènement = 50% de chance, 1 jour = 75%, 2+ jours = 100% de chance de spawn.",
      },
      {
        title: 'Bonus permanents',
        description: "En cas de succès : +1% prod globale, -1% coût projets, +1 cap employés, +5% prod réputation, ou trésorerie passive. Si difficulté ≥7, deux bonus sont tirés.",
      },
    ],
  },
  {
    id: '2026-02-06-news-page',
    publishedAt: '2026-02-07T02:00:00.000Z', // 07/02 3h Paris
    title: "Nouvelle page News et refonte de l'Accueil",
    type: 'major',
    items: [
      {
        title: 'Page News',
        description: "Une nouvelle page News a été ajoutée pour vous tenir informé des modifications mineures ou majeures du jeu. Un indicateur s'affiche dans le menu lorsqu'il y a des actualités non lues.",
      },
      {
        title: "Détail de la production sur l'Accueil",
        description: "L'onglet Accueil a été entièrement repensé. Il affiche désormais un détail complet de votre production globale : production par entreprise, bonus des projets et spécialisations, bonus des bureaux, part de l'entreprise holding (si vous en faites partie) et le total.",
      },
    ],
  },
];
