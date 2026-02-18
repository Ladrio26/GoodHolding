<template>
  <div class="tuto-page">
    <nav class="tuto-nav">
      <button
        v-for="s in sections"
        :key="s.id"
        type="button"
        class="tuto-nav-btn"
        :class="{ active: activeSection === s.id }"
        @click="scrollTo(s.id)"
      >
        {{ s.icon }} {{ s.title }}
      </button>
    </nav>

    <div class="tuto-content">
      <div class="tuto-content-inner">
        <h1>📖 Tutoriel — Guide du jeu</h1>
        <p class="tuto-intro">
          Ce tutoriel explique le fonctionnement de Goodholding, un jeu de gestion d'entreprises.
        </p>

        <section v-for="s in sections" :key="s.id" :id="s.id" class="tuto-section">
          <h2>{{ s.icon }} {{ s.title }}</h2>
          <div v-html="s.content" class="tuto-text"></div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

const activeSection = ref('ressources');

const sections = [
  {
    id: 'ressources',
    icon: '💰',
    title: 'Les ressources',
    content: `
      <p>Trois ressources principales alimentent votre progression :</p>
      <ul>
        <li><strong>€ (Euros)</strong> : monnaie principale. Vous en gagnez via la production des Commerciaux.</li>
        <li><strong>🧠 Compétences</strong> : produites par les Ingénieurs. Nécessaires pour recruter des employés qualifiés et lancer des projets.</li>
        <li><strong>⭐ Réputation</strong> : produite par les Responsables Marketing. Débloquée via les objectifs et utilisée pour certains achats.</li>
      </ul>
      <p>Les ressources sont <strong>globales</strong> : elles sont partagées entre toutes vos entreprises.</p>
      <p>La production est passive : elle continue même quand vous n'êtes pas connecté (dans la limite du dernier tick enregistré).</p>
    `,
  },
  {
    id: 'entreprises',
    icon: '🏢',
    title: 'Les entreprises',
    content: `
      <p>Vous pouvez posséder <strong>plusieurs entreprises</strong>. Le nombre max dépend du projet <strong>GAFA</strong> (voir section Projets) : cap de base 1, +1 par niveau GAFA complété.</p>
      <p>Chaque entreprise a :</p>
      <ul>
        <li>ses propres employés</li>
        <li>sa propre limite d'employés (cap bureaux + projets)</li>
        <li>un multiplicateur de <strong>rentabilité</strong> dynamique selon l'ordre de création</li>
      </ul>
      <p><strong>Rentabilité</strong> : l'entreprise principale (la première) reste à 100 %. Les suivantes démarrent avec une rentabilité réduite (70 % ou 80 %) qui augmente automatiquement quand vous créez une nouvelle entreprise — jamais plus de deux entreprises pénalisées en même temps.</p>
      <p><strong>Création gratuite et instantanée</strong> : le bouton « Nouvelle entreprise » crée directement une entreprise (sans coût, sans popup). Le bouton n'apparaît que si vous avez de la place (cap déterminé par GAFA).</p>
      <p>Le menu latéral affiche X / Y entreprises et la rentabilité de chacune. Cliquez sur une entreprise pour l'activer (Employés, Bureau).</p>
      <p><strong>🏛 Entreprise Holding</strong> : si vous appartenez à une holding, un onglet spécial apparaît. Voir la section Holding.</p>
    `,
  },
  {
    id: 'employes',
    icon: '👥',
    title: 'Employés',
    content: `
      <p>Rendez-vous dans <strong>Employés</strong> pour recruter. Chaque type d'employé a un rôle :</p>
      <ul>
        <li><strong>Commercial</strong> → produit des €</li>
        <li><strong>Ingénieur</strong> → produit des compétences</li>
        <li><strong>Responsable Marketing</strong> → produit de la réputation</li>
        <li><strong>Chef de service</strong> → booste la production des Commerciaux (+5 % par niveau)</li>
        <li><strong>Directeur technique (CTO)</strong> → booste les Ingénieurs (+5 % par niveau)</li>
        <li><strong>Expert</strong> → booste les Responsables Marketing (+5 % par niveau)</li>
        <li><strong>Chercheur</strong> → réduit la durée des projets</li>
        <li><strong>Chef de projet</strong> → +1 % production globale par Chef de projet (déblocage et cap spéciaux, voir ci-dessous)</li>
      </ul>
      <p>Le coût de recrutement <strong>augmente</strong> à chaque nouvel employé du même type. La production augmente aussi (+20 % par employé productif).</p>
      <p><strong>Fonctionnement Chef de projet</strong> : ce type n'apparaît que si vous avez débloqué le <em>talent</em> « Chef de projets » (Spécialisations, branche Projets) et complété au moins le niveau 1 du <em>projet</em> « Chef de projets ». Le cap des Chefs de projet est de 2 de base, puis +2 par niveau du projet (ex. projet niveau 3 → cap 2+2×3 = 8). Chaque Chef de projet donne +1 % de production globale à l'entreprise.</p>
      <p>La limite d'employés dépend des <strong>bureaux</strong> et des projets. Voir Bureau et Projets.</p>
    `,
  },
  {
    id: 'projets',
    icon: '🚀',
    title: 'Projets',
    content: `
      <p>Les <strong>projets</strong> donnent des bonus permanents une fois terminés :</p>
      <ul>
        <li><strong>GAFA</strong> : +1 cap entreprises par niveau. Coût niveau 1 : 10 000 €, 5 000 compétences, 100 réputation. Coût ×10 par niveau, durée ×5 (30 min de base). Seul moyen d'augmenter le nombre d'entreprises possédables.</li>
        <li><strong>Recrutement optimisé</strong> : -2 % coût d'embauche par niveau</li>
        <li><strong>Formation interne</strong> : +1 % production globale par niveau</li>
        <li><strong>Marketing digital</strong> : +2 % production réputation par niveau</li>
        <li><strong>Agrandissement locaux</strong> : +3 cap employés par niveau</li>
        <li><strong>Séminaire Commercial / Ingénieur</strong> : +1 % production du type correspondant par niveau</li>
        <li><strong>Chef de projets</strong> : +2 cap Chefs de projet par niveau (projet débloqué par le talent du même nom dans Spécialisations)</li>
        <li><strong>Hacking</strong> et <strong>Cybersécurité</strong> : visibles uniquement si vous avez le talent « Doctrine Cyber ». Ils augmentent votre puissance d'attaque et de défense en PvP. Règle importante : votre niveau en Hacking ne peut pas dépasser votre niveau en Cybersécurité de plus de 2 (ex. Cybersécurité 3 → Hacking max 5).</li>
        <li><strong>Conquête Spatiale</strong> : débloque fusées, astronautes et missions (voir section dédiée)</li>
        <li><strong>Pensée optimale</strong> : réduit de moitié la durée de tous les projets (une fois complété)</li>
      </ul>
      <p>Un seul projet peut être en cours à la fois. La durée et le coût augmentent à chaque niveau (×2 par niveau pour la plupart ; GAFA utilise ×10 pour le coût et ×5 pour la durée). Les <strong>Chercheurs</strong> réduisent la durée des projets.</p>
      <p>Les bonus projets s'appliquent à toutes vos entreprises. Les talents <strong>Bonus projets +20 %</strong> et <strong>Méga-projets +25 %</strong> (arbre Spécialisations, branche Projets) multiplient l'effet de ces bonus — voir section Spécialisations.</p>
    `,
  },
  {
    id: 'bureau',
    icon: '🏢',
    title: 'Bureau',
    content: `
      <p>Le <strong>Bureau</strong> permet d'acheter des espaces pour augmenter la limite d'employés et booster la production. La limite de base est de <strong>20 employés</strong> par entreprise, à laquelle s'ajoutent les bonus des bureaux et des projets.</p>
      <ul>
        <li><strong>Petits Bureaux</strong> (max 3) : +10 cap chacun</li>
        <li><strong>Bureaux moyens</strong> (max 3) : +15 cap chacun</li>
        <li><strong>Grand Bureaux</strong> (illimité) : +20 cap chacun</li>
        <li><strong>Salle de pause</strong> : +2 % production Commerciaux</li>
        <li><strong>Cafeteria</strong> : +2 % production Ingénieurs</li>
        <li><strong>Open Space</strong> : +2 % production Responsables Marketing</li>
      </ul>
      <p>Le coût double à chaque achat du même type. Les bureaux sont par entreprise.</p>
    `,
  },
  {
    id: 'specialisations',
    icon: '🌳',
    title: 'Spécialisations (Arbre de talents)',
    content: `
      <p>Les <strong>points de talents</strong> se gagnent en validant certains objectifs. Ils permettent d'acheter des nœuds dans l'arbre de talents.</p>
      <p>Chaque nœud donne un bonus (réduction coût embauche, bonus production, réduction durée projets, etc.). Certains nœuds requièrent d'autres nœuds préalables.</p>
      <p>Les bonus s'appliquent à toutes vos entreprises.</p>
      <p><strong>Talents « Bonus projets » et « Méga-projets »</strong> (branche Projets) : ils n'ajoutent pas de bonus directs. Ils <em>multiplient</em> l'effet de tous les bonus fournis par vos <strong>projets d'entreprise</strong> (Formation interne, Marketing digital, etc.). « Bonus projets +20 % » = +20 % sur ces bonus ; « Méga-projets +25 % » = encore +25 %. Avec les deux, chaque niveau de projet complété est 45 % plus rentable. À prendre si vous montez souvent vos projets.</p>
      <p><strong>Talent « Contrats Mondiaux »</strong> (branche Projets) : débloque l'onglet Contrats Mondiaux. Voir section Contrats Mondiaux.</p>
      <p><strong>Talent « Doctrine Cyber »</strong> (branche Projets) : nécessite Contrats Mondiaux. Débloque les projets Hacking et Cybersécurité ainsi que le système d'attaques PvP. Voir section PvP Cyber.</p>
      <p><strong>Talent « Conquête Spatiale »</strong> (branche Projets) : nécessite Doctrine Cyber. Débloque le projet du même nom. Voir section Conquête Spatiale.</p>
    `,
  },
  {
    id: 'contrats-mondiaux',
    icon: '🌍',
    title: 'Contrats Mondiaux (PvP)',
    content: `
      <p>Les <strong>Contrats Mondiaux</strong> sont un mode compétitif de fin de jeu : vous dépensez des ressources (€, compétences, réputation) pour monter un score. À la fin du contrat, celui qui a le meilleur score gagne une récompense. Pour y accéder : débloquez le talent « Contrats Mondiaux » dans les Spécialisations (branche Projets).</p>
      <p><strong>Attention</strong> : les €, compétences et réputation que vous investissez <strong>ne sont jamais remboursés</strong>, que vous gagniez ou non. C'est une mise définitive.</p>
      <p><strong>Quand ça se passe ?</strong> Un nouveau contrat commence tous les <strong>2 jours à 20 h</strong> (heure de Paris) et dure <strong>48 h</strong>. Dès qu'un contrat se termine, le suivant démarre tout de suite : il y a toujours un contrat en cours.</p>
      <p><strong>Comment se calcule le score ?</strong> Les trois ressources ne pèsent pas pareil : environ <strong>9 €</strong> comptent comme <strong>3 compétences</strong> ou <strong>1 réputation</strong>. Vous pouvez investir en plusieurs fois pendant les 48 h. Plus vous mettez, plus votre score de base monte.</p>
      <p><strong>L'efficacité (et le malus des gagnants)</strong> : votre score « utile » pour gagner est affiché (ex. « Efficacité 72 % »). Si vous avez déjà gagné un contrat, vous avez un malus : <strong>-20 %</strong> sur le contrat qui suit votre victoire, puis <strong>-10 %</strong> en plus à chaque nouvelle victoire (pour éviter qu'un même joueur gagne tout le temps). Le malus ne peut pas dépasser <strong>-75 %</strong> au total.</p>
      <p><strong>Ce que tout le monde peut voir</strong>, selon l'heure dans le contrat :</p>
      <ul>
        <li><strong>Début (0 à 36 h)</strong> : les totaux investis par tous (combien d'€, de comp., de rép. au total).</li>
        <li><strong>Milieu (36 à 46 h)</strong> : le Top 3 des scores, <strong>sans les pseudos</strong> (juste les chiffres).</li>
        <li><strong>Fin (46 à 48 h, blackout)</strong> : plus aucune info publique. Vous voyez toujours votre propre score, le temps restant et vous pouvez encore investir.</li>
      </ul>
      <p><strong>Récompense du gagnant</strong> : appliquée pendant <strong>7 jours</strong>. En échange, le gagnant subit le malus décrit plus haut sur les prochains contrats.</p>
      <p><strong>🎁 Récompenses dynamiques</strong> : à chaque nouveau contrat (tous les 2 jours à 20 h Paris), la récompense principale est <strong>tirée au sort</strong> parmi : +20 % production totale ; +40 % production d'€ ; +45 % production de Compétences ; +60 % production de Réputation. Le tirage est pondéré : certains types sortent un peu plus souvent. La récompense du contrat en cours est affichée dans l'onglet (bloc « Récompense principale »), même pendant le blackout. Cela rend chaque contrat stratégiquement différent selon que vous privilégiez les €, les compétences ou la réputation.</p>
      <p><strong>Non-cumul multiplicatif</strong> : si vous gagnez deux contrats avec la même récompense (ex. +40 % € deux fois), les bonus ne se multiplient pas : seule la <strong>durée est prolongée</strong> (7 jours à partir de la dernière victoire). En revanche, des récompenses de <strong>types différents</strong> (ex. +40 % € et +60 % réputation) s'ajoutent : vous pouvez cumuler un buff € et un buff réputation.</p>
      <p><strong>Historique</strong> : dans l'onglet Contrats Mondiaux, le bouton « Historique des contrats » liste les contrats passés avec le gagnant, le score et la récompense exacte du contrat.</p>
      <p><strong>Badge au classement</strong> : les joueurs qui ont gagné au moins un contrat ont une icône 🏅 à côté de leur pseudo. En passant la souris dessus : dernier contrat gagné et date.</p>
    `,
  },
  {
    id: 'pvp-cyber',
    icon: '🛡️',
    title: 'PvP Cyber (attaques)',
    content: `
      <p>Le <strong>PvP Cyber</strong> est débloqué par le talent « Doctrine Cyber » (Spécialisations, branche Projets). Il permet d'attaquer d'autres joueurs qui ont aussi ce talent.</p>
      <p><strong>Puissance d'attaque et de défense</strong> : elles viennent des projets <strong>Hacking</strong> (attaque) et <strong>Cybersécurité</strong> (défense). Plus vos niveaux sont élevés, plus vous êtes fort en attaque ou en défense. Au moment du lancement d'une attaque, le serveur enregistre ces valeurs pour toute la durée de l'attaque.</p>
      <p><strong>Déroulement d'une attaque</strong> : vous choisissez une cible. L'attaque dure 30 minutes. Votre chance de succès dépend de votre puissance d'attaque face à la puissance de défense de l'adversaire (plus vous êtes fort et lui faible, plus vous avez de chances de gagner). En cas de succès, vous lui prenez une partie de sa réputation, plafonnée à l'équivalent d'une heure de sa production. En cas d'échec, vous ne gagnez rien.</p>
      <p><strong>Limites (cooldowns)</strong> : vous ne pouvez lancer qu'une attaque toutes les <strong>4 heures</strong> ; vous ne pouvez pas réattaquer la <strong>même cible</strong> avant <strong>12 heures</strong> ; et après avoir été attaqué, vous êtes protégé pendant <strong>8 heures</strong> (personne ne peut vous attaquer à nouveau pendant ce délai). Toutes ces vérifications sont faites côté serveur.</p>
      <p><strong>Classement PvP</strong> : dans l'onglet Classement, un bouton « PvP » permet d'afficher le classement par score PvP (chaque joueur part de 1000 ; le score monte ou baisse selon les victoires et défaites). Le classement par Score classique reste disponible via le bouton « Score ».</p>
      <p>Le mode PvP peut être temporairement désactivé par la configuration du serveur ; dans ce cas, l'accès aux attaques et au classement PvP est masqué ou bloqué.</p>
    `,
  },
  {
    id: 'conquete-spatiale',
    icon: '🚀',
    title: 'Conquête Spatiale (V2)',
    content: `
      <p>La <strong>Conquête Spatiale</strong> est un rework complet (V2) : zones du jour, boutique astronautes, traits (avantages/désavantages) et probabilités dynamiques. Déblocage : talent « Conquête Spatiale » (Spécialisations, branche Projets) puis projet « Conquête Spatiale » au niveau 1. Vous recevez alors votre première fusée et l'onglet devient accessible.</p>
      <p><strong>Fusées</strong> : réutilisables, renommables. Nombre de fusées = 1 au niveau 1 du projet, puis +1 tous les 3 niveaux (1, 4, 7, 10…). Capacité d'une fusée = son niveau (1 place par niveau, max 10). Améliorer une fusée coûte <strong>10 %</strong> de votre production €/h au moment de l'achat. Chaque niveau augmente la valeur de la fusée et le plafond des gains (lié à 5× la valeur en €).</p>
      <p><strong>Astronautes</strong> : recrutés uniquement via la <strong>boutique</strong> (4 offres, rafraîchies toutes les 2 h). Coût en compétences : <strong>10 000 × 2^(astronautes vivants)</strong> (ex. 0 vivant → 10 000, 1 vivant → 20 000, 2 vivants → 40 000). Chaque astronaute a une <strong>rareté</strong> (commun, rare, épique, légendaire) et des <strong>traits</strong> : un avantage (perk) et éventuellement un désavantage (flaw). Ces traits modifient les probabilités de résultat (Intact / Endommagée / Perte) et les gains selon la zone. Les astronautes peuvent être perdus en mission.</p>
      <p><strong>Zones du jour</strong> : chaque jour, <strong>7 zones</strong> sont générées pour tous les joueurs (3 faciles, 2 moyennes, 1 difficile, 1 impossible). Chaque zone a un nom, une difficulté, des probabilités de base (Intact / Endommagée / Perte) et un multiplicateur de gains. Un <strong>modificateur du jour</strong> peut s'appliquer à une zone (ex. Fenêtre Favorable +5 % Intact, Instabilité Gravitationnelle -5 % Intact…). Les zones difficiles et impossible peuvent donner des <strong>tickets de roue</strong> en cas de succès (1 ticket pour difficile, 5 pour impossible).</p>
      <p><strong>Lancer une mission</strong> : vous choisissez <strong>obligatoirement une zone</strong> du jour, une fusée disponible, une durée (1 h à min(12 h, niveau projet)) et des astronautes (jusqu'à la capacité de la fusée). Les probabilités finales dépendent de la zone, de la durée (chaque heure en plus réduit un peu Intact et augmente Endommagée) et des traits de l'équipage. Les gains sont plafonnés par la valeur de la fusée et répartis en €, compétences et réputation selon le profil de la zone ; les traits peuvent augmenter ou réduire les gains.</p>
      <p><strong>Résultats</strong> : <strong>Intact</strong> (tout va bien, gains complets + tickets si zone concernée) ; <strong>Endommagée</strong> (pertes possibles de niveaux de fusée et/ou morts d'astronautes, gains tout de même versés) ; <strong>Perte</strong> (fusée détruite, tous les astronautes perdus, aucun gain). En Perte, la fusée disparaît du hangar et les astronautes sont marqués morts ou disparus.</p>
      <p><strong>Résolution asynchrone</strong> : les missions se terminent même si vous êtes déconnecté. Un job serveur résout les missions échues. Les gains sont calculés selon votre production au moment du retour. Notification navigateur possible à la fin de chaque mission si activée.</p>
      <p><strong>Popups narratives</strong> : à la fin d'une mission, une anecdote humoristique peut s'afficher (une seule par mission, sans impact sur les gains). Purement cosmétique.</p>
    `,
  },
  {
    id: 'holding',
    icon: '🤝',
    title: 'Holding (Guilde)',
    content: `
      <p>Une <strong>holding</strong> est une guilde coopérative. Vous pouvez en créer une ou rejoindre une existante (sur demande).</p>
      <p>Dans une holding, vous pouvez :</p>
      <ul>
        <li><strong>Contribuer</strong> : céder un % de votre production d'€ à la trésorerie de la holding</li>
        <li><strong>Acheter des upgrades</strong> : la trésorerie permet d'acheter des bonus partagés (prod globale, réduction durée projets, etc.)</li>
      </ul>
      <p>La holding a une <strong>entreprise holding</strong> à part entière : employés, projets, bureaux. Voir section suivante.</p>
    `,
  },
  {
    id: 'holding-company',
    icon: '🏛',
    title: 'Entreprise Holding',
    content: `
      <p>L'<strong>entreprise holding</strong> est une entreprise coopérative partagée par tous les membres. Elle fonctionne comme une entreprise normale mais :</p>
      <ul>
        <li>les membres paient <strong>tout</strong> avec leurs ressources personnelles (€, compétences, réputation)</li>
        <li>chaque dépense = <strong>investissement</strong> dans la holding</li>
        <li>l'investissement donne des <strong>parts</strong> (en % du total investi par la holding)</li>
        <li>la part de production que vous recevez dépend d'une <strong>tranche</strong> selon votre % de parts (voir tableau ci-dessous)</li>
      </ul>
      <p><strong>Rentabilité de base</strong> de la holding : 40 % + 20 % × nombre de membres (max 120 %). La production totale de l'entreprise holding est calculée avec ce multiplicateur.</p>
      <p><strong>Répartition par tranches</strong> : chaque membre est classé dans une seule tranche selon son % de parts. Vous touchez alors un pourcentage fixe de la <em>production totale</em> + vos parts (ajoutées au pourcentage). Plus vous avez de parts, plus la tranche est avantageuse :</p>
      <table class="tuto-table">
        <thead><tr><th>Vos parts</th><th>Vous touchez</th><th>Total (ex.)</th></tr></thead>
        <tbody>
          <tr><td>Moins de 1 %</td><td>10 % de la prod totale + vos parts</td><td>10 à 11 %</td></tr>
          <tr><td>1 % à moins de 5 %</td><td>50 % de la prod + vos parts</td><td>50 à 55 %</td></tr>
          <tr><td>5 % à moins de 10 %</td><td>80 % de la prod + vos parts</td><td>80 à 90 %</td></tr>
          <tr><td>10 % à 20 %</td><td>90 % de la prod + vos parts</td><td>100 à 110 %</td></tr>
          <tr><td>Au moins 20 %</td><td>100 % de la prod + vos parts (plafonné à 130 %)</td><td>100 à 130 %</td></tr>
        </tbody>
      </table>
      <p><strong>Cap employés</strong> : 20 de base + bureaux holding + bonus projets holding.</p>
      <p>Les investissements comptent dans votre <strong>score</strong> (classement).</p>
    `,
  },
  {
    id: 'holding-events',
    icon: '⚠️',
    title: 'Évènements Holding',
    content: `
      <p>Les <strong>évènements holding</strong> sont des défis coopératifs qui apparaissent chaque jour <strong>à 18 h</strong> (heure de Paris). Un seul évènement par holding et par jour peut être actif.</p>
      <ul>
        <li>Nécessitent une <strong>coopération</strong> entre tous les membres : chacun contribue en €, compétences ou réputation pour atteindre les objectifs</li>
        <li><strong>Récompenses individuelles</strong> en cas de succès : 1 h de votre production × multiplicateur (difficulté), + bonus si vous avez le talent Évènementiel</li>
        <li><strong>Remboursement des contributions</strong> dans tous les cas — succès ou échec, ce que vous avez investi vous est rendu</li>
        <li><strong>Bonus permanents</strong> pour la holding en cas de succès (prod globale, coût projets, cap employés, réputation, trésorerie passive)</li>
      </ul>
      <p>Un onglet <strong>Évènement</strong> apparaît dans le menu lorsqu'un évènement est actif ou vient de se terminer (visible jusqu'à 1 h après la fin). En fin d'évènement réussi, vos gains individuels (récompense, hors remboursement) s'affichent sous le message de succès.</p>
    `,
  },
  {
    id: 'marche',
    icon: '📊',
    title: 'Marché',
    content: `
      <p>Le <strong>marché</strong> permet d'échanger des € contre des compétences (et inversement) avec d'autres joueurs.</p>
      <p>Vous pouvez créer des offres (vendre des € contre des compétences, ou des compétences contre des €) ou acheter les offres des autres. Les prix sont encadrés : vente d'€ entre 50 % et 100 % de la valeur en compétences ; vente de compétences entre 100 % et 200 % de la valeur en €. Une seule offre en attente par joueur à la fois.</p>
    `,
  },
  {
    id: 'dons',
    icon: '🎁',
    title: 'Dons',
    content: `
      <p>L'onglet <strong>Dons</strong> permet d'envoyer des ressources (€, compétences, réputation) à un joueur <strong>moins bien classé</strong> que vous. Vous ne pouvez pas donner à un joueur mieux classé ou à vous-même.</p>
      <p><strong>Plafonds</strong> : par couple donneur → receveur, le plafond max sur 24 h (fenêtre glissante) est le plus élevé entre 4 h de production du receveur et un minimum absolu (20 000 €, 10 000 comp., 1 000 rép.). Les dons déjà effectués sur les 24 dernières heures sont soustraits de ce plafond.</p>
      <p><strong>Taxe de 20 %</strong> : le receveur reçoit 80 % des montants envoyés. Les 20 % sont détruits (sink économique).</p>
      <p>La recherche par pseudo affiche uniquement les joueurs éligibles (moins bien classés). Le receveur reçoit une notification si les notifications navigateur sont activées.</p>
    `,
  },
  {
    id: 'roue',
    icon: '🎡',
    title: 'Roue',
    content: `
      <p>La <strong>roue</strong> donne des bonus aléatoires (€, compétences, tickets, etc.).</p>
      <p>Chaque tour coûte <strong>1 ticket</strong>. Les tickets se gagnent :</p>
      <ul>
        <li><strong>passivement</strong> : 3 tickets toutes les 24 h</li>
        <li>en réalisant des objectifs</li>
        <li>en régénérant 1 ticket par heure quand vous êtes à 0</li>
      </ul>
    `,
  },
  {
    id: 'objectifs',
    icon: '🎯',
    title: 'Objectifs (Achievements)',
    content: `
      <p>Les <strong>objectifs</strong> récompensent certaines actions (nombre d'employés, production, etc.).</p>
      <p>Chaque objectif débloqué donne des récompenses : €, compétences, réputation, tickets, points de talents.</p>
      <p>Pensez à <strong>valider</strong> les objectifs terminés pour recevoir les récompenses.</p>
    `,
  },
  {
    id: 'classement',
    icon: '🏆',
    title: 'Classement',
    content: `
      <p>Deux modes de classement sont disponibles en haut de la page : <strong>Score</strong> (par défaut) et <strong>PvP</strong>.</p>
      <p><strong>Classement Score</strong> : le score d'un joueur = (euros dépensés + compétences dépensées) / 1000. Les dépenses incluent embauches, projets, bureaux, investissements holding. La réputation ne compte pas. Plus vous dépensez (et investissez dans la holding), plus votre score monte.</p>
      <p><strong>Classement PvP</strong> : affiche les joueurs triés par leur score PvP (chaque joueur part à 1000 ; le score évolue avec les victoires et défaites en attaque). Ce mode n'apparaît que si le PvP est activé sur le serveur.</p>
    `,
  },
  {
    id: 'chat',
    icon: '💬',
    title: 'Chat',
    content: `
      <p>Le <strong>chat</strong> global permet d'échanger avec les autres joueurs connectés. Idéal pour coordonner une holding ou discuter.</p>
    `,
  },
];

function scrollTo(id) {
  activeSection.value = id;
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

onMounted(() => {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          activeSection.value = e.target.id;
        }
      });
    },
    { rootMargin: '-100px 0px -70% 0px', threshold: 0 }
  );
  sections.forEach((s) => {
    const el = document.getElementById(s.id);
    if (el) observer.observe(el);
  });
});
</script>

<style scoped>
.tuto-page {
  position: relative;
  padding: 0 0 2rem 0;
}

.tuto-nav {
  position: fixed;
  left: 0;
  top: 120px;
  bottom: 0;
  width: 200px;
  padding: 0.75rem 0.5rem;
  background: rgba(30, 41, 59, 0.95);
  border-right: 1px solid var(--border);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  z-index: 10;
}

.tuto-nav-btn {
  padding: 0.4rem 0.6rem;
  font-size: 0.8rem;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(15, 23, 42, 0.6);
  color: var(--text-muted);
  cursor: pointer;
  white-space: nowrap;
  text-align: left;
}

.tuto-nav-btn:hover {
  background: rgba(51, 65, 85, 0.8);
  color: var(--text);
}

.tuto-nav-btn.active {
  border-color: var(--accent);
  background: var(--accent-bg);
  color: var(--accent-hover);
}

.tuto-content {
  margin-left: 200px;
  padding: 0.5rem 1rem 2rem;
  display: flex;
  justify-content: center;
}

.tuto-content-inner {
  max-width: 720px;
  width: 100%;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.tuto-content-inner .tuto-section {
  text-align: left;
}

.tuto-page h1 {
  margin: 0 0 0.5rem 0;
  font-size: 1.35rem;
}

.tuto-intro {
  margin: 0 0 1.5rem 0;
  color: var(--text-muted);
  font-size: 0.95rem;
}

.tuto-section {
  scroll-margin-top: 1rem;
}

.tuto-section h2 {
  margin: 0 0 0.5rem 0;
  font-size: 1.1rem;
  color: var(--text);
}

.tuto-text {
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--text-muted);
}

.tuto-text :deep(p) {
  margin: 0 0 0.5rem 0;
}

.tuto-text :deep(p:last-child) {
  margin-bottom: 0;
}

.tuto-text :deep(ul) {
  margin: 0.35rem 0 0.75rem 0;
  padding-left: 1.25rem;
}

.tuto-text :deep(li) {
  margin-bottom: 0.25rem;
}

.tuto-text :deep(strong) {
  color: var(--text);
}

.tuto-text :deep(code) {
  display: inline-block;
  padding: 0.15rem 0.4rem;
  font-size: 0.85em;
  background: rgba(15, 23, 42, 0.8);
  border-radius: 4px;
  border: 1px solid var(--border);
  margin: 0.25rem 0;
}

.tuto-text :deep(table.tuto-table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
  margin: 0.5rem 0 0.75rem 0;
}

.tuto-text :deep(.tuto-table th),
.tuto-text :deep(.tuto-table td) {
  padding: 0.35rem 0.5rem;
  text-align: left;
  border: 1px solid var(--border);
}

.tuto-text :deep(.tuto-table th) {
  background: rgba(30, 41, 59, 0.6);
  color: var(--text);
}

.tuto-text :deep(.tuto-table tbody tr:nth-child(even)) {
  background: rgba(15, 23, 42, 0.3);
}

@media (max-width: 768px) {
  .tuto-nav {
    position: static;
    width: 100%;
    top: auto;
    bottom: auto;
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: flex-start;
    padding: 0.5rem;
    margin-bottom: 1rem;
    border-right: none;
    border-bottom: 1px solid var(--border);
  }

  .tuto-content {
    margin-left: 0;
    padding: 0.5rem 0 2rem;
  }
}
</style>
