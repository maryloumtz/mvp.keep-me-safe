# Squelette frontend MVP — plan d'exécution

> Exécution directe selon la spécification utilisateur : génération, organisation et routing uniquement.

**Objectif :** créer les 23 pages routées, la modale de signalement, les composants spécifiques réutilisables et trois layouts, sans logique métier ni design.
**Architecture :** Angular standalone existant ; organisation feature-first ; routes de features chargées avec `loadChildren`, pages et layouts avec `loadComponent`. Composant racine `App` conservé.
**Stack :** Angular 22, Ionic 9, TypeScript strict, HTML/SCSS séparés, sans nouvelle dépendance.
**Spécification :** `docs/superpowers/specs/2026-12-09-frontend-skeleton.md`.

## Contraintes

- Backend, dépendances et infrastructure hors périmètre.
- Aucun appel API, modèle métier, fausse donnée, guard, authentification, géolocalisation, notation, SMS ou prestataire externe.
- Aucune nouvelle couleur, police ou identité graphique ; styles utilisateur existants préservés.
- Composants génériques déjà proposés par Ionic utilisés directement : pas de wrappers Button/Input/Textarea/Select/Modal/BottomSheet/Loading/ConfirmationDialog/BackButton.
- Contenu du menu (y compris les entrées) laissé à l’utilisateur après sa clarification ; composant BurgerMenu vide et emplacement réservé dans MainLayout.
- `/` et URL inconnues redirigées vers `/splash`. Aucun passage automatique vers l'authentification ou l'accueil.

## Tâches

- [x] Générer via Angular CLI les fichiers TS/HTML/SCSS des pages, layouts et composants ; régler les futurs schematics sur fichiers séparés.
- [x] Laisser les HTML/SCSS des pages et composants vides selon la clarification utilisateur ; câbler uniquement les conteneurs des layouts. Une page RouteNavigation et une RouteStepCompleted réutilisables ; aucun état métier.
- [x] Configurer les 23 routes lazy et les trois layouts : auth sans navigation principale, principal avec menu/navigation, trajet immersif.
- [x] Vérifier lint, compilation, chargement réel des URL, changement de layout et retour navigateur et absence de navigation principale sur auth/navigation.
- [x] Effectuer une revue indépendante ciblée, documenter pages/composants/routes/arborescence et arrêter au squelette.

## Points de contrôle

- Routes statiques `step-completed` et `completed` reconnues indépendamment de `navigation/:id`.
- Chaque chemin profond fonctionne en accès direct et changement de layout sans double barre de navigation.
- MainLayout réserve le conteneur main-content ; aucun bouton, menu rempli, texte ou contrôle métier n’est créé.
- Aucun composant partagé ne dépend d'un composant interne à une feature.
- Les composants génériques évités sont explicitement associés à leur équivalent Ionic dans le récapitulatif.

## Clarification utilisateur prioritaire

« Tu ne crées rien du contenu des pages c’est moi qui fait tout, tu dois juste me construire l’architecture du logiciel. »
Les pages, composants et modale ont des templates vides. Seuls les layouts contiennent les outlets et emplacements de composition. Aucun formulaire, bouton, animation, texte de page ou élément du menu n’est ajouté.

## Décision de routing vérifiée

L’outlet racine est un `RouterOutlet` Angular pour remplacer les trois layouts (parents sans préfixe d’URL distinct). Chaque layout conserve son `IonRouterOutlet` et la classe hôte `ion-page` pour ses pages. Un `IonRouterOutlet` à la racine mettait les layouts auth/main sous la même clé `/`, affichant LoginPage dans MainLayout après une navigation depuis HomePage. Le défaut a été reproduit dans le navigateur via le NavController Ionic avant correction.

## Validation et éditions concurrentes

Les 23 routes et les transitions entre layouts ont passé le test navigateur après correction. L’utilisateur a commencé à remplir SplashPage pendant le travail ; ses fichiers n’ont pas été écrasés. Son import SCSS absolu bloque la dernière compilation du dossier de travail. La validation finale du squelette s’effectue dans une copie temporaire de l’architecture, avec seulement les HTML/SCSS de SplashPage remis vides dans cette copie. Les originaux restent intacts.
