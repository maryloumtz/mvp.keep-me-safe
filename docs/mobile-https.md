# Développement HTTPS sur téléphone

Le serveur Angular exposé sur le réseau reste sur **4200**. Un proxy Nginx de développement expose la même application en **HTTPS sur 8443**, avec les WebSockets nécessaires au rechargement automatique. Le port **8081** sert uniquement le certificat public à installer sur le téléphone.

## Préparation

Le conteneur `keepmesafe-angular-dev` doit tourner sur le réseau `keepmesafe-development_default`. Docker Desktop, Bash et OpenSSL sont nécessaires. Ce conteneur est déjà préparé sur le poste actuel : `docker start keepmesafe-angular-dev` suffit après un arrêt.

Sur un nouveau poste, activer `DEMO_MODE=true` dans `.env`, puis lancer PostgreSQL et le backend avec `docker compose --profile app up -d --build postgres backend`. Arrêter un éventuel serveur utilisant déjà le port réseau 4200, puis créer une seule fois le serveur Angular réseau :

```bash
docker run -d --name keepmesafe-angular-dev --restart unless-stopped \
  --network keepmesafe-development_default -p 4200:4200 \
  -v "$PWD/frontend:/app:ro" \
  -v keepmesafe_angular_modules:/app/node_modules \
  -v keepmesafe_angular_cache:/app/.angular \
  -w /app node:26.14.0-bookworm-slim \
  sh -c 'npm ci --no-fund && npm start -- --host 0.0.0.0 --poll 1000 --proxy-config proxy.docker.conf.json'
```

Le proxy Docker Angular dirige `/api` et `/socket.io` vers `backend:3000`. Le code est monté en lecture seule et les dépendances Linux utilisent un volume distinct. Après mise à jour des dépendances, relancer le conteneur pour rejouer `npm ci`. Cette commande sert au développement local, pas à la production.

```bash
# Remplacer par l’adresse Wi-Fi du Mac (ipconfig getifaddr en0).
bash scripts/setup-mobile-https.sh 10.100.135.248
docker compose -p keepmesafe-mobile -f docker-compose.mobile.yml up -d --force-recreate
```

Une autorité locale est créée pour ce poste. Les clés privées restent dans `.local/https/`, ignoré par Git et par le contexte de build Docker. Seule la clé du serveur est montée dans le proxy ; la clé de l’autorité n’y est pas montée et n’est jamais publiée. Aucun certificat n’est installé automatiquement dans le trousseau du Mac.

Le certificat serveur est valable 90 jours et couvre l’IP passée au script, `localhost` et `127.0.0.1`. Relancer les commandes si l’IP du Mac change ou pour renouveler le certificat. Le certificat d’autorité reste identique lors d’un renouvellement, tant que `.local/https/` est conservé.

## iPhone

Sur le même Wi-Fi que le Mac :

1. Dans Safari, ouvrir `http://ADRESSE_IP_DU_MAC:8081/keepmesafe-local-ca.cer` et autoriser le téléchargement du profil.
2. Ouvrir Réglages → Général → VPN et gestion de l’appareil, sélectionner **KeepMeSafe Local Development CA**, puis Installer. Le raccourci « Profil téléchargé » peut aussi apparaître dans Réglages.
3. Dans Réglages → Général → Informations → Réglages des certificats, activer la confiance pour **KeepMeSafe Local Development CA**. [Procédure Apple](https://support.apple.com/fr-fr/102390).
4. Ouvrir `https://ADRESSE_IP_DU_MAC:8443`, entrer dans la démo, puis autoriser la localisation demandée à l’arrivée sur l’accueil.

Le certificat n’installe ni gestion à distance ni compte. Pour retirer cet accès de confiance après le développement, supprimer le profil dans Réglages → Général → VPN et gestion de l’appareil.

## Comportement de la carte

La demande de localisation se fait à chaque arrivée sur l’accueil, une fois la carte initialisée. Le navigateur conserve le contrôle de l’autorisation. Refus, délai expiré et absence d’API donnent un message ; la carte et la recherche restent accessibles. La position n’est pas stockée. Une réponse arrivée après navigation, choix d’un lieu ou déplacement manuel de la carte est ignorée.

L’URL HTTP locale du téléphone ne permet pas la géolocalisation ; utiliser HTTPS. `http://localhost:4200` sur le Mac bénéficie de l’exception de contexte local sécurisé.

## Vérification et arrêt

```bash
curl --cacert .local/https/ca.crt https://ADRESSE_IP_DU_MAC:8443/login -I
node scripts/check-auto-location.mjs
docker compose -p keepmesafe-mobile -f docker-compose.mobile.yml down
```

Le script de vérification utilise une position simulée dans Chrome et ne lit pas le GPS réel. L’arrêt du proxy ne coupe pas Angular sur 4200. Les ports et le réseau du proxy peuvent être adaptés avec `MOBILE_HTTPS_PORT`, `MOBILE_CERT_PORT`, `MOBILE_BIND_ADDRESS` et `MOBILE_DOCKER_NETWORK`.
