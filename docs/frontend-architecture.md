# Architecture frontend — squelette MVP

Architecture créée sur le projet existant, sans contenu de page. La clarification utilisateur est prioritaire : **les HTML et SCSS des 23 pages, des 35 composants et de la modale ont été générés vides**. Les modifications que l’utilisateur a ensuite commencées dans `SplashPage` ont été conservées. Les trois layouts contiennent uniquement des conteneurs de routing et des emplacements de composition. Aucun texte visible, formulaire, bouton, menu rempli, animation ou donnée n’a été ajouté.

Chaque classe est standalone et possède ses propres fichiers `.ts`, `.html` et `.scss`. Les options Angular CLI ont été réglées pour conserver cette organisation lors des prochaines générations.

## Entrée de l’application et layouts

- `/` redirige vers `/splash` ; une URL inconnue redirige également vers `/splash`.
- `App` conserve son nom et ses fichiers `app.ts`, `app.html`, `app.scss`. Son `RouterOutlet` Angular remplace les layouts ; chaque layout possède son propre `IonRouterOutlet` pour les pages.
- Ce découpage évite qu’Ionic réutilise un layout sous la même clé de cache `/` pour les groupes de routes sans préfixe. Les transitions auth/main/navigation et le retour navigateur ont été vérifiés.
- `AuthLayoutComponent` : routes de lancement, connexion et onboarding ; aucune navigation principale.
- `MainLayoutComponent` : emplacement de `AppHeaderComponent`, `BurgerMenuComponent`, `BottomNavigationComponent`, conteneur `main-content` et outlet. Ces composants sont vides.
- `NavigationLayoutComponent` : outlet seul, sans barre de navigation principale.
- Seul le SCSS de `MainLayoutComponent` définit une disposition structurelle de l’outlet ; aucune couleur, police ou identité graphique.

## Pages et routes

Toutes les pages sont chargées avec `loadComponent`. Les dix tables de routes de features sont chargées avec `loadChildren` depuis `app.routes.ts`. Les paramètres d’URL sont déclarés mais ne sont pas encore consommés. Aucun guard ni resolver.

| Classe                      | URL                              | Layout       | Dossier sous `frontend/src/app/`                           |
| --------------------------- | -------------------------------- | ------------ | ---------------------------------------------------------- |
| `SplashPage`                | `/splash`                        | `auth`       | `features/auth/pages/splash/`                              |
| `LoginPage`                 | `/login`                         | `auth`       | `features/auth/pages/login/`                               |
| `RegisterPage`              | `/register`                      | `auth`       | `features/auth/pages/register/`                            |
| `IdentityVerificationPage`  | `/identity-verification`         | `auth`       | `features/auth/pages/identity-verification/`               |
| `ForgotPasswordPage`        | `/forgot-password`               | `auth`       | `features/auth/pages/forgot-password/`                     |
| `HomePage`                  | `/home`                          | `main`       | `features/home/pages/home/`                                |
| `RouteSearchPage`           | `/routes/search`                 | `main`       | `features/routes/pages/route-search/`                      |
| `RouteSearchResultsPage`    | `/routes/results`                | `main`       | `features/routes/pages/route-search-results/`              |
| `RouteDetailsPage`          | `/routes/details/:id`            | `main`       | `features/routes/pages/route-details/`                     |
| `CompanionProfilePage`      | `/routes/companion/:id`          | `main`       | `features/routes/pages/companion-profile/`                 |
| `RouteConfirmationPage`     | `/routes/confirmation/:id`       | `main`       | `features/routes/pages/route-confirmation/`                |
| `RouteNavigationPage`       | `/navigation/:id`                | `navigation` | `features/navigation/pages/route-navigation/`              |
| `RouteStepCompletedPage`    | `/navigation/:id/step-completed` | `navigation` | `features/navigation/pages/route-step-completed/`          |
| `RouteCompletedPage`        | `/navigation/:id/completed`      | `navigation` | `features/navigation/pages/route-completed/`               |
| `RouteReviewPage`           | `/reviews/:routeId`              | `main`       | `features/reviews/pages/route-review/`                     |
| `ReportPage`                | `/reports/create`                | `main`       | `features/reports/pages/report/`                           |
| `TrustedContactMessagePage` | `/trusted-contacts/message`      | `main`       | `features/trusted-contacts/pages/trusted-contact-message/` |
| `TrustedContactsPage`       | `/trusted-contacts`              | `main`       | `features/trusted-contacts/pages/trusted-contacts/`        |
| `AccountPage`               | `/account`                       | `main`       | `features/account/pages/account/`                          |
| `SettingsPage`              | `/settings`                      | `main`       | `features/account/pages/settings/`                         |
| `NotificationsPage`         | `/notifications`                 | `main`       | `features/notifications/pages/notifications/`              |
| `RouteHistoryPage`          | `/history/routes`                | `main`       | `features/history/pages/route-history/`                    |
| `ReportHistoryPage`         | `/history/reports`               | `main`       | `features/history/pages/report-history/`                   |

Une seule `RouteNavigationPage` est prévue pour les trois étapes d’un trajet, et une seule `RouteStepCompletedPage` pour les transitions entre étapes. Aucune machine à états, transition de trajet ou autre logique n’est implémentée.

## Composants générés

Les composants spécifiques restent dans leur feature. Les éléments transversaux sont dans `shared/components`. Aucune dépendance de `shared` vers une feature. Ils ne sont pas injectés dans les pages vides : leur composition est laissée à l’utilisateur.

| Classe                            | Dossier sous `frontend/src/app/`                                 |
| --------------------------------- | ---------------------------------------------------------------- |
| `AppHeaderComponent`              | `shared/components/navigation/app-header/`                       |
| `BottomNavigationComponent`       | `shared/components/navigation/bottom-navigation/`                |
| `BurgerMenuComponent`             | `shared/components/navigation/burger-menu/`                      |
| `MapComponent`                    | `shared/components/maps/map/`                                    |
| `MapMarkerComponent`              | `shared/components/maps/map-marker/`                             |
| `MapFiltersComponent`             | `features/home/components/map-filters/`                          |
| `MapLocationButtonComponent`      | `shared/components/maps/map-location-button/`                    |
| `RouteMapComponent`               | `shared/components/maps/route-map/`                              |
| `AddressInputComponent`           | `shared/components/search/address-input/`                        |
| `RouteSearchBarComponent`         | `shared/components/search/route-search-bar/`                     |
| `FavoriteDestinationComponent`    | `shared/components/search/favorite-destination/`                 |
| `RoutePreferencesComponent`       | `features/routes/components/route-preferences/`                  |
| `DistanceSelectorComponent`       | `features/routes/components/distance-selector/`                  |
| `DateTimeSelectorComponent`       | `features/routes/components/date-time-selector/`                 |
| `CompanionCardComponent`          | `shared/components/companions/companion-card/`                   |
| `GroupCardComponent`              | `shared/components/companions/group-card/`                       |
| `RouteResultCardComponent`        | `features/routes/components/route-result-card/`                  |
| `RouteCompatibilityComponent`     | `features/routes/components/route-compatibility/`                |
| `VerifiedIdentityBadgeComponent`  | `shared/components/identity/verified-identity-badge/`            |
| `CommunityPointsComponent`        | `shared/components/identity/community-points/`                   |
| `NavigationInstructionsComponent` | `features/navigation/components/navigation-instructions/`        |
| `RouteProgressComponent`          | `features/navigation/components/route-progress/`                 |
| `RouteStepIndicatorComponent`     | `features/navigation/components/route-step-indicator/`           |
| `RouteSummaryComponent`           | `shared/components/routes/route-summary/`                        |
| `ParticipantListComponent`        | `shared/components/companions/participant-list/`                 |
| `EmergencyButtonComponent`        | `features/navigation/components/emergency-button/`               |
| `ReportTypeSelectorComponent`     | `features/reports/components/report-type-selector/`              |
| `ReportFormComponent`             | `features/reports/components/report-form/`                       |
| `TrustedContactCardComponent`     | `features/trusted-contacts/components/trusted-contact-card/`     |
| `TrustedContactSelectorComponent` | `features/trusted-contacts/components/trusted-contact-selector/` |
| `RatingComponent`                 | `features/reviews/components/rating/`                            |
| `ReviewCardComponent`             | `features/reviews/components/review-card/`                       |
| `ReviewFormComponent`             | `features/reviews/components/review-form/`                       |
| `EmptyStateComponent`             | `shared/components/feedback/empty-state/`                        |
| `NotificationCardComponent`       | `features/notifications/components/notification-card/`           |

`ReportSuccessModal` est généré dans `features/reports/components/report-success/`, avec trois fichiers séparés vides. Ce n’est pas une page routée. Son ouverture, sa fermeture et sa composition avec `ion-modal` restent à écrire.

Le contenu du menu burger reste également à écrire : notifications, historiques des trajets et signalements, contacts de confiance, paramètres, aide et assistance, déconnexion. Aucune route d’aide ni action de déconnexion n’a été inventée.

## Composants natifs Ionic à utiliser directement

Ces neuf wrappers n’ont pas été créés, conformément à la consigne d’éviter les wrappers génériques inutiles. Leurs éléments Ionic restent disponibles pour le futur contenu.

| Nom demandé                   | Élément natif Ionic            |
| ----------------------------- | ------------------------------ |
| `BackButtonComponent`         | `ion-back-button`              |
| `ButtonComponent`             | `ion-button`                   |
| `InputComponent`              | `ion-input`                    |
| `TextareaComponent`           | `ion-textarea`                 |
| `SelectComponent`             | `ion-select`                   |
| `ModalComponent`              | `ion-modal`                    |
| `BottomSheetComponent`        | `ion-modal` avec `breakpoints` |
| `LoadingComponent`            | `ion-loading` ou `ion-spinner` |
| `ConfirmationDialogComponent` | `ion-alert`                    |

`core/` est réservé par un `.gitkeep`, sans service anticipé. Aucun modèle métier, store, service applicatif, appel API ou dépendance supplémentaire. Le backend et les fichiers de dépendances sont inchangés. Le fichier `styles.scss` de l’utilisateur est conservé à l’identique.

## Arborescence finale

```text
frontend/src/app/
├── core/
│   └── .gitkeep
├── features/
│   ├── account/
│   │   ├── pages/
│   │   │   ├── account/
│   │   │   │   ├── account.page.html
│   │   │   │   ├── account.page.scss
│   │   │   │   └── account.page.ts
│   │   │   └── settings/
│   │   │       ├── settings.page.html
│   │   │       ├── settings.page.scss
│   │   │       └── settings.page.ts
│   │   └── account.routes.ts
│   ├── auth/
│   │   ├── pages/
│   │   │   ├── forgot-password/
│   │   │   │   ├── forgot-password.page.html
│   │   │   │   ├── forgot-password.page.scss
│   │   │   │   └── forgot-password.page.ts
│   │   │   ├── identity-verification/
│   │   │   │   ├── identity-verification.page.html
│   │   │   │   ├── identity-verification.page.scss
│   │   │   │   └── identity-verification.page.ts
│   │   │   ├── login/
│   │   │   │   ├── login.page.html
│   │   │   │   ├── login.page.scss
│   │   │   │   └── login.page.ts
│   │   │   ├── register/
│   │   │   │   ├── register.page.html
│   │   │   │   ├── register.page.scss
│   │   │   │   └── register.page.ts
│   │   │   └── splash/
│   │   │       ├── splash.page.html
│   │   │       ├── splash.page.scss
│   │   │       └── splash.page.ts
│   │   └── auth.routes.ts
│   ├── history/
│   │   ├── pages/
│   │   │   ├── report-history/
│   │   │   │   ├── report-history.page.html
│   │   │   │   ├── report-history.page.scss
│   │   │   │   └── report-history.page.ts
│   │   │   └── route-history/
│   │   │       ├── route-history.page.html
│   │   │       ├── route-history.page.scss
│   │   │       └── route-history.page.ts
│   │   └── history.routes.ts
│   ├── home/
│   │   ├── components/
│   │   │   └── map-filters/
│   │   │       ├── map-filters.component.html
│   │   │       ├── map-filters.component.scss
│   │   │       └── map-filters.component.ts
│   │   ├── pages/
│   │   │   └── home/
│   │   │       ├── home.page.html
│   │   │       ├── home.page.scss
│   │   │       └── home.page.ts
│   │   └── home.routes.ts
│   ├── navigation/
│   │   ├── components/
│   │   │   ├── emergency-button/
│   │   │   │   ├── emergency-button.component.html
│   │   │   │   ├── emergency-button.component.scss
│   │   │   │   └── emergency-button.component.ts
│   │   │   ├── navigation-instructions/
│   │   │   │   ├── navigation-instructions.component.html
│   │   │   │   ├── navigation-instructions.component.scss
│   │   │   │   └── navigation-instructions.component.ts
│   │   │   ├── route-progress/
│   │   │   │   ├── route-progress.component.html
│   │   │   │   ├── route-progress.component.scss
│   │   │   │   └── route-progress.component.ts
│   │   │   └── route-step-indicator/
│   │   │       ├── route-step-indicator.component.html
│   │   │       ├── route-step-indicator.component.scss
│   │   │       └── route-step-indicator.component.ts
│   │   ├── pages/
│   │   │   ├── route-completed/
│   │   │   │   ├── route-completed.page.html
│   │   │   │   ├── route-completed.page.scss
│   │   │   │   └── route-completed.page.ts
│   │   │   ├── route-navigation/
│   │   │   │   ├── route-navigation.page.html
│   │   │   │   ├── route-navigation.page.scss
│   │   │   │   └── route-navigation.page.ts
│   │   │   └── route-step-completed/
│   │   │       ├── route-step-completed.page.html
│   │   │       ├── route-step-completed.page.scss
│   │   │       └── route-step-completed.page.ts
│   │   └── navigation.routes.ts
│   ├── notifications/
│   │   ├── components/
│   │   │   └── notification-card/
│   │   │       ├── notification-card.component.html
│   │   │       ├── notification-card.component.scss
│   │   │       └── notification-card.component.ts
│   │   ├── pages/
│   │   │   └── notifications/
│   │   │       ├── notifications.page.html
│   │   │       ├── notifications.page.scss
│   │   │       └── notifications.page.ts
│   │   └── notifications.routes.ts
│   ├── reports/
│   │   ├── components/
│   │   │   ├── report-form/
│   │   │   │   ├── report-form.component.html
│   │   │   │   ├── report-form.component.scss
│   │   │   │   └── report-form.component.ts
│   │   │   ├── report-success/
│   │   │   │   ├── report-success.modal.html
│   │   │   │   ├── report-success.modal.scss
│   │   │   │   └── report-success.modal.ts
│   │   │   └── report-type-selector/
│   │   │       ├── report-type-selector.component.html
│   │   │       ├── report-type-selector.component.scss
│   │   │       └── report-type-selector.component.ts
│   │   ├── pages/
│   │   │   └── report/
│   │   │       ├── report.page.html
│   │   │       ├── report.page.scss
│   │   │       └── report.page.ts
│   │   └── reports.routes.ts
│   ├── reviews/
│   │   ├── components/
│   │   │   ├── rating/
│   │   │   │   ├── rating.component.html
│   │   │   │   ├── rating.component.scss
│   │   │   │   └── rating.component.ts
│   │   │   ├── review-card/
│   │   │   │   ├── review-card.component.html
│   │   │   │   ├── review-card.component.scss
│   │   │   │   └── review-card.component.ts
│   │   │   └── review-form/
│   │   │       ├── review-form.component.html
│   │   │       ├── review-form.component.scss
│   │   │       └── review-form.component.ts
│   │   ├── pages/
│   │   │   └── route-review/
│   │   │       ├── route-review.page.html
│   │   │       ├── route-review.page.scss
│   │   │       └── route-review.page.ts
│   │   └── reviews.routes.ts
│   ├── routes/
│   │   ├── components/
│   │   │   ├── date-time-selector/
│   │   │   │   ├── date-time-selector.component.html
│   │   │   │   ├── date-time-selector.component.scss
│   │   │   │   └── date-time-selector.component.ts
│   │   │   ├── distance-selector/
│   │   │   │   ├── distance-selector.component.html
│   │   │   │   ├── distance-selector.component.scss
│   │   │   │   └── distance-selector.component.ts
│   │   │   ├── route-compatibility/
│   │   │   │   ├── route-compatibility.component.html
│   │   │   │   ├── route-compatibility.component.scss
│   │   │   │   └── route-compatibility.component.ts
│   │   │   ├── route-preferences/
│   │   │   │   ├── route-preferences.component.html
│   │   │   │   ├── route-preferences.component.scss
│   │   │   │   └── route-preferences.component.ts
│   │   │   └── route-result-card/
│   │   │       ├── route-result-card.component.html
│   │   │       ├── route-result-card.component.scss
│   │   │       └── route-result-card.component.ts
│   │   ├── pages/
│   │   │   ├── companion-profile/
│   │   │   │   ├── companion-profile.page.html
│   │   │   │   ├── companion-profile.page.scss
│   │   │   │   └── companion-profile.page.ts
│   │   │   ├── route-confirmation/
│   │   │   │   ├── route-confirmation.page.html
│   │   │   │   ├── route-confirmation.page.scss
│   │   │   │   └── route-confirmation.page.ts
│   │   │   ├── route-details/
│   │   │   │   ├── route-details.page.html
│   │   │   │   ├── route-details.page.scss
│   │   │   │   └── route-details.page.ts
│   │   │   ├── route-search/
│   │   │   │   ├── route-search.page.html
│   │   │   │   ├── route-search.page.scss
│   │   │   │   └── route-search.page.ts
│   │   │   └── route-search-results/
│   │   │       ├── route-search-results.page.html
│   │   │       ├── route-search-results.page.scss
│   │   │       └── route-search-results.page.ts
│   │   └── routes.routes.ts
│   └── trusted-contacts/
│       ├── components/
│       │   ├── trusted-contact-card/
│       │   │   ├── trusted-contact-card.component.html
│       │   │   ├── trusted-contact-card.component.scss
│       │   │   └── trusted-contact-card.component.ts
│       │   └── trusted-contact-selector/
│       │       ├── trusted-contact-selector.component.html
│       │       ├── trusted-contact-selector.component.scss
│       │       └── trusted-contact-selector.component.ts
│       ├── pages/
│       │   ├── trusted-contact-message/
│       │   │   ├── trusted-contact-message.page.html
│       │   │   ├── trusted-contact-message.page.scss
│       │   │   └── trusted-contact-message.page.ts
│       │   └── trusted-contacts/
│       │       ├── trusted-contacts.page.html
│       │       ├── trusted-contacts.page.scss
│       │       └── trusted-contacts.page.ts
│       └── trusted-contacts.routes.ts
├── layouts/
│   ├── auth-layout/
│   │   ├── auth-layout.component.html
│   │   ├── auth-layout.component.scss
│   │   └── auth-layout.component.ts
│   ├── main-layout/
│   │   ├── main-layout.component.html
│   │   ├── main-layout.component.scss
│   │   └── main-layout.component.ts
│   └── navigation-layout/
│       ├── navigation-layout.component.html
│       ├── navigation-layout.component.scss
│       └── navigation-layout.component.ts
├── shared/
│   └── components/
│       ├── companions/
│       │   ├── companion-card/
│       │   │   ├── companion-card.component.html
│       │   │   ├── companion-card.component.scss
│       │   │   └── companion-card.component.ts
│       │   ├── group-card/
│       │   │   ├── group-card.component.html
│       │   │   ├── group-card.component.scss
│       │   │   └── group-card.component.ts
│       │   └── participant-list/
│       │       ├── participant-list.component.html
│       │       ├── participant-list.component.scss
│       │       └── participant-list.component.ts
│       ├── feedback/
│       │   └── empty-state/
│       │       ├── empty-state.component.html
│       │       ├── empty-state.component.scss
│       │       └── empty-state.component.ts
│       ├── identity/
│       │   ├── community-points/
│       │   │   ├── community-points.component.html
│       │   │   ├── community-points.component.scss
│       │   │   └── community-points.component.ts
│       │   └── verified-identity-badge/
│       │       ├── verified-identity-badge.component.html
│       │       ├── verified-identity-badge.component.scss
│       │       └── verified-identity-badge.component.ts
│       ├── maps/
│       │   ├── map/
│       │   │   ├── map.component.html
│       │   │   ├── map.component.scss
│       │   │   └── map.component.ts
│       │   ├── map-location-button/
│       │   │   ├── map-location-button.component.html
│       │   │   ├── map-location-button.component.scss
│       │   │   └── map-location-button.component.ts
│       │   ├── map-marker/
│       │   │   ├── map-marker.component.html
│       │   │   ├── map-marker.component.scss
│       │   │   └── map-marker.component.ts
│       │   └── route-map/
│       │       ├── route-map.component.html
│       │       ├── route-map.component.scss
│       │       └── route-map.component.ts
│       ├── navigation/
│       │   ├── app-header/
│       │   │   ├── app-header.component.html
│       │   │   ├── app-header.component.scss
│       │   │   └── app-header.component.ts
│       │   ├── bottom-navigation/
│       │   │   ├── bottom-navigation.component.html
│       │   │   ├── bottom-navigation.component.scss
│       │   │   └── bottom-navigation.component.ts
│       │   └── burger-menu/
│       │       ├── burger-menu.component.html
│       │       ├── burger-menu.component.scss
│       │       └── burger-menu.component.ts
│       ├── routes/
│       │   └── route-summary/
│       │       ├── route-summary.component.html
│       │       ├── route-summary.component.scss
│       │       └── route-summary.component.ts
│       └── search/
│           ├── address-input/
│           │   ├── address-input.component.html
│           │   ├── address-input.component.scss
│           │   └── address-input.component.ts
│           ├── favorite-destination/
│           │   ├── favorite-destination.component.html
│           │   ├── favorite-destination.component.scss
│           │   └── favorite-destination.component.ts
│           └── route-search-bar/
│               ├── route-search-bar.component.html
│               ├── route-search-bar.component.scss
│               └── route-search-bar.component.ts
├── app.config.ts
├── app.html
├── app.routes.ts
├── app.scss
└── app.ts
```

## Vérifications

- Squelette vide validé par ESLint et les builds development, staging et production. Après les éditions concurrentes de SplashPage, la validation finale a été exécutée dans une copie temporaire avec son HTML/SCSS vides ; aucun contenu utilisateur original n’a été modifié.
- La dernière compilation du dossier de travail a échoué sur l’import de `splash.page.scss` (`/frontend/src/styles.scss`, chemin introuvable au moment du contrôle). Ce fichier était en cours d’édition par l’utilisateur et a été laissé intact.
- Le contrôle Prettier global signale les fichiers utilisateur `styles.scss`, `splash.page.html` et `splash.page.scss`. Les fichiers d’architecture modifiés passent leur contrôle de formatage.
- 23 accès directs vérifiés dans un Chrome sans interface, avec le bon composant et le bon layout.
- Transitions internes via le `NavController` Ionic et navigation arrière/avant du navigateur vérifiées entre les trois layouts.
- Redirections de `/` et d’une URL inconnue vers `/splash` vérifiées.
- Aucun texte rendu dans les pages, aucune exception JavaScript et aucun appel API pendant ces tests.
- Vérification par empreintes : backend, manifests/lockfile frontend et styles globaux utilisateur inchangés.

La version de développement sur `http://localhost:4200` recharge les sources. Le squelette généré affiche des pages blanches : leur contenu est laissé à l’utilisateur. Les éditions locales de SplashPage s’y ajoutent ensuite. L’image Docker sur 8180 n’a pas été reconstruite dans cette tâche frontend.

Pour commencer la page de lancement, ouvrir `frontend/src/app/features/auth/pages/splash/splash.page.html` et son fichier SCSS associé.
