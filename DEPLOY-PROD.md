# Déploiement production — Goodholding

Commandes à exécuter sur le VPS (dans l’ordre).

---

## 1️⃣ Rebuild complet de la stack

```bash
cd /root/web/src/goodholding.goodloss.fr

docker compose down
docker compose build --no-cache
docker compose up -d
```

Puis vérifier l’état des conteneurs :

```bash
docker compose ps
```

Tous les services doivent être **Up** (mysql, backend, frontend, caddy).

---

## 2️⃣ Vérifier que le backend répond en local

```bash
curl http://localhost:3000/api/health
```

**Résultat attendu :**
```json
{"status":"ok"}
```

Si la commande échoue (timeout, connexion refusée) → afficher les logs du backend :

```bash
docker compose logs backend --tail=100
```

Vérifier qu’il n’y a pas d’erreur au démarrage (MySQL, port, etc.).

---

## 3️⃣ Vérifier que Caddy peut joindre le backend

```bash
docker compose logs caddy --tail=100
```

À contrôler :
- certificat TLS OK (Let’s Encrypt pour `goodholding.goodloss.fr`)
- pas d’erreur de reverse proxy vers `backend:3000`

---

## 4️⃣ Vérifier l’accès public

Depuis le serveur :

```bash
curl -I https://goodholding.goodloss.fr
```

**Résultat attendu :**
```
HTTP/2 200
```

(Possiblement d’autres en-têtes ; l’important est **HTTP/2 200**.)

---

## 5️⃣ Si boucle de redirection ou problème d’accès

Lancer les logs de chaque service :

```bash
docker compose logs caddy
docker compose logs backend
```

(Pas de service `nginx` dans cette stack — tout passe par Caddy.)

Vérifier aussi :
- **Caddyfile** : `reverse_proxy` pointe bien vers `backend:3000` pour `/api/*`
- **Backend** : `trustProxy: true` dans `app.js`, CORS avec `https://goodholding.goodloss.fr`
- **Variables d’env** : `CORS_ORIGIN=https://goodholding.goodloss.fr` dans `backend/.env.production`

---

---

## 6️⃣ Si boucle de redirection (ERR_TOO_MANY_REDIRECTS) avec Cloudflare

Le site passe par **Cloudflare** (`server: cloudflare` dans les en-têtes). La 308 qui renvoie vers la même URL (avec slash) vient très probablement de **Cloudflare**, pas de Caddy ni de Vite.

À faire dans le dashboard Cloudflare :

1. **SSL/TLS** → mode **Full** ou **Full (strict)** (pas « Flexible »).
2. **Rules** (Règles) → vérifier qu’aucune règle de redirection (Redirect Rules, Page Rules, etc.) ne force une URL avec ou sans slash de façon contradictoire (ex. « toujours ajouter un slash » qui boucle).
3. **Tester sans proxy** : dans **DNS**, passer le pointeur (A ou CNAME) en **DNS only** (nuage gris) le temps de vérifier que l’origine répond bien en https sans boucle. Si le site fonctionne en gris, le problème vient d’une règle ou d’un paramètre Cloudflare.

Test direct vers l’origine (depuis le VPS, sans Cloudflare) :

```bash
curl -skI "https://goodholding.goodloss.fr/" --connect-to "goodholding.goodloss.fr:443:127.0.0.1:443"
```

Si vous obtenez **200** ou **403** (et pas **308**), l’origine ne fait pas de boucle ; la correction se fait côté Cloudflare.

---

---

## Web Push (notifications navigateur)

Les notifications push permettent d'avertir les joueurs quand :
- 🎟️ ils gagnent un nouveau ticket de roue
- 📰 une news est publiée
- 🚨 un évènement de holding apparaît

### Prérequis

- **HTTPS obligatoire** : les Web Push ne fonctionnent pas en HTTP (sauf localhost).
- **VAPID keys** : générer avec :
  ```bash
  npx web-push generate-vapid-keys
  ```

### Variables d'environnement (backend/.env.production)

```
VAPID_PUBLIC_KEY=BF...votre_cle_publique...
VAPID_PRIVATE_KEY=...votre_cle_privee...
VAPID_EMAIL=mailto:admin@votredomaine.fr

# Optionnel : pour publier des news (push à tous)
ADMIN_TOKEN=un_token_secret
```

Si les clés VAPID ne sont pas définies, le backend logue un warning et désactive l'envoi (aucun crash).

### Tester les notifications

1. **Activer dans l'UI** : page Accueil (Détail de la production) → section "Notifications navigateur" → "Activer les notifications".
2. **Ticket gagné** : gagner un ticket (régénération 1h, milestone, objectif) → notif "🎟️ Nouveau ticket !".
3. **News** : publier une news :
   ```bash
   curl -X POST https://goodholding.goodloss.fr/api/news/publish \
     -H "Content-Type: application/json" \
     -H "X-Admin-Token: VOTRE_ADMIN_TOKEN" \
     -d '{"title":"Nouvelle mise à jour","body":"Description..."}'
   ```
4. **Évènement holding** : forcer un spawn entre 12h et 20h (heure Paris) en visitant la page Holding.

### Logs

- `push sent` : notification envoyée (userId + tag).
- `push subscription invalid — cleanup` : abonnement expiré, supprimé de la DB.

---

## Récap des commandes (copier-coller)

```bash
cd /root/web/src/goodholding.goodloss.fr
docker compose down
docker compose build --no-cache
docker compose up -d
docker compose ps
curl http://localhost:3000/api/health
docker compose logs caddy --tail=100
curl -I https://goodholding.goodloss.fr
```
