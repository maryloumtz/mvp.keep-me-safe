# Écrans complémentaires — livraison et vérification

Implémentation dans les features `account`, `reports`, `reviews`, `notifications`, `history`, `trusted-contacts`. Aucun changement de dépendance ni nouveau moteur de navigation.

## Écrans reliés

- `/reports/create` : catégories, commentaire privé facultatif, sélecteur d’adresse existant ou GPS demandé explicitement, confirmation du lieu, enregistrement serveur idempotent, confirmation effective et retour `/home` ou `/navigation/:id` via `returnTo` filtré. Accepte aussi `lat` / `lng` validés. La génération de requête GPS invalide les réponses après départ, nouvelle recherche ou sélection manuelle.
- `/history/reports` : historique personnel et détails repliables avec coordonnées privées et statut.
- `/history/routes` : filtres, statuts, accompagnateurs, dates, distance/durée partagées, accès au trajet et à l’avis.
- `/notifications` : lues/non lues, marquage serveur, demandes d’accompagnement et de contact avec acceptation/refus, blocage et navigation vers le trajet.
- `/reviews/:routeId` : un avis par participant, étoiles, commentaire facultatif, avis déjà envoyé affiché, demande unique de contact et statut de réponse. Nécessite une portion réellement partagée et l’arrivée personnelle. Le blocage/refus est respecté. Les deux étapes restent facultatives.
- `/trusted-contacts` : lecture, création, modification et retrait confirmé, numéros normalisés. Aucun envoi automatique.
- `/trusted-contacts/message?journey=:id` : sélection individuelle/multiple, trois modèles centralisés, personnalisation, signature `environment.smsSignature`, URL uniquement si `environment.publicAppUrl` configurée. Composeur `sms:` sur mobile compatible et copie du texte ailleurs. L’interface ne prétend jamais confirmer l’envoi.
- `/account` : profil fictif explicitement identifié, prénom public, préférences réutilisant le composant existant, favoris réutilisant le stockage existant, contacts, paramètres et changement de personnage de démonstration.
- `/settings` : préférences vocales et notifications, état et demande de permission navigateur explicite, limites du premier plan, confidentialité, gestion des blocages et déconnexion.
- `/help` : aide contextuelle, limites GPS/réseau/SMS/démonstration, distinction entre signalement et secours.

## Mutualisation et intégration

`SupportShellComponent` réutilise le paysage graphique existant et les classes globales `.mvp-*`. `_support-layout.scss` centralise l’espacement des boutons de ces pages. `SupportPage` recharge à l’entrée Ionic, limite les réactions temps réel aux pages actives, ignore les lectures périmées, ne recrée pas une session lors d’un événement de déconnexion et efface les brouillons privés en cas de changement d’identité.

Préférences : `me.preferences.companionship`, `voiceGuidance`, `notifications`. La voix partage la clé locale `keepmesafe.voice.enabled` avec le guidage. La page compte met également à jour `CompanionJourneyStore` après sauvegarde. Contacts modifiés via `PATCH /trusted-contacts/:id`, implémenté par le backend.

## Vérifications exécutées

- `cd frontend && npx ng build --configuration development` : succès, dernier passage 10 décembre 2026 à 09:46 UTC.
- `cd frontend && npx eslint src/app/features/account src/app/features/reports src/app/features/reviews src/app/features/notifications src/app/features/history src/app/features/trusted-contacts` : succès.
- `node --test frontend/src/app/features/account/data/support-helpers.test.mjs` : 3 tests réussis, retour interne autorisé, rejet de liens externes/traversées, validation des destinataires SMS et encodage, bornes GPS.
- Prettier appliqué aux fichiers concernés.
- Relecture croisée du contrat backend : limites du prénom (40), message de contact (500), commentaires (1000), PATCH des contacts et catégories françaises avec apostrophe alignés.

## Régression navigateur complémentaire

`node scripts/check-mvp-pages.mjs` : succès complet dans Chrome headless, profil isolé, données de démonstration locales. Le script teste :

- Recherche d’un lieu alors que catégorie et coordonnées sont déjà confirmées : aucun signalement envoyé avant le clic explicite de validation.
- Signalement effectivement persisté, confirmation et présence dans l’historique.
- Création d’un contact privé avec nom unique ; nettoyage dans `finally` même si une étape suivante échoue.
- Personnalisation et signature du message prévisualisé, sans ouvrir de composeur ni envoyer de SMS.
- Avis enregistré avec ses étoiles et son commentaire.
- Demande de contact persistée et visible dans les notifications d’Alice.
- Huit pages à 390 et 320 pixels : aucun débordement horizontal.
- Aucune exception JavaScript sur ces écrans.

Deux corrections issues de ce test : le formulaire externe du signalement est devenu une section avec validation explicite, pour éviter de recevoir le `submit` du sélecteur d’adresse ; les champs d’avis/contact déclarent aussi leur attribut HTML `name`, car le binding Angular `[name]` est capté par `NgModel` sans ajouter cet attribut au DOM. Le script remonte maintenant les exceptions de `Runtime.evaluate` au lieu de les ignorer.

Captures de confirmation du signalement, compte, avis/contact et message examinées visuellement : identité violette, cartes arrondies, lisibilité et navigation mobile cohérentes. Captures dans `/private/tmp/keepmesafe-mvp-*.png`.

## Limites de vérification

Le canal CUA était indisponible (« browser access host unavailable ») ; la vérification complémentaire utilise le script de test local Chrome headless. Les permissions natives, le composeur SMS réel et le fonctionnement en arrière-plan nécessitent une validation sur appareil compatible. Aucun SMS réel n’a été envoyé.
