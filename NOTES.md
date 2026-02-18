# Notes — Rework Conquête Spatiale (V Rising–like)

## Contraintes respectées
- **Zéro perte de données** : uniquement ajouts de colonnes et nouvelles tables. Aucun DROP/RENAME destructeur.
- **Historique conservé** : les anciennes missions restent en base avec `outcome = 'catastrophe'` ; le front affiche "LOST" pour catastrophe et pour le nouveau `outcome = 'lost'`.
- **Calculs critiques côté serveur** : probas, gains, loot, résolution = 100 % backend.
- **Résolution asynchrone** : worker/cron résout les missions dont `end_at <= now` même sans utilisateur connecté.

## Décisions de design

### Fusées
- **Capacité** : `capacity = upgrade_level` (1 place par niveau). Pas de colonne dédiée, lu depuis `upgrade_level`.
- **Valeur plafond** : `rocket_value_eur` = coût total investi en €. On conserve `euro_spent_total` (centimes) ; `value_eur = euro_spent_total / 100`. Aucune nouvelle colonne.
- **Coût upgrade** : `ceil(0.10 * production_euros_per_hour)` en euros au moment de l’achat. Stocké en centimes côté BDD : `euro_spent_total` augmente de `ceil(0.10 * prodEurPerHour) * 100`.
- **États** : `available` | `in_mission` | `destroyed` (inchangé).

### Astronautes
- **Traits** : stockés en `perk_id` (avantage) et `flaw_id` (désavantage, nullable). Catalogue en JS (`spaceTraits.config.js`). Pas de table `traits` en DB pour éviter migrations lourdes ; ajout possible plus tard.
- **Rareté** : colonne `rarity` ENUM('common','rare','epic','legendary'). Migration : `ALTER TABLE astronauts ADD COLUMN rarity VARCHAR(20) DEFAULT 'common'`, idem `perk_id`, `flaw_id` (VARCHAR pour clés du catalogue).
- **Anciens astronautes** : sans traits → `rarity = 'common'`, `perk_id` tiré déterministe (seed = owner_id + id), `flaw_id = null`. Détail dans section Migration.

### Missions
- **Outcome** : ajout de la valeur `'lost'` à l’ENUM (en plus de `intact`, `damaged`, `catastrophe`). Nouvelles missions utilisent `lost` ; l’historique garde `catastrophe` ; l’UI affiche "LOST" pour les deux.
- **Zone** : nouvelle colonne `zone_id` (VARCHAR ou INT si table zones). Pour la génération quotidienne on stocke un JSON par date ; `zone_id` en mission = clé dans ce JSON (ex. `easy_1`, `impossible_1`).
- **Tickets roue** : colonne `wheel_tickets_rewarded INT DEFAULT 0`.
- **Détails** : colonne `details_json` (JSON) pour preview probas, modificateurs, etc.

### Zones quotidiennes
- **Table** : `space_daily_zones` : `date_key VARCHAR(10) PRIMARY KEY`, `zones_json LONGTEXT`, `created_at`.
- **Génération** : à 00:00 Europe/Paris (ou au premier accès du jour si vide). Seed = date_key pour reproductibilité. 3 faciles + 2 moyennes + 1 difficile + 1 impossible, sans doublon dans chaque pool.
- **Modificateur du jour** : 0 ou 1 modificateur par zone, stocké dans `zones_json` (objet par zone avec `dailyModifier`).

### Boutique astronautes
- **Table** : `space_shop_state` : `owner_id INT PRIMARY KEY`, `refresh_at BIGINT`, `cost_multiplier DOUBLE DEFAULT 1`, `offers_json LONGTEXT`, `updated_at`.
- **Refresh** : toutes les 2h. `refresh_at` = prochain refresh en ms. Compte à rebours côté front = `refresh_at - Date.now()`.
- **Coût** : 10 000 compétences × (2 ^ N_vivants) pour chaque offre, sans multiplicateur. À l’achat : `cost_multiplier *= 2` et reroll de la case achetée (seed = owner_id + mission_id ou timestamp).
- **Offres** : 5 entrées dans `offers_json` (array). Chaque entrée : `{ rarity, perkId, flawId, tempId }`. À l’affichage, le coût affiché = coût calculé avec le multiplicateur actuel.

### Probas et bornes
- **LOST** : jamais < 10 % après modifs.
- **INTACT** : jamais < 5 % (impossible) / 10 % (autres).
- **Durée** : chaque heure au-delà de 1 : INTACT -= 2 %, DAMAGED += 2 % (LOST inchangé). Puis clamp INTACT min, LOST min, DAMAGED = 100 - INTACT - LOST.
- **Stacking bonus** : au-delà de +40 % gains totaux, chaque +10 % additionnel ne vaut que +5 % (soft cap).

### Arrondis
- Coût upgrade fusée : `Math.ceil(0.10 * prodEurPerHour)` en euros, puis × 100 pour centimes.
- Gains : `Math.floor` par ressource après répartition.
- Probas : entiers (0–100), somme = 100 ; ajustement sur DAMAGED si besoin.

### Worker / résolution
- Périodiquement (ex. toutes les 60 s) : `SELECT * FROM missions WHERE status = 'active' AND end_at <= ?`, pour chaque mission : lock, calcul outcome (RNG seed = mission_id + zone_id + start_at), appliquer gains/pertes, mettre à jour fusée/astronautes, `status = 'resolved'`.
- Idempotence : vérifier `status = 'active'` dans un lock avant de résoudre.

### Migration des données existantes
- **Fusées** : garder `upgrade_level`, `euro_spent_total`. Pas de changement de schéma pour la valeur.
- **Astronautes** : `ALTER TABLE astronauts ADD COLUMN rarity VARCHAR(20) DEFAULT 'common'`, `ADD COLUMN perk_id VARCHAR(64) NULL`, `ADD COLUMN flaw_id VARCHAR(64) NULL`. Pour chaque astronaute existant sans `perk_id` : attribuer un trait commun aléatoire déterministe (seed = owner_id + id), `flaw_id = null`.
- **Missions** : ajout colonnes `zone_id`, `wheel_tickets_rewarded`, `details_json`. Anciennes missions : `zone_id = 'legacy'`, tickets = 0, details_json = null. Affichage historique : "Mission (ancien système)" si `zone_id = 'legacy'`.

## Fichiers principaux (référence)
- Config traits : `backend/src/config/spaceTraits.js`
- Zones quotidiennes : `backend/src/services/spaceZones.service.js`
- Boutique : `backend/src/services/spaceShop.service.js`
- Résolution missions : `backend/src/services/spaceMissionResolution.service.js`
- Worker : appel depuis `server.js` (setInterval) ou script cron externe.
- Front : `frontend/src/pages/SpaceConquest.vue` (rework sections Zones, Fusées, Astronautes, Boutique, Préparer mission, Historique).

## Images zones
- Placeholder : `/assets/zones/placeholder.svg` (fichier dans `frontend/public/assets/zones/placeholder.svg`). TODO : remplacer par images générées plus tard.

## Popups narratives (Conquête spatiale)
- **Comportement** : une popup narrative aléatoire, au maximum une fois par mission, affichée à la résolution (écran résultat / historique). Aucun impact sur les gains, risques ou pertes.
- **Déclenchement** : à la résolution de la mission (INTACT / DAMAGED / LOST) ; tirage déterministe (seed = `mission_id + owner_id`) pour éviter les incohérences au rechargement.
- **Stockage** : colonnes `popup_id` (VARCHAR 64) et `popup_text` (VARCHAR 500) sur `missions` ; popup figée même si le catalogue évolue.
- **Catalogue** : `backend/src/config/spacePopups.js` (id, text, tags optionnels, enabled). Tirage uniforme parmi les popups activées.
- **UI** : modal non bloquante sur la page Conquête spatiale (historique) ; une popup affichée à la fois ; sessionStorage pour ne pas réafficher après rechargement.

### Évolutions prévues (sans implémentation actuelle)
- Popups spécifiques par zone.
- Popups spécifiques aux missions LOST.
- Popups liées aux traits des astronautes.
- Raretés de popups (poids de tirage).
- Option joueur « Désactiver les popups » (préparé côté logique : catalogue `enabled`, désactivable plus tard).
