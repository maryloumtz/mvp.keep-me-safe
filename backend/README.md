# Backend TakeMeSafe

NestJS / TypeScript strict / ESM. L’API `/api/mvp` fournit le parcours accompagné, les notifications, les signalements, les avis, les demandes de contact et les contacts de confiance. `/api` conserve sa réponse de disponibilité existante. Contrat : [docs/mvp/contract.md](../docs/mvp/contract.md).

## Démonstration locale

Le backend charge `.env.<APP_ENV>` puis `.env`. Configurer :

```dotenv
NODE_ENV=development
DEMO_MODE=true
DATABASE_URL=postgresql://UTILISATEUR:MOT_DE_PASSE_ENCODE@127.0.0.1:5432/BASE
MVP_ALLOWED_ORIGINS=http://localhost:4200,http://127.0.0.1:4200,http://localhost:8180,https://localhost:8443
```

Les valeurs sensibles restent dans les fichiers `.env` ignorés. Pour un téléphone utilisant une autre origine, conserver le véritable en-tête `Host` dans les proxies ou ajouter cette origine exacte à `MVP_ALLOWED_ORIGINS` (liste séparée par virgules). Aucun joker.

```sh
# Racine : exposer PostgreSQL uniquement sur loopback, sans supprimer son volume.
docker compose -f docker-compose.yml -f infrastructure/docker/compose.development.yml up -d postgres

# Dossier backend :
npm ci
npm run start:dev
```

Dans Docker, le service backend utilise le PostgreSQL du réseau Compose. Activer `DEMO_MODE=true` dans le `.env` local à la racine, puis `docker compose --profile app up -d --build --no-deps backend` si PostgreSQL fonctionne déjà. Le backend peut être reconstruit sans recréer la base. Recharger un proxy Nginx existant après le changement d’adresse du conteneur backend.

Les profils `camille`, `alice`, `noah`, `lou` sont explicitement fictifs, avec `verified=false`. La connexion ne reçoit aucun mot de passe utilisateur. Les sessions aléatoires de 12 heures sont stockées sous forme de hash côté serveur et dans un cookie HttpOnly/SameSite=Strict côté navigateur. Le mode est refusé si `DEMO_MODE` n’est pas exactement `true` ou si `NODE_ENV=production`.

Toutes les mutations exigent `X-Requested-With: KeepMeSafe`. Chaque requête vérifie le cookie, l’origine et les droits. Les réponses privées sont marquées `Cache-Control: no-store`. Les limites locales sont 20 connexions et 240 requêtes par minute par IP. L’expiration est contrôlée par le serveur.

## Persistance et confidentialité

La migration additive [20-mvp-demo.sql](../infrastructure/database/20-mvp-demo.sql) est appliquée automatiquement au premier accès démo. Elle crée uniquement le schéma `mvp_demo`, une table d’agrégat JSONB et une table de sessions. Aucun schéma existant n’est modifié ou effacé. Les écritures métier verrouillent la ligne d’agrégat dans une transaction PostgreSQL ; état, notification et clé d’idempotence sont enregistrés ensemble. Les requêtes SQL utilisent des paramètres.

Cette organisation vise la petite démonstration locale, avec quatre personas ; elle sérialise les écritures et n’est pas une architecture de production à forte charge. Elle ne contient pas de comptes réels, de vérification d’identité, de SMS sortant ni de modération externe. Les profils fictifs sont partagés entre les appareils qui choisissent la même persona.

Seuls `myBefore` et `myAfter` du demandeur authentifié sont sérialisés. Les autres utilisateurs reçoivent uniquement les points publics, les statuts et l’ETA. `start_meeting` accepte une portion `before` privée facultative dont la destination doit correspondre au rendez-vous. `start_solo` accepte une portion `after` privée facultative. Après interruption et reprise en état solo, cette action permet aussi de renseigner la portion manquante du seul utilisateur connecté, sans notification de nouveau départ. Une portion déjà présente ou un trajet individuel terminé ne peuvent pas être remplacés par cette action. Une portion absente ne confirme jamais une présence physique. Toute confirmation d’arrivée reste explicite. Une proposition de rendez-vous déclenche côté serveur un nouveau calcul IGN piéton jusqu’au point de séparation. Le serveur valide le profil, les unités, les coordonnées et les extrémités, puis conserve le tracé complet dans la proposition. En cas d’échec, le rendez-vous et son tracé restent inchangés. Après accord unanime, la nouvelle géométrie et ses métriques remplacent ensemble la portion partagée ; toutes les approches privées sont invalidées (`myBefore=null`) et doivent être recalculées depuis la position de chaque participant. Aucun point n’est simplement ajouté à un ancien tracé.

Le lancement collectif nécessite toutes les acceptations, toutes les arrivées manuelles et toutes les confirmations de présence. La séparation et la fin individuelle restent indépendantes. Les actions démo sur les autres participants exigent une commande explicite de l’auteur du trajet. Les demandes en attente expirent 30 minutes après le départ prévu, au plus tôt 30 minutes après création.

Socket.IO `/socket.io` authentifie le même cookie, rejoint exclusivement les salons de l’utilisateur, puis émet seulement des invalidations `mvp:changed`. Les clients relisent une vue autorisée. Une reconnexion restaure l’état persistant. La déconnexion invalide la session et coupe ses sockets. Après une coupure PostgreSQL, le pool se reconnecte à la prochaine requête sans journaliser ses objets internes.

Les signalements personnels conservent leurs commentaires privés ; la carte publique expose uniquement catégorie et coordonnées arrondies à trois décimales. Les numéros des contacts de confiance restent privés. Les avis sont uniques par auteur / accompagnateur / trajet. Les demandes de contact exigent un trajet partagé et respectent les blocages réciproques. Aucun numéro n’est échangé lors de l’acceptation d’une demande de contact.

## Vérification

```sh
npm test
npm run build
npm run lint
npm run test:e2e
# Test réel opt-in, PostgreSQL local configuré et DEMO_MODE=true :
MVP_INTEGRATION=true npm run test:e2e
```

Le test d’intégration ajoute des données **fictives** au schéma démo : sessions distinctes, notifications Socket.IO, clés idempotentes concurrentes, restauration par un nouveau client PostgreSQL, autorisations, portions privées, arrivées finales indépendantes, avis, demandes de contact, signalements et CRUD des contacts. Il interrompt également une de ses propres connexions PostgreSQL pour vérifier la reconnexion, puis teste la révocation de session.

Les dépendances ajoutées sont `pg` et ses types, ainsi que `socket.io-client` uniquement pour les tests. `ws` est épinglé à la version corrigée `8.23.0` dans les overrides. Aucun envoi vers un service externe n’est effectué par ces tests.
