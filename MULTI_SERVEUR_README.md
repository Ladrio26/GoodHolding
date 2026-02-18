# Multi-Serveurs Goodholding

## Architecture

- **Chaque serveur** = base de données distincte (mondes séparés)
- **Choix du serveur** à l'inscription et à la connexion
- **server_id** verrouillé en session (JWT), jamais fourni par GET/POST sur pages authentifiées

## Fichiers principaux

- `backend/src/config/servers.js` : whitelist des serveurs (s1, s2...)
- `backend/src/lib/DbFactory.js` : connexions MySQL par serveur
- `backend/src/lib/ServerContext.js` : validation server_id + signature HMAC

## Ajouter un serveur

1. Créer la base MySQL dédiée et un utilisateur :
   ```sql
   CREATE DATABASE holding_s2;
   CREATE USER 'holding_s2_user'@'%' IDENTIFIED BY 'CHANGE_ME';
   GRANT ALL ON holding_s2.* TO 'holding_s2_user'@'%';
   ```

2. Décommenter/ajouter la config dans `backend/src/config/servers.js` :
   ```js
   s2: {
     name: 'Serveur 2 (Speed)',
     db: {
       host: process.env.MYSQL_HOST_S2 || 'mysql',
       name: 'holding_s2',
       user: 'holding_s2_user',
       pass: process.env.MYSQL_PASSWORD_S2 || 'CHANGE_ME',
     },
     status: 'online',
   },
   ```

3. Lancer les migrations sur le nouveau serveur :
   ```bash
   cd backend && node src/cli/migrate_all.js
   ```

## Migrations

- **Dry-run** (affiche sans appliquer) :
  ```bash
  node src/cli/migrate_all.js --dry-run
  ```

- **Exécution** :
  ```bash
  node src/cli/migrate_all.js
  ```

- **Destructif** (DROP, TRUNCATE...) :
  ```bash
  node src/cli/migrate_all.js --allow-destructive
  ```

Les migrations sont dans `backend/src/migrations/*.sql`.

## Réglages dynamiques par serveur

Table `server_settings` dans chaque BDD :
- `production_multiplier`
- `project_speed_multiplier`
- `event_frequency_multiplier`

Modifiables via l'admin (à venir) ou directement en SQL.

## Admin (God Mode)

- **URL** : `/admin` (aucun lien visible sur le site)
- Accès réservé aux comptes avec `is_admin = 1`
- Passer un user en admin : `UPDATE users SET is_admin = 1 WHERE id = ?`

## Tests

- Créer un compte sur s1 et s2 (même email) → OK, mondes séparés
- Login s1 puis forcer server_id en GET → ignoré (JWT prioritaire)
- Admin : 403 si non-admin
