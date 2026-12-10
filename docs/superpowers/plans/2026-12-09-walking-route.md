# Lancement d’un itinéraire piéton

> Exécution dans la session courante avec superpowers:executing-plans.

**Objectif :** depuis une recherche ou un favori, calculer un trajet à pied, afficher son aperçu puis suivre sa position jusqu’à l’arrêt ou l’arrivée.

**Architecture :** garder MapLibre et la carte d’accueil. Un composant de trajet possède le cycle calcul/aperçu/suivi et libère le GPS à sa fermeture. Un module TypeScript indépendant valide les réponses IGN et calcule la progression sur le tracé. Aucun stockage des positions, aucune dépendance nouvelle.

**Périmètre confirmé :** marche uniquement ; les trams viendront plus tard. Choix d’implémentation : API IGN France, calcul déclenché explicitement après affichage de la destination et du fournisseur ; suivi au premier plan, recalcul manuel hors tracé. Le trajet ne représente pas un score de sécurité. Ni guidage vocal, ni suivi en arrière-plan dans cette version.

## Étapes

- [x] Tests du contrat IGN, des coordonnées invalides, de l’annulation et de la progression ; vérifier leur échec initial.
- [x] Implémenter `walking-route.ts` : `requestWalkingRoute`, `parseWalkingRoute`, `routeProgress`, types `WalkingRoute` et `WalkingPosition`.
- [x] Créer `walking-journey` : destination, calcul explicite, distance/durée, démarrer, arrêter, arrivée, pause à la mise en arrière-plan, recalcul explicite, nettoyage des requêtes et du GPS.
- [x] Ajouter le tracé et le suivi visuel à MapComponent ; connecter le composant depuis les recherches et les favoris sur HomePage.
- [x] Vérifier dans un navigateur isolé : erreurs, changement de destination, aperçu, démarrage, déplacement, arrivée, arrêt, départ de page, arrière-plan et absence de stockage GPS.
- [x] Compiler, lint, vérifier les régressions de l’accueil et documenter le parcours.

## Points de contrôle

- Une réponse tardive après annulation ne doit jamais rouvrir le trajet.
- Un GPS peu précis ne doit pas confirmer automatiquement l’arrivée.
- Un refus ou une perte du GPS conserve des actions de récupération.
- La sortie d’une page Ionic mise en cache doit arrêter le GPS.
- Une API en échec ou une réponse invalide ne doit pas produire de faux tracé.

Pas de commit ni de worktree : le répertoire courant n’est pas un dépôt Git ; conserver les modifications de l’utilisateur.

## Ajustement demandé pendant l’implémentation

L’utilisateur a demandé un mode navigation plein écran proche de Waze/Google Maps, avec signalement, recentrage, durée et distance uniquement. Après démarrage, masquer le menu, les filtres et la navigation globale ; conserver une action d’arrêt accessible. Les boutons +/− sont masqués sur mobile et le pincement reste actif. `NavigationUiState` partage uniquement cet état d’affichage avec le layout. Le signalement est préparé sans envoi, en attendant le choix de son comportement.

## Vérification et revue

Contrat IGN et parcours navigateur initialement en échec avant implémentation, puis validés. Revue indépendante effectuée : une arrivée IGN pouvant être éloignée de la destination a été détectée. Un test reproduit cet écart ; le parseur refuse maintenant les arrivées décalées de plus de 25 m. Le changement de destination a aussi été couvert par un test en échec puis corrigé pour nettoyer l’ancien tracé et le GPS. Vérifications du rendu plein écran et du zoom mobile ajoutées après la demande d’ajustement.
