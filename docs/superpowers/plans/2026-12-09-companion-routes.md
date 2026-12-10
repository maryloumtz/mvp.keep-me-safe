# Choix d’un trajet accompagné — prototype

**Objectif :** recherche selon les maquettes, liste de personnes/groupes, aperçu cartographique avec solo en pointillé, portion partagée et points de rencontre/séparation.

**Périmètre :** marche, vrais lieux et tracé IGN ; profils Alice et groupe explicitement fictifs. Pas de recherche de personnes réelle ni d’envoi de demande. La sélection est une démonstration en mémoire, perdue à l’actualisation. Garder la navigation existante à trois onglets.

**Architecture :** pages existantes `/routes/search`, `/routes/results`, `/routes/details/:id`. Sélecteur de lieu réutilisable avec IGN et favoris locaux, préférences personne/groupe, départ immédiat ou planifié. Store Angular en mémoire, module pur de découpe du tracé selon sa longueur. Deux offres de démonstration utilisent respectivement 90 % et 80 % du tracé, avec points interpolés sur le chemin réel. La carte ne représente donc pas des positions de vraies personnes.

## Travail

- [x] Tests du découpage, des jonctions, des distances et des cas dégénérés ; implémentation du module pur.
- [x] Store annulable, sélecteur d’adresses et écran de recherche selon la charte.
- [x] Résultats, filtres, tri et cartes des profils de démonstration.
- [x] Carte segmentée réutilisable et page d’aperçu ; sélection explicite sans envoi.
- [x] Vérifications navigateur : parcours complet, favori absent, dates invalides, refus GPS, erreur réseau, filtre vide, retour/actualisation sans données, remplacement de recherche.
- [x] Compilation, lint, contrôle visuel mobile et tests de non-régression de la navigation piétonne.

Les détails visuels reprennent les maquettes avec les variables SCSS et surfaces liquid glass existantes. La navigation native de l’app n’est pas changée. La zone de préférences vide est proposée avec personne/groupe et minimum de portion partagée ; réponse de l’utilisateur à intégrer si différente.

## Clarifications de l’utilisateur intégrées

Les préférences sont toutes facultatives : identité vérifiée ou non, âge, genre, distance maximale avant la rencontre, distance maximale après la séparation et pourcentage minimal ensemble. Le type personne/groupe n’est pas conservé comme critère. Maintenant reste le défaut ; une simple heure remplace le choix de date. Les deux limites de distance portent bien sur les points demandés, pas uniquement sur la portion partagée. Les écarts d’accès au chemin sont inclus comme estimations explicites.

## Vérifications et revue

Tests de découpage écrits en échec avant le module pur. La revue indépendante a détecté l’oubli des écarts entre les coordonnées demandées et le chemin IGN dans les limites solo : test reproduit, puis distances corrigées avec ces accès estimés. Un test de deux modifications de préférences dans le même cycle a détecté la perte du premier changement : les événements transportent désormais des modifications partielles fusionnées avec l’état courant. Le scénario de retour Ionic est testé après disparition/masquage de l’aperçu. Les marqueurs ont été réduits après contrôle visuel pour ne plus cacher les petites portions solo.
