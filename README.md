# Goodholding

Jeu de gestion : frontend Vue (Vite), backend Fastify, MySQL.

## Cloner depuis GitHub

```bash
git clone https://github.com/VOTRE_UTILISATEUR/goodholding.git
cd goodholding
```

Avant de lancer avec Docker, créer le fichier d’environnement du backend à partir de l’exemple :

```bash
cp backend/.env.example backend/.env.production
# Éditer backend/.env.production et remplir JWT_SECRET, CORS_ORIGIN, etc.
```

Puis : `docker compose up --build`.

## Lancer le jeu (recommandé : Docker)

À la racine du projet (`goodholding.goodloss.fr`) :

```bash
docker compose up --build
```

- **Lien public (HTTPS)** : **https://goodholding.goodloss.fr** — Caddy gère le SSL (Let's Encrypt) et le reverse proxy. Une seule URL, accessible à tous.
- **En local** : **https://localhost** (si les ports 80/443 sont libres) ou **http://localhost:5173** (accès direct au frontend).
- **MySQL** : port 33060 en local, base `goodholding`, utilisateur `root`, mot de passe `root`.

Au premier lancement, le backend crée les tables et les données initiales. Ensuite : inscription, connexion, et vous pouvez jouer.

---

## Lancer en local (sans Docker)

1. **MySQL** : avoir MySQL qui tourne avec une base `goodholding` (et par ex. `root` / `root`).

2. **Backend** :
   ```bash
   cd backend
   npm install
   npm run dev
   ```
   Le backend écoute sur le port **3000**. Pour pointer vers MySQL sur ta machine : `host` dans `src/plugins/mysql.js` peut rester `host.docker.internal` ou être mis à `localhost`.

3. **Frontend** (dans un autre terminal) :
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Vite affiche l’URL (en général **http://localhost:5173**). Ouvre-la dans le navigateur.

4. Le frontend appelle l’API sur `http://localhost:3000/api` (voir `frontend/src/services/api.js`). Si ton backend est ailleurs, adapte `baseURL`.

---

## Accès public : https://goodholding.goodloss.fr

1. **DNS** : un enregistrement **A** (ou CNAME) doit pointer **goodholding.goodloss.fr** vers l’IP publique du serveur.
2. **Ports 80 et 443** : doivent être libres sur le serveur et ouverts dans le pare-feu (ex. `ufw allow 80`, `ufw allow 443`). Si un autre service utilise déjà le port 80, arrête-le ou configure-le ailleurs.
3. **Lancement** : `docker compose up -d --build`.
4. **Lien** : le site est accessible à l’adresse **https://goodholding.goodloss.fr** (certificat SSL automatique via Let's Encrypt, géré par Caddy).

---

## Admin Panel

- **URL** : `https://goodholding.goodloss.fr/admin` (accès direct uniquement, aucun lien depuis le site).
- **Conditions** : connecté avec un compte `is_admin = 1`.
- **Fonctionnalités** : dashboard serveurs, réglages shard, gestion utilisateurs (ban/unban, tickets, ressources), migrations, logs d’audit.
- **Sécurité** : RBAC, CSRF, rate limit, headers de sécurité. Les actions sont loggées.

---

## Refresh Tokens

- Access token court (ex. 30 min), refresh token long (ex. 7 jours) stocké en DB, hashé (SHA256).
- Endpoints : `POST /api/auth/refresh` et `POST /api/auth/logout`.
- Rotation à chaque refresh. Tokens liés au `serverId` (isolation shard).

---

## Migrations (strict)

```bash
cd backend
npm run migrate:dry   # Dry-run, aucune modification
npm run migrate       # Exécution réelle
```

- **Anti-destructif** : DROP, TRUNCATE, etc. bloqués sauf avec `--allow-destructive`.
- **Mode strict** : si un serveur échoue, arrêt global (exit code ≠ 0).
- **Checksum** : si une migration appliquée a un checksum différent, arrêt immédiat.

---

## Notes de sécurité

- **serverSig** : HMAC vérifié à chaque requête authentifiée.
- **server_meta** : cohérence DB/shard vérifiée au démarrage.
- **getDb** : pas de fallback silencieux ; erreur explicite si DB non initialisée.
- **Maintenance** : login/register bloqués pour les non-admin quand `status: "maintenance"`.
- **Banni** : utilisateurs avec `banned_at` non null → 403.
- Secrets via variables d’environnement (aucune valeur en dur en prod).

---

## Tests

```bash
cd backend
npm test
```

---

## Résumé

| Méthode   | Commande              | Accès au jeu          |
|----------|------------------------|------------------------|
| Docker (production) | `docker compose up -d --build` | **https://goodholding.goodloss.fr** |
| Docker (local) | idem | https://localhost (ports 80/443) |
| Local    | `npm run dev` dans backend puis frontend | http://localhost:5173 |
