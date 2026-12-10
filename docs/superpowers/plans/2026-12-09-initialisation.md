# Initialisation technique TakeMeSafe

> Exécution directe selon le cahier des charges fourni. Aucun développement fonctionnel.

**Objectif :** initialiser des squelettes compilables et l'infrastructure locale.
**Architecture :** monorepo avec frontend et backend autonomes (package-lock séparés), infrastructure Docker et scripts communs. Aucune architecture métier.
**Stack :** Angular/Ionic/Capacitor, NestJS, PostgreSQL/PostGIS, Redis, Nginx et GitLab CI.
**Spécification :** demande utilisateur du 9 décembre 2026 ; aucun écran, service, modèle ou jeu de données métier ; aucun dépôt distant, push ou déploiement.

- [x] Vérifier outils, versions stables et contraintes de compatibilité.
- [x] Générer frontend avec Angular CLI et backend avec Nest CLI, sans Git imbriqué.
- [x] Brancher Ionic, Router, Capacitor, Swagger, Socket.IO et configuration des environnements, sans route métier ni gateway.
- [x] Ajouter ESLint/Prettier, Dockerfiles, Compose, volumes, extension PostGIS, Nginx, exemples d'environnement et CI sans déploiement.
- [x] Vérifier builds, lint, format, tests techniques des squelettes, démarrage indépendant, configuration Compose et conteneurs selon prérequis.
- [x] Documenter commandes, versions exactes, fichiers et limites constatées ; arrêter l'initialisation.

Points de vérification : absence de secrets versionnés ; environnements staging/production compilables ; chemins des sorties Angular/Capacitor/Nginx cohérents ; PostgreSQL/PostGIS et Redis persistants ; absence de fonctionnalités et dépendances métier.

Correction utilisateur : toute la structure est créée directement à la racine de `keepmesafe/`. Aucun sous-dossier `takemesafe/`.
