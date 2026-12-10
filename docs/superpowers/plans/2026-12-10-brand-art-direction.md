# Direction artistique KeepMeSafe — Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Donner à l’application sa signature graphique avec les créations fournies, des reliefs organiques et un chemin lumineux.

**Architecture:** Assets originaux dans public/assets/branding ; composants décoratifs réutilisables pour les fonds et la mascotte. Les composants de page pilotent leur présence, sans modifier la logique métier.

**Tech Stack:** Angular standalone, SCSS, SVG et animations CSS, sans dépendance supplémentaire.

**Spec:** Demande utilisateur du 10 décembre 2026 et références jointes.

## Contraintes

- Conserver les couleurs existantes ; les éclaircir uniquement par mélange avec du blanc.
- Utiliser Gugus.svg tel quel, sans recréer les déclinaisons de la planche JPEG.
- Prévoir le remplacement futur de la mascotte à un seul emplacement.
- Garder le dégradé et sa version voilée/grainée fournis.
- Positionner les décors intentionnellement, jamais au-dessus de la carte de navigation.
- Préserver les parcours existants et la nature de démonstration du prototype.
- Respecter prefers-reduced-motion, les safe areas, le clavier et les petits écrans.

## Réalisation

- [x] Importer les trois assets inchangés et vérifier leur rendu dans un navigateur.
- [x] Ajouter les nuances et composants de décor : relief organique et chemin lumineux ; mascotte centralisée.
- [x] Composer le splash animé, puis la connexion avec le chemin en arrière-plan et une présence d’accueil de la mascotte.
- [x] Étendre la signature aux écrans de recherche/résultats, surfaces et états vides pertinents. Garder les cartes lisibles et les pages encore vides sans fonctionnalité inventée.
- [x] Vérifier les rendus à 320/390/1280 px, animation normale/réduite, navigation splash/connexion et filtres/trajet ; compiler et lint.
- [x] Documenter les emplacements et le remplacement des assets.

## Review Focus

Décor sans interception des clics ; lisibilité du formulaire et des filtres ; absence de débordement ; animations arrêtées sur les pages Ionic cachées ; SVG intégrés conservés et chargés sans ressources externes.

## Vérifications et décisions

Assets copiés à l’identique, vérifiés SHA-256. Composants communs utilisés pour éviter de redessiner la mascotte. Mise en œuvre directement dans le workspace demandé, sans dépôt Git ni déploiement. Aucune nouvelle dépendance.

Compilation development/production et lint validés. Parcours connexion, carte d’accueil et recherche accompagnée vérifiés dans Chrome isolé, ainsi que l’accès HTTPS mobile. Réduction des animations vérifiée ; formats 320/390/1280 px contrôlés. Relecture indépendante : état vide non défilable sur écran court, reproduit par test en échec avant correction puis corrigé par scroll et safe areas ; couverture ajoutée pour 320×480 et 844×390.

Deux avertissements de budget déjà présents : bundle initial (~573 kB) et styles de home (~6,82 kB). Aucun nouvel avertissement de composant.
