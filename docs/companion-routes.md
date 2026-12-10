# Choisir un trajet accompagné

Le prototype est accessible depuis l’onglet **Trajets** (`/routes/search`). Il reprend les maquettes avec les surfaces liquid glass et les variables SCSS existantes.

## Parcours

1. Choisir le départ (position actuelle par défaut, adresse ou favori existant) et l’arrivée. La recherche d’adresses utilise IGN en France.
2. Garder **Maintenant**, ou choisir une heure à venir aujourd’hui avec **Plus tard**.
3. Renseigner éventuellement les préférences : identité vérifiée/non vérifiée, âge minimum et maximum, genre, mètres maximum avant la rencontre, mètres maximum après la séparation, pourcentage minimum ensemble. Aucun critère d’accompagnement n’est obligatoire ; zéro est une vraie limite et un champ vide signifie aucune limite. Pour les groupes, les critères personnels s’appliquent à chaque membre.
4. **Rechercher** calcule un vrai itinéraire piéton IGN. La page des résultats (`/routes/results`) propose Alice et un groupe de démonstration ; les filtres et le tri agissent réellement sur ces propositions.
5. **Voir le trajet avec Alice** ouvre `/routes/details/alice` : portions solo en pointillé rose, portion partagée orange, départ, rencontre, séparation et arrivée. Le bouton **Voir tout le trajet** recadre la carte.
6. **Choisir ce trajet** conserve le choix uniquement en mémoire et indique explicitement qu’aucune demande n’est envoyée.

## Données de démonstration

Les personnes, leurs âges, genres, points, accompagnements et statuts d’identité sont fictifs. Il n’existe pas de vérification d’identité, de matching entre utilisateurs, de réservation, de messagerie ou d’envoi de demande dans cette version. Les points de rencontre et séparation sont simulés sur le vrai chemin calculé, à 5/95 % pour Alice et 8/88 % pour le groupe. Il ne s’agit pas de positions d’autres utilisateurs ni de rendez-vous sécurisés ou vérifiés.

Le découpage est effectué selon la longueur du tracé, avec interpolation aux jonctions, et conserve les rues du tracé IGN. La proportion affichée est calculée sur la distance totale estimée. Les petits écarts entre les coordonnées demandées et les extrémités du chemin IGN sont ajoutés aux portions solo (accès estimés à vol d’oiseau), à la durée et au total ; ils ne sont pas dessinés comme de faux chemins. Un message dans l’aperçu signale ces accès estimés lorsqu’ils dépassent 5 m au total. Ces métriques sont des estimations de prototype, pas une garantie de cheminement exact jusqu’à une porte.

La recherche est explicite et explique l’envoi des extrémités à IGN avant le clic. Pas de nouvelle dépendance, de secret, de stockage de positions, de nouveau service backend ou de modèle métier en base. Les favoris existants restent ceux de l’appareil. Les résultats, préférences et sélections sont en mémoire : un rechargement complet propose de recommencer la recherche. Les requêtes devenues obsolètes à la sortie d’une page sont annulées/ignorées.

## Organisation

- `features/routes/data/companion-routes.ts` : découpage, profils de démonstration, filtres, validation de l’heure et des préférences.
- `features/routes/data/companion-journey.store.ts` : brouillon, préférences et recherche annulable en mémoire.
- `features/routes/components/route-place-picker/` : sélection d’adresse, position actuelle et favoris.
- `features/routes/components/route-preferences/` et `route-result-card/` : préférences et propositions.
- `features/routes/pages/route-search/`, `route-search-results/`, `route-details/` : les trois écrans.
- `shared/maps/shared-route-geometry.ts` et `shared/components/maps/route-map/` : contrat et carte réutilisable des portions solo/ensemble.

## Vérification

```bash
node scripts/check-companion-routes.mjs
# Angular en développement sur 4200 et Chrome installé :
node scripts/check-companion-flow.mjs
node scripts/check-walking-journey.mjs
npm --prefix frontend run build:production
npm --prefix frontend run lint
```

Les tests navigateur utilisent un profil isolé, des positions simulées et un tracé public de test à Paris (`scripts/fixtures/walking-paris.json`). Les tests ne manipulent pas le profil personnel du navigateur.

### Présentation des préférences

Les mêmes contrôles sont partagés entre la recherche et la fenêtre de filtres : profil de l’accompagnant, portions en solo et proportion du trajet partagé. Chaque critère reste facultatif. Le schéma distingue les portions solo pointillées de la portion accompagnée. Les filtres s’appliquent immédiatement ; fermer la fenêtre conserve les choix. Les actions « Réinitialiser » et « Voir les résultats » restent visibles pendant le défilement. La présentation n’ajoute aucune garantie de sécurité ni vérification réelle aux profils de démonstration.
