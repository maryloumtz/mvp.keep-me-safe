# Accueil et carte

L’accueil est disponible sur `/home`. Le squelette des autres pages reste inchangé. La navigation partagée utilise les trois entrées choisies dans le HTML utilisateur.

## Organisation

- `frontend/src/app/features/home/pages/home/` : disposition, panneaux, favoris et coordination des contrôles.
- `frontend/src/app/shared/components/maps/map/` : MapLibre, zoom, géolocalisation et affichage des couches.
- `frontend/src/app/shared/maps/map-style.ts` : style vectoriel épuré (routes, eau, parcs, quelques libellés ; aucun bâtiment ni POI commercial).
- `frontend/src/app/shared/maps/map.config.ts` : fournisseurs publics et centre initial Paris.
- `frontend/src/app/features/home/data/` : recherche d’adresses et lecture des favoris locaux.
- `frontend/src/app/features/routes/data/walking-route.ts` : calcul IGN, validation des réponses et progression piétonne.
- `frontend/src/app/features/routes/components/walking-journey/` : aperçu et cycle de suivi GPS du trajet, intégré à l’accueil.
- `frontend/src/styles.scss` : classes réutilisables `liquid-glass` et `liquid-glass--interactive`.

La palette de carte est dérivée de `_variables.scss`, exposée en propriétés CSS `--map-*`, puis lue après insertion de la page Ionic dans le DOM. Le moteur et la page sont chargés à la demande. Le worker MapLibre est copié depuis le paquet npm par `angular.json` et servi localement.

## Données et limites du prototype

La carte réelle utilise [OpenFreeMap](https://openfreemap.org/quick_start/) et les données OpenStreetMap ; Internet et WebGL sont nécessaires. Aucun fond de carte n’est embarqué hors ligne. Les attributions restent visibles au bas de la carte.

La recherche explicite d’adresses et de lieux utilise la [Géoplateforme IGN](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/geocodage/), sur le territoire français. Elle ne lance pas de requête à chaque frappe. Les résultats sont validés, mis en cache mémoire et les appels espacés ; un message couvre les erreurs et l’absence de résultat. Les adresses saisies sont envoyées à ce fournisseur lors de la validation.

Maison, École et Travail sont initialement vides. Les adresses choisies sont enregistrées uniquement dans le `localStorage` de l’origine courante, sous `keepmesafe.favorite-places.v1`, et peuvent être modifiées ou supprimées depuis leur panneau. Pas de compte ni de synchronisation serveur.

La localisation est demandée automatiquement à chaque arrivée sur l’accueil, après initialisation de la carte, et peut être relancée avec son bouton. Le navigateur demande l’autorisation. Sur téléphone, utiliser l’accès HTTPS décrit dans `docs/mobile-https.md`. Une demande devenue obsolète après navigation est ignorée. La position n’est pas enregistrée dans les favoris automatiquement.

Les couches partenaires et vigilance sont vides : aucune donnée de sécurité ni aucun partenariat n’est inventé. Pour brancher nos données ensuite, fournir les `points` (`kind: 'partner'`) et les `areas` à `MapComponent`. Les types se trouvent dans `shared/maps/map.types.ts` ; les coordonnées applicatives des polygones sont `[latitude, longitude]`, converties en GeoJSON dans le composant. Les filtres pilotent leur visibilité. L’absence de zone ne garantit pas la sécurité d’un lieu.

## Lancer un trajet à pied

1. Sur l’accueil, rechercher une destination avec « Où allons-nous ? », puis choisir un résultat. Pour un favori enregistré, ouvrir Maison, École ou Travail, puis « Itinéraire à pied ».
2. Choisir « Calculer l’itinéraire » : une position récente est demandée, puis le service IGN calcule le trajet. Le panneau précise avant cet envoi que le départ et la destination sont transmis à IGN.
3. Vérifier le tracé orange, la distance et la durée estimées, puis toucher « Démarrer ». La carte passe en mode navigation plein écran : menu, filtres et onglets disparaissent. Une barre compacte conserve durée, distance et arrêt ; le recentrage flotte au-dessus. Le bouton de signalement est préparé mais désactivé tant que cette fonctionnalité n’est pas branchée.
4. Le point de position suit le GPS et la caméra le suit jusqu’à un déplacement ou zoom manuel de la carte. « Me recentrer » réactive ce suivi. « Arrêter » ferme le trajet, libère le GPS et rétablit les contrôles de l’accueil. Sur mobile, les boutons +/− sont masqués ; le zoom se fait au pincement. Les boutons restent disponibles sur ordinateur.

L’API publique [IGN de calcul d’itinéraire](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-itineraire/) utilise ici `bdtopo-osrm`, le profil `pedestrian` et l’optimisation `shortest`, en mètres/secondes. Le tracé respecte le réseau fourni ; aucune ligne droite de remplacement n’est affichée en cas d’erreur. Le trajet ne représente pas une recommandation de sécurité.

Le suivi et le trajet restent en mémoire, sans sauvegarde GPS ni historique. Les mises à jour GPS ne sont pas envoyées au serveur : seul un calcul explicite envoie ses deux extrémités à IGN. Le recalcul est proposé à plus de 60 m du tracé avec une précision GPS de 50 m ou mieux ; il est manuel. La distance restante est estimée par projection sur le tracé, la durée au prorata de cette distance, sans trafic ni adaptation à la vitesse réelle.

Une arrivée est reconnue à 25 m de la destination, avec une précision GPS de 30 m ou mieux et au plus 40 m de tracé restant. Un départ imprécis de plus de 100 m est refusé. Un résultat IGN dont le départ est décalé de plus de 100 m ou l’arrivée de plus de 25 m est refusé avec invitation à choisir une entrée accessible : cela évite de montrer une arrivée que le tracé n’atteint pas.

Le suivi est prévu au premier plan. La mise en arrière-plan suspend le GPS ; au retour, toucher « Reprendre ». Quitter l’accueil, fermer le panneau, remplacer la destination ou arriver libère le suivi. Une actualisation complète perd le trajet. Pas de guidage vocal, de suivi écran verrouillé, de transports en commun ou de tram dans cette version.

## Vérification

```bash
npm --prefix frontend run build:production
npm --prefix frontend run lint
# Avec Angular en développement sur 4200 et Chrome installé :
node scripts/check-home.mjs
node scripts/check-auto-location.mjs
node scripts/check-walking-route.mjs
node scripts/check-walking-journey.mjs
```

Le script utilise un profil Chrome temporaire, une recherche réelle « Paris », puis des réponses et erreurs simulées uniquement dans ce profil de test. Il couvre la recherche, les favoris, les filtres, le refus de localisation, un résultat GPS tardif après navigation, les largeurs 320/390/1280 px et la conservation du message d’erreur de carte. `CHROME_BIN` et `APP_URL` permettent de changer le navigateur et l’adresse locale.

Les tests de trajet couvrent le contrat IGN et ses erreurs, la géométrie invalide, les extrémités trop décalées, la progression, la précision GPS, l’arrivée, le recalcul proposé, le départ de page Ionic, le remplacement de destination, la pause/reprise et les réponses tardives. Les données simulées sont limitées aux scripts de test. Un essai manuel automatisé via HTTPS avec la vraie API IGN à Paris a aussi confirmé le calcul d’un tracé de 1 124,9 m et 40 coordonnées, ainsi que l’affichage à 320/390/844/1280 px.

La compilation de production réussit, avec deux avertissements de budget : bundle initial d’environ 569 kB (seuil d’avertissement 500 kB) et styles d’accueil d’environ 6,8 kB (seuil 4 kB). Les seuils n’ont pas été relevés. Le fragment différé de l’accueil représente environ 264 kB transférés, en plus du worker cartographique.
