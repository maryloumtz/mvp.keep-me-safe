# Initialisation des composants et des pages — KeepMeSafe

## 1. Objectif

À partir de l'architecture technique existante du projet KeepMeSafe, générer l'ensemble des pages et composants Angular nécessaires au parcours utilisateur du MVP.

Respecter la stack existante :

- Angular
- Ionic
- Capacitor
- TypeScript
- HTML
- SCSS
- Standalone Components
- Angular Router

Cette étape concerne exclusivement la création des composants, leur organisation et la configuration du routing.

Ne pas implémenter de logique métier, de design personnalisé, d'appels API ou de données fictives.

## 2. Pages à générer

### Authentification et onboarding

**SplashPage**

- Page de lancement de l'application.
- Conteneur destiné à accueillir l'animation du logo.

**LoginPage**

- Page de connexion.

**RegisterPage**

- Page d'inscription.

**IdentityVerificationPage**

- Page de vérification obligatoire de l'identité.
- Préparation du conteneur destiné à accueillir le futur prestataire de vérification.

**ForgotPasswordPage**

- Page de récupération du mot de passe.

### Accueil et cartographie

**HomePage**

- Carte interactive.
- Barre de recherche de destination.
- Filtres cartographiques.
- Destinations favorites.
- Bouton de recentrage GPS.
- Accès aux signalements.
- Menu burger.
- Barre de navigation principale.

### Recherche d'accompagnement

**RouteSearchPage**

- Point de départ.
- Point de destination.
- Départ immédiat ou programmé.
- Sélection de la date et de l'heure.
- Accompagnement en duo ou en groupe.
- Préférences d'âge et de genre.
- Distance maximale de rencontre.
- Distance maximale de séparation.
- Acceptation des groupes déjà en déplacement.

**RouteSearchResultsPage**

- Liste des itinéraires compatibles.
- Présentation des accompagnateurs.
- Présentation des groupes.
- Pourcentage de trajet partagé.
- Distance parcourue ensemble.
- Temps avant le départ ou la rencontre.
- Accès à la modification des filtres.
- État sans résultat.

**RouteDetailsPage**

- Visualisation de l'itinéraire.
- Présentation des portions individuelles et collectives.
- Informations sur les accompagnateurs.
- Point de rencontre.
- Point de séparation.
- Bouton de demande d'accompagnement.

**CompanionProfilePage**

- Photo de profil.
- Prénom et âge.
- Identité vérifiée.
- Points communautaires.
- Nombre d'accompagnements réalisés.
- Avis et commentaires.
- Accès au signalement et au blocage du profil.

**RouteConfirmationPage**

- Récapitulatif de l'accompagnement.
- Confirmation de la participation.
- État d'attente de validation des participants.

### Navigation et déroulement du trajet

**RouteNavigationPage**

Cette page doit être réutilisable pour les trois étapes d'un trajet communautaire :

1. Trajet individuel jusqu'au point de rencontre.
2. Trajet partagé avec un ou plusieurs accompagnateurs.
3. Trajet individuel jusqu'à la destination finale.

Prévoir des emplacements pour :

- La carte.
- Les instructions de navigation.
- La distance restante.
- Le temps restant.
- L'étape actuelle.
- Les participants au trajet.
- Les actions de sécurité.
- L'annulation ou l'interruption du trajet.

Ne pas créer trois pages de navigation identiques. Prévoir une seule page réutilisable.

**RouteStepCompletedPage**

Page intermédiaire entre deux étapes du trajet.

Prévoir :

- Message de confirmation d'arrivée au point intermédiaire.
- Récapitulatif de l'étape terminée.
- Présentation de l'étape suivante.
- Bouton « Lancer la suite de l'itinéraire ».

Cette page doit également être réutilisable.

**RouteCompletedPage**

- Confirmation d'arrivée à la destination finale.
- Récapitulatif du trajet.
- Accès à l'évaluation de l'accompagnement.
- Retour à l'accueil.

### Évaluation de l'accompagnement

**RouteReviewPage**

- Sélection de l'accompagnateur à évaluer.
- Système de notation.
- Commentaire facultatif.
- Validation de l'évaluation.
- Possibilité de passer cette étape.
- Accès au signalement d'un comportement inapproprié.

### Signalements

**ReportPage**

- Sélection du type de signalement.
- Localisation du signalement.
- Saisie d'un commentaire.
- Bouton de validation.

**ReportSuccessModal**

- Confirmation de la prise en compte du signalement.
- Fermeture de la fenêtre.
- Retour à la carte.

### Contacts de confiance

**TrustedContactMessagePage**

- Sélection du ou des contacts de confiance.
- Prévisualisation du message.
- Personnalisation du message.
- Bouton d'envoi.
- Confirmation d'envoi.

**TrustedContactsPage**

- Liste des contacts de confiance.
- Ajout d'un contact.
- Modification d'un contact.
- Suppression d'un contact.

### Compte utilisateur

**AccountPage**

- Informations personnelles.
- Photo de profil.
- Statut de vérification de l'identité.
- Points communautaires.
- Statistiques personnelles.
- Préférences d'accompagnement.
- Accès aux paramètres.

**SettingsPage**

- Préférences utilisateur.
- Confidentialité.
- Notifications.
- Gestion du compte.
- Déconnexion.
- Suppression du compte.

### Notifications et historiques

**NotificationsPage**

- Liste des notifications.
- Notifications lues et non lues.
- Demandes d'accompagnement.
- Confirmations de trajet.
- Informations relatives aux signalements.

**RouteHistoryPage**

- Historique des trajets réalisés.
- Trajets programmés.
- Trajets annulés.
- Accès aux détails d'un trajet.

**ReportHistoryPage**

- Historique des signalements personnels.
- Type de signalement.
- Date du signalement.
- Statut du signalement.

## 3. Composants partagés à générer

Créer des composants réutilisables afin d'éviter la duplication de code entre les pages.

### Navigation

- AppHeaderComponent
- BottomNavigationComponent
- BurgerMenuComponent
- BackButtonComponent

### Cartographie

- MapComponent
- MapMarkerComponent
- MapFiltersComponent
- MapLocationButtonComponent
- RouteMapComponent

### Recherche

- AddressInputComponent
- RouteSearchBarComponent
- FavoriteDestinationComponent
- RoutePreferencesComponent
- DistanceSelectorComponent
- DateTimeSelectorComponent

### Accompagnement

- CompanionCardComponent
- GroupCardComponent
- RouteResultCardComponent
- RouteCompatibilityComponent
- VerifiedIdentityBadgeComponent
- CommunityPointsComponent

### Navigation de trajet

- NavigationInstructionsComponent
- RouteProgressComponent
- RouteStepIndicatorComponent
- RouteSummaryComponent
- ParticipantListComponent

### Sécurité et signalements

- EmergencyButtonComponent
- ReportTypeSelectorComponent
- ReportFormComponent
- TrustedContactCardComponent
- TrustedContactSelectorComponent

### Évaluation

- RatingComponent
- ReviewCardComponent
- ReviewFormComponent

### Interface générique

- ButtonComponent
- InputComponent
- TextareaComponent
- SelectComponent
- ModalComponent
- BottomSheetComponent
- LoadingComponent
- EmptyStateComponent
- NotificationCardComponent
- ConfirmationDialogComponent

Privilégier les composants natifs Ionic lorsqu'ils répondent déjà au besoin. Ne pas créer de wrappers génériques inutiles.

## 4. Architecture frontend

Respecter une architecture feature-first.

```text
src/app/
├── core/
├── layouts/
│   ├── auth-layout/
│   ├── main-layout/
│   └── navigation-layout/
├── features/
│   ├── auth/
│   │   └── pages/
│   ├── home/
│   │   └── pages/
│   ├── routes/
│   │   ├── pages/
│   │   └── components/
│   ├── navigation/
│   │   ├── pages/
│   │   └── components/
│   ├── reports/
│   │   ├── pages/
│   │   └── components/
│   ├── reviews/
│   │   ├── pages/
│   │   └── components/
│   ├── trusted-contacts/
│   │   ├── pages/
│   │   └── components/
│   ├── account/
│   │   └── pages/
│   ├── notifications/
│   │   └── pages/
│   └── history/
│       └── pages/
├── shared/
│   └── components/
├── app.component.ts
└── app.routes.ts
```

Adapter cette structure à l'architecture déjà existante sans recréer inutilement le projet.

Les composants spécifiques à une fonctionnalité doivent rester dans leur feature. Seuls les composants réellement transversaux doivent être placés dans shared.

## 5. Routing Angular

Configurer le lazy loading des pages.

Préparer les routes suivantes :

```text
/splash
/login
/register
/identity-verification
/forgot-password

/home

/routes/search
/routes/results
/routes/details/:id
/routes/companion/:id
/routes/confirmation/:id

/navigation/:id
/navigation/:id/step-completed
/navigation/:id/completed

/reviews/:routeId

/reports/create

/trusted-contacts
/trusted-contacts/message

/account
/settings

/notifications
/history/routes
/history/reports
```

Prévoir les différents layouts :

- Layout d'authentification sans navigation principale.
- Layout principal avec navigation et menu burger.
- Layout de navigation immersive sans éléments superflus.

Ne pas implémenter les guards d'authentification et de vérification d'identité pour le moment.

## 6. Menu burger

Prévoir les entrées suivantes :

- Notifications.
- Historique des trajets.
- Historique des signalements.
- Contacts de confiance.
- Paramètres.
- Aide et assistance.
- Déconnexion.

## 7. Restrictions impératives

- Ne pas développer la logique métier.
- Ne pas implémenter l'algorithme de matching.
- Ne pas intégrer Mapbox ou une autre API cartographique.
- Ne pas implémenter la géolocalisation.
- Ne pas intégrer de prestataire PVID.
- Ne pas implémenter l'authentification.
- Ne pas créer de modèles métier.
- Ne pas créer de données fictives.
- Ne pas développer de messagerie.
- Ne pas implémenter les notifications temps réel.
- Ne pas implémenter de système de notation.
- Ne pas implémenter l'envoi de SMS.
- Ne pas modifier le backend.
- Ne pas installer de nouvelles dépendances sans nécessité.
- Ne pas créer de design system personnalisé.
- Ne définir aucune couleur, police ou identité graphique.
- Ne pas ajouter de styles inline.

Chaque composant doit disposer de ses fichiers TypeScript, HTML et SCSS séparés, avec un contenu minimal permettant d'identifier le composant et de vérifier son affichage.

## 8. Résultat attendu

À la fin de la tâche :

- Toutes les pages du MVP sont générées.
- Les composants réutilisables sont générés.
- Les layouts sont initialisés.
- Le routing est fonctionnel.
- Le lazy loading est configuré.
- Le projet compile sans erreur.
- Aucun développement métier n'a été commencé.

Fournir un récapitulatif des pages, composants et routes créés, ainsi que l'arborescence finale.

S'arrêter après la génération du squelette frontend.
