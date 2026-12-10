# KeepMeSafe — MVP local

Application Angular / Ionic / Capacitor avec carte réelle, recherche piétonne et parcours accompagné. Le backend NestJS conserve les sessions de trajet et les synchronise entre appareils avec PostgreSQL et Socket.IO.

**La connexion et les accompagnateurs sont explicitement fictifs.** Le parcours est démontrable localement ; ce n’est pas un service de sécurité opérationnel en production. Le mode démo est interdit en production, aucun SMS n’est envoyé automatiquement.

Le splash, la connexion et la direction artistique existants sont conservés. Bilan détaillé : [fonctionnalités, tests et limites](docs/mvp/verification.md). Contrat : [API MVP](docs/mvp/contract.md).

## Prérequis

Node.js 26.14 LTS, npm 11, Docker avec Compose. Chrome est requis pour les scripts de vérification navigateur. Avec nvm : `nvm install && nvm use`.

| Composant                           | Version retenue                                                    |
| ----------------------------------- | ------------------------------------------------------------------ |
| Node.js LTS                         | 26.14.0 (`.nvmrc`, `.node-version`, Docker et CI)                  |
| npm                                 | 11.x ; installation locale avec 11.19.0                            |
| Angular / Angular CLI               | 22.3.2 / 22.3.0                                                    |
| Ionic                               | 9.0.15                                                             |
| Capacitor (core, CLI, iOS, Android) | 9.1.1                                                              |
| TypeScript / RxJS                   | 6.0.3 / 7.8.2                                                      |
| NestJS / Nest CLI                   | 12.6.3 / 12.0.15                                                   |
| Swagger / Socket.IO                 | 12.1.3 / 4.8.4                                                     |
| PostgreSQL / PostGIS                | 18.7 / 3.7.0 — image `postgis/postgis:18-3.7`                      |
| Redis / Nginx                       | 8.8.4 / 1.30.8 — images `redis:8.8.4-alpine` / `nginx:1.30-alpine` |
| ESLint / Prettier                   | 10.16.0 / 3.10.2                                                   |

Les versions exactes sont verrouillées dans les deux `package-lock.json`. Les frameworks existants n’ont pas été remplacés. Aucune CLI globale n’est nécessaire.

## Démarrage local sur 4200

Depuis la racine `keepmesafe/` :

```sh
npm --prefix frontend ci
npm --prefix backend ci
node scripts/init-env.mjs
docker compose -f docker-compose.yml -f infrastructure/docker/compose.development.yml up -d --wait postgres redis
```

Le script d’environnement ne remplace jamais les fichiers existants. Compléter **`backend/.env`**, non versionné :

```dotenv
NODE_ENV=development
DEMO_MODE=true
DATABASE_URL=postgresql://UTILISATEUR:MOT_DE_PASSE_ENCODE@127.0.0.1:5432/BASE
```

Utiliser les identifiants PostgreSQL de `.env` à la racine ; encoder le mot de passe dans l’URL. Ne jamais copier ces identifiants dans le frontend. Les exemples livrés gardent `DEMO_MODE=false` pour exiger une activation explicite.

Dans deux terminaux :

```sh
npm --prefix backend run start:dev
```

```sh
npm --prefix frontend start
```

- Application : **http://localhost:4200/splash**.
- API : http://localhost:3000/api ; Swagger : http://localhost:3000/api/docs si activé.
- Angular transfère `/api/**` et `/socket.io/**` au backend local.
- PostgreSQL/PostGIS : `127.0.0.1:5432` ; Redis : `127.0.0.1:6379`.

Le parcours MVP nécessite PostgreSQL. Redis reste disponible dans le socle, mais la synchronisation locale utilise un processus Socket.IO, sans adaptateur Redis distribué.

## Présentation au jury

1. Ouvrir `/login` et utiliser le formulaire de **démonstration** ; les champs ne créent pas un compte réel et ne transmettent pas de mot de passe.
2. Ouvrir « Trouve ton trajet », puis **Essayer le parcours de démonstration** pour obtenir un tracé local sans dépendre du calcul distant. La carte et la recherche d’adresses restent des services en ligne.
3. Choisir Alice ou un groupe, consulter les portions privées/communes, puis envoyer la demande.
4. Avec un seul appareil, utiliser les commandes explicitement marquées **Démonstration** pour simuler l’acceptation, l’arrivée et la confirmation de l’autre personne.
5. Rejoindre la rencontre ; dans « Options », le contrôle démo permet d’avancer sur le tracé. Confirmer volontairement l’arrivée puis la présence. La simulation GPS ne confirme jamais une présence physique.
6. Lancer ensemble, atteindre la séparation, poursuivre seul, puis confirmer l’arrivée.
7. Évaluer facultativement, envoyer une demande de contact unique, puis préparer un message aux proches. L’ouverture du composeur SMS nécessite une action ; seul le téléphone peut confirmer l’envoi.

Pour **deux sessions distinctes**, ouvrir une fenêtre privée ou un second appareil sur le même serveur. Sur l’appareil A, `/login?demo=camille` ; sur B, `/login?demo=alice`. Valider le formulaire puis consulter les notifications d’Alice pour accepter. Chaque personne confirme sa présence ; un seul lancement démarre la portion commune pour les deux. L’invitée choisit sa destination privée à la séparation, ou indique explicitement qu’elle n’a pas de portion finale. Ne pas utiliser les commandes de simulation de l’autre personne pendant ce test.

Le compte permet également de changer de personnage. Deux onglets d’un même navigateur partagent le cookie : ils ne constituent pas deux sessions indépendantes. Les personnes choisissant la même persona partagent ses données de démonstration, conservées après redémarrage.

## Téléphone en HTTPS

Le navigateur mobile a besoin d’un contexte HTTPS approuvé pour la localisation. La configuration existante est décrite dans [le guide HTTPS mobile](docs/mobile-https.md). Depuis la machine :

```sh
# Conteneur Angular réseau déjà préparé sur ce poste (première création : guide ci-dessous)
docker start takemesafe-angular-dev
bash scripts/setup-mobile-https.sh ADRESSE_IP_DU_MAC
docker compose -p keepmesafe-mobile -f docker-compose.mobile.yml up -d
```

Installer uniquement le certificat public de l’autorité locale et approuver sa confiance sur l’iPhone. Les clés restent dans `.local/https`, hors versionnement. Autoriser la localisation pour le site. Ne pas ignorer une alerte TLS pour tester le GPS.

## Docker et persistance

```sh
# Dans .env local : DEMO_MODE=true et FRONTEND_CONFIGURATION=development pour la démo
docker compose --profile app up -d --build --wait
```

Bundle compilé via Nginx : **http://localhost:8180**. Le serveur Angular avec rechargement reste sur **4200**. Après changement du backend seul : `docker compose --profile app up -d --build --no-deps backend`, puis recharger le proxy concerné si l’adresse du conteneur change.

Volumes persistants `postgres_data` et `redis_data`. `docker compose --profile app down` conserve les données ; ne pas ajouter `-v` pour un arrêt normal. Migration additive [20-mvp-demo.sql](infrastructure/database/20-mvp-demo.sql), exécutée automatiquement au premier accès démo : schéma séparé `mvp_demo`, agrégat JSONB transactionnel et sessions. Aucune table existante n’est effacée. L’image PostGIS amd64 est émulée sur Apple Silicon.

## Configuration

| Variable                         | Rôle                                                             |
| -------------------------------- | ---------------------------------------------------------------- |
| `DEMO_MODE`                      | Activation explicite backend, refusée si `NODE_ENV=production`   |
| `DATABASE_URL`                   | PostgreSQL côté serveur uniquement                               |
| `MVP_ALLOWED_ORIGINS`            | Origines exactes autorisées, séparées par virgules ; aucun joker |
| `APP_ENV`, `NODE_ENV`            | Environnement et protections backend                             |
| `FRONTEND_CONFIGURATION`         | Bundle Angular development, staging ou production                |
| `SWAGGER_ENABLED`                | Documentation API locale                                         |
| `HTTP_PORT`, `HTTP_BIND_ADDRESS` | Exposition Nginx, 8180 et loopback par défaut                    |

Dans les environnements frontend : `demoMode` actif uniquement en développement, `apiBaseUrl`, signature `smsSignature` centralisée, `publicAppUrl` vide tant qu’aucun domaine officiel n’est fourni. Staging et production désactivent la démo. Aucun secret frontend.

## Vérification

```sh
npm --prefix frontend run lint
npm --prefix frontend run build:development
npm --prefix frontend run build:staging
npm --prefix frontend run build:production
npm --prefix backend run lint
npm --prefix backend run build
npm --prefix backend test
npm --prefix backend run test:e2e
# Base locale configurée ; ajoute uniquement des données fictives de test :
MVP_INTEGRATION=true npm --prefix backend run test:e2e
node scripts/check-companion-routes.mjs
node scripts/check-mvp-session.mjs
node scripts/check-navigation.mjs
# Serveurs et Chrome requis, profils navigateur temporaires :
node scripts/check-navigation-flow.mjs
node scripts/check-mvp-pages.mjs
```

Les tests d’intégration sont explicites : le lancement standard ne nécessite pas de base disponible. Les scripts navigateur n’envoient aucun SMS. Bilan, autres tests et avertissements de taille : [vérification MVP](docs/mvp/verification.md).

GitLab CI vérifie lint, format, builds et tests sans publication ni déploiement. Aucun dépôt distant n’a été créé et aucun changement n’a été poussé.

## Limites avant un usage réel

La démo n’implémente pas une authentification de production, une vérification d’identité, un vrai matching entre comptes ni la modération des signalements. Le guidage vocal et les notifications dépendent des permissions et de la plateforme ; le suivi en arrière-plan sur iPhone n’est pas garanti. Le bouton de sécurité n’appelle aucun secours automatiquement.

Le composeur SMS prépare le texte ; l’application ne prétend pas connaître son statut d’envoi. Aucun fournisseur SMS ni domaine officiel n’est configuré. Les profils utilisent la mascotte comme avatar, pas une photo de personne réelle.

Capacitor reste configuré pour une base de code web/iOS/Android. Aucune compilation native n’a été faite sans les chaînes Xcode/Android. Avant usage natif, configurer une API HTTPS absolue et les permissions natives ; le proxy Angular n’existe pas dans l’application installée. Les conteneurs restent compatibles avec un futur hébergement Linux, dont Infomaniak ; domaine, sauvegardes, sécurité et déploiement restent à préparer.
