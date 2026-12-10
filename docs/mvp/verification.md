# Finalisation du MVP — bilan du 10 décembre 2026

Le parcours accompagné est implémenté et démontrable localement de bout en bout. La persistance PostgreSQL et la synchronisation Socket.IO sont réelles ; les identités, propositions d’accompagnement et commandes de progression de démonstration sont fictives et explicitement signalées. Aucun déploiement, push distant, SMS ou message à un destinataire réel n’a été réalisé.

## Parcours livré

| Partie                  | Comportement                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ouverture / connexion   | Splash et DA conservés ; connexion à une persona fictive par cookie HttpOnly, sans transmission des champs e-mail/mot de passe                           |
| Accueil / recherche     | Carte existante, GPS, favoris, préférences facultatives, itinéraire IGN et parcours local de présentation                                                |
| Résultats / détails     | Personne ou groupe, portions solo en pointillés, rencontre/séparation, données publiques courantes ; filtres cohérents avec les personnes invitées       |
| Demande                 | Invitation persistée, notification au destinataire, accord de tous les membres ; refus, annulation et expiration ; poursuite seul disponible             |
| Rencontre               | Trajet personnel, pastille de statut et ETA des autres sans leurs coordonnées ; arrivée et présence confirmées volontairement                            |
| Départ commun           | Autorisation serveur, même heure de départ et portion commune, invalidation temps réel puis relecture autorisée                                          |
| Navigation              | Un moteur pour les trois portions, carte plein écran, tracé néon et progression, guidage visuel/vocal/notifications, options secondaires repliées        |
| Incidents               | Retard, départ volontaire, perte de réseau, reprise, GPS refusé/imprécis, recalcul et signalement ; modification du rendez-vous soumise à accord unanime |
| Changement de rencontre | Nouveau tracé piéton calculé côté serveur avant proposition ; échec sans mutation ; accord unanime puis recalcul individuel des approches                |
| Séparation              | Fin indépendante de chaque participant ; l’invité peut choisir sa destination privée et calculer la dernière portion                                     |
| Arrivée                 | Écran dédié, récapitulatif, avis/contact facultatifs, accès aux proches ou retour carte ; arrivée manuelle possible                                      |
| Signalement             | Catégorie, position confirmée, commentaire, persistance, confirmation, historique ; carte limitée à catégorie et position approximative                  |
| Avis / contact          | Avis unique par trajet/personne ; message unique et demande de contact acceptée/refusée, blocages respectés, pas de chat complet                         |
| Proches                 | Contacts privés CRUD, sélection multiple, modèles et texte libre, signature prévisualisée, composeur SMS natif ou copie manuelle                         |
| Vie du compte           | Notifications lues/non lues et actions, historiques, profil et préférences, favoris locaux, réglages, aide, déconnexion                                  |

## Pages et mutualisation

Pages créées ou complétées dans les fonctionnalités existantes :

- `routes` : recherche, résultats, détails, confirmation et profil public.
- `navigation` : guidage actif, fin de portion et arrivée finale.
- `reports` : création et confirmation.
- `reviews` : avis par participant et demande de contact.
- `trusted-contacts` : gestion et préparation du message.
- `notifications`, `history`, `account` : listes, actions, paramètres et aide.
- `home`, `auth/login` : intégration API, signalements, menu, connexion et déconnexion.

Styles communs dans `frontend/src/_mvp.scss`, en complément des variables et effets Liquid Glass existants. `SupportShellComponent` mutualise fond, titre, retour, erreurs et chargement. `SupportPage` traite le cycle Ionic et l’invalidation des données privées. Les composants de carte, sélecteur d’adresse, mascotte, navigation basse et en-tête sont réutilisés.

Services ajoutés ou complétés :

- `core/mvp/mvp-api.service.ts` : client typé, session, mutations de cookie sérialisées, reconnexion Socket.IO et invalidations.
- `core/mvp/mvp.models.ts` : contrat partagé côté interface.
- `navigation/data/journey-session.service.ts` et `journey-view-scope.ts` : source serveur et portée par utilisateur/trajet ; réponses tardives ignorées.
- Navigation : guidage commun, annonces dédupliquées, progression réelle ou explicitement simulée ; pause des effets quand une page Ionic est conservée mais masquée.
- `CompanionJourneyStore` : calcul existant, parcours local, profils publics courants, effacement des recherches privées lors d’un changement de persona.

## Backend et données

Module `backend/src/mvp` : controller, service, domaine, repository PostgreSQL, validation, sécurité et gateway Socket.IO. Les modifications de trajet, notifications et clés d’idempotence sont transactionnelles. Les données restent après rafraîchissement ou redémarrage.

Migration additive `infrastructure/database/20-mvp-demo.sql` : schéma `mvp_demo`, agrégat JSONB et sessions. Aucune table existante supprimée. Les tests ajoutent des données fictives dans ce schéma ; les contacts temporaires du test navigateur sont nettoyés. Ne pas supprimer le volume PostgreSQL pour redémarrer.

L’agrégat unique est adapté à une présentation locale avec quatre personas, pas à une exploitation à grande échelle. Redis reste configuré mais n’est pas utilisé comme adaptateur de diffusion distribué.

Configuration : `DEMO_MODE`, `DATABASE_URL`, `MVP_ALLOWED_ORIGINS`, protections `NODE_ENV` ; exemples actualisés. Le mode démo est désactivé dans les exemples et refusé systématiquement en production. En frontend : `demoMode`, `smsSignature` et `publicAppUrl` dans les environnements ; aucun domaine inventé. Voir le [README](../../README.md) et le [backend](../../backend/README.md).

Dépendances ajoutées : `socket.io-client` frontend, `pg` et ses types backend, client Socket.IO pour les tests backend. Override `ws` 8.23.0 pour corriger la dépendance transitive ; audits npm sans vulnérabilité lors de la vérification. Pas de changement arbitraire des frameworks.

## Tests exécutés

| Vérification                                          | Résultat                                                                                                                                      |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend : tests unitaires                             | 26 réussis                                                                                                                                    |
| Backend : tests HTTP/intégration PostgreSQL/Socket.IO | 8 réussis avec `MVP_INTEGRATION=true`                                                                                                         |
| Backend : build et ESLint                             | Réussis                                                                                                                                       |
| Frontend : builds development, staging et production  | Réussis                                                                                                                                       |
| Frontend : ESLint et format                           | Réussis                                                                                                                                       |
| `check-navigation.mjs`                                | 18 assertions réussies : géométrie, consignes, portée des vues privées                                                                        |
| `check-navigation-flow.mjs`                           | 22 contrôles réussis : trois portions, reprise, changement de persona, destination privée invitée, reprise solo après annulation, cycle Ionic |
| `check-mvp-session.mjs`                               | Réponses anciennes rejetées, 401 tardif sans déconnexion du nouveau profil, ordre connexion/déconnexion conservé                              |
| `check-mvp-pages.mjs`                                 | Signalement, historique, avis, demande reçue par Alice, contacts, SMS préparé ; 8 pages à 320/390 px ; zéro exception                         |
| `support-helpers.test.mjs`                            | 3 tests réussis : retour interne, coordonnées, numéros et URI SMS                                                                             |
| `check-companion-routes.mjs`                          | Découpage, continuité, préférences, profils courants, distances et heures                                                                     |
| `check-companion-flow.mjs`                            | Parcours recherche/sélection préexistant puis attente serveur réussi                                                                          |
| `check-walking-route.mjs`                             | Validation IGN, progression, arrivée précise, déviation, annulation et indisponibilité                                                        |
| `check-walking-journey.mjs`                           | Trajet solo existant, GPS, plein écran, recentrage, arrêt et erreurs réussis                                                                  |
| `check-auto-location.mjs`                             | Centrage, refus, expiration, callbacks tardifs et absence de stockage GPS réussis                                                             |
| `check-home.mjs`                                      | Carte, recherche, favoris, erreurs, tailles 320/390/1280 px réussis                                                                           |
| `check-opening-choreography.mjs`, `check-login.mjs`   | Animation, transition, réduction des mouvements, validation et confidentialité du formulaire réussies                                         |

Les tests backend utilisent deux utilisateurs et deux connexions Socket.IO distincts : destinataire correct, propagation, confirmations, lancements concurrents/idempotents, reconnexion, refus des accès non autorisés et fin solo indépendante. Les tests navigateur couvrent également le changement de persona sur une page conservée, à révision identique, sans réutiliser les chemins privés du précédent utilisateur.

Les tests GPS et de calcul des portions dans les parcours navigateur utilisent des réponses contrôlées. La carte et la recherche d’adresse existantes ont aussi été testées avec leur fournisseur ; le nouveau calcul serveur de rendez-vous a été vérifié avec IGN réel. Cela ne remplace pas un essai à pied sur deux téléphones.

Les captures mobiles ont été inspectées pour la navigation, la fin de trajet, le signalement, l’avis, le compte et le message aux proches. Les pages conservent le fond nocturne, la mascotte et les effets existants. La navigation active réserve l’essentiel de l’écran à la carte ; son panneau compact fait moins de 32 % de hauteur à 390 px.

Avertissements de build conservés, sans relever artificiellement les budgets : bundle initial environ **591 kB** pour un avertissement à 500 kB ; style accueil **6,82 kB** pour 4 kB. Aucun seuil d’erreur dépassé. La compilation optimisée télécharge les Google Fonts existantes et requiert donc le réseau.

## Reproduire la démonstration

Instructions complètes et commandes dans le [README](../../README.md). Local : Angular **4200**, backend **3000**, bundle Nginx **8180**, proxy HTTPS mobile **8443**. Choisir deux navigateurs/appareils distincts, Camille et Alice ; les onglets d’un même navigateur partagent leur cookie.

Après démarrage des serveurs :

```sh
node scripts/check-navigation-flow.mjs
node scripts/check-mvp-pages.mjs
```

Le premier crée un trajet fictif terminé pour la vérification des avis ; le second récupère le dernier trajet éligible. Les scripts ouvrent Chrome dans un profil temporaire. Ils ne cliquent jamais sur l’envoi SMS.

Contrôle final des services : réponses HTTP 200 sur 4200, 8180 et HTTPS 8443 (certificat vérifié), API mobile sans session refusée en 401 ; PostgreSQL, Redis, backend et Nginx en bonne santé.

## Limites techniques et services à configurer

- **Identités et matching** : quatre personas fictifs ; aucune authentification de production, PVID, identité réellement vérifiée ou mise en relation réelle. Pas de faux badge vérifié.
- **Profil** : avatar illustré avec la mascotte ; pas de stockage/upload de photo personnelle.
- **Navigation** : navigateur au premier plan. Les indications dérivent de la géométrie lorsque le fournisseur ne fournit pas de manœuvres ; aucun nom de rue inventé. La voix et les notifications dépendent des API et permissions. Pas de garantie de suivi écran verrouillé, ni de push distant natif configuré.
- **Sécurité** : l’arrivée GPS et les points communautaires ne garantissent pas la sécurité physique. Le bouton de sécurité reste une action volontaire, pas une connexion silencieuse à un secours.
- **Signalements** : enregistrement et affichage approximatif fonctionnels ; pas de modération externe, vérification de véracité ou transmission aux autorités.
- **SMS** : préparation, copie ou composeur natif ; aucun fournisseur, aucun statut de livraison connu. L’acceptation d’une demande de contact ne transmet pas de numéro personnel.
- **Réseau** : fonds cartographiques, géocodage IGN, calcul piéton IGN et Google Fonts restent externes. Le parcours local de démo fournit un tracé, pas un fond cartographique hors ligne.
- **Native / production** : pas de build Xcode/Android, d’installation native ni de test terrain physique. API HTTPS absolue, permissions natives, authentification réelle, politique de données, sauvegardes et infrastructure de production restent nécessaires avant ouverture au public.
- **CI** : configuration locale actualisée avec les tests purs ; aucune pipeline GitLab distante exécutée.
