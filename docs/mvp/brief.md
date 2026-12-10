# TAKEMESAFE — Finalisation complète du MVP, parcours utilisateur, navigation synchronisée et refonte graphique

## 1. Contexte et objectif de la mission

Le projet TakeMeSafe est une application de sécurisation des déplacements permettant aux utilisateurs de trouver des personnes effectuant des itinéraires compatibles avec le leur, afin de réaliser une partie de leur trajet ensemble.

Le projet existe déjà et une partie des fonctionnalités, des composants et de l'identité graphique a été développée.

L'objectif de cette mission est de finaliser intégralement le MVP, de rendre le parcours utilisateur cohérent et fonctionnel de bout en bout, et d'harmoniser graphiquement l'ensemble de l'application.

Tu dois intervenir directement dans le projet existant, en conservant son architecture, ses conventions de développement et les fonctionnalités déjà opérationnelles.

Il ne s'agit pas de produire un plan de développement, des suggestions ou de simples maquettes. Il faut réellement implémenter, intégrer, tester et finaliser les fonctionnalités décrites ci-dessous.

Effectuer l'ensemble de cette mission en autonomie, sans demander de validation intermédiaire pour les décisions techniques non bloquantes.

---

## 2. Analyse préalable obligatoire

Avant toute modification :

- Analyser l'intégralité de l'architecture existante.
- Identifier les pages, composants, services, repositories, controllers, interfaces, modèles et routes déjà présents.
- Identifier les fonctionnalités terminées, partiellement développées ou manquantes.
- Analyser les dépendances installées.
- Analyser les variables SCSS, mixins et styles globaux.
- Identifier les mécanismes existants de gestion des états et de communication entre composants.
- Identifier les services cartographiques et de calcul d'itinéraires actuellement utilisés.
- Identifier les possibilités existantes de communication temps réel.
- Vérifier le fonctionnement actuel du frontend et du backend.
- Vérifier les modifications Git existantes et ne pas écraser le travail en cours.

Ne pas recréer les fonctionnalités déjà présentes si elles sont réutilisables.

Ne pas modifier inutilement la stack technique existante.

### Pages de référence graphique

Les pages suivantes constituent les références principales de la direction artistique :

- http://localhost:4200/splash
- http://localhost:4200/login
- http://localhost:4200/routes/search

Les pages splash et login sont considérées comme les références graphiques validées.

La page de recherche d'itinéraire constitue également une référence pour la structure des interfaces, les composants et les effets visuels.

Si le serveur est disponible, consulter directement ces pages dans le navigateur. Dans tous les cas, analyser leur code source, leurs templates et leurs feuilles de styles.

Ne pas remplacer cette direction artistique par une nouvelle proposition graphique.

---

## 3. Refonte graphique globale

Appliquer une identité graphique homogène à l'intégralité de l'application, y compris les pages déjà développées.

### Direction artistique

L'application doit conserver une ambiance :

- Nocturne.
- Urbaine.
- Moderne.
- Immersive.
- Légèrement futuriste.
- Inspirée des néons urbains.
- Inspirée du Liquid Glass.
- Élégante et rassurante.
- Adaptée à une population étudiante et jeune adulte.

L'application ne doit pas ressembler à un outil institutionnel de prévention, mais à une véritable application de mobilité moderne.

### Éléments visuels

Réutiliser les couleurs, dégradés, typographies et effets présents dans les pages de référence.

Généraliser :

- Les fonds violets profonds.
- Les dégradés existants.
- Les nuances rosées.
- Les accents turquoise et néon lorsque cela est pertinent.
- Les boutons arrondis.
- Les surfaces translucides.
- Les effets de profondeur.
- Les reflets lumineux asymétriques.
- Les ombres internes.
- Les effets Liquid Glass.
- Les transitions fluides.
- Les animations légères.
- Les cartes et conteneurs arrondis.
- La navigation flottante.

Ne pas utiliser les styles Ionic par défaut lorsqu'ils ne correspondent pas à la direction artistique existante.

### Design system

Centraliser et mutualiser les styles dans les fichiers SCSS existants ou dans des fichiers partagés lorsque cela est nécessaire.

Prévoir des styles réutilisables pour :

- Les boutons primaires et secondaires.
- Les boutons d'urgence.
- Les boutons flottants.
- Les champs de formulaire.
- Les cartes de résultats.
- Les cartes de profils.
- Les badges.
- Les modales.
- Les bottom sheets.
- Les notifications.
- Les barres de progression.
- Les sélecteurs.
- Les états actifs et inactifs.
- Les états de chargement.
- Les états d'erreur.
- Les écrans de confirmation.
- Les états vides.

Réutiliser les variables SCSS et CSS existantes.

Éviter la duplication de styles et les valeurs codées en dur dans les composants.

### Expérience mobile

L'application doit être conçue en mobile first.

Prendre en compte :

- Les safe areas iOS et Android.
- Les différentes tailles d'écran.
- L'utilisation à une seule main.
- L'accessibilité des boutons principaux.
- Les zones tactiles suffisamment grandes.
- La lisibilité en environnement nocturne.
- Le contraste des textes.
- La gestion du clavier.
- Les écrans scrollables.
- Les performances des effets graphiques.
- Les préférences de réduction des animations.

Les effets Liquid Glass ne doivent jamais compromettre la lisibilité des informations importantes.

---

## 4. Parcours utilisateur global

Le parcours principal à finaliser est le suivant :

1. Animation du logo.
2. Connexion à l'application.
3. Accueil avec cartographie.
4. Recherche d'itinéraire.
5. Sélection des préférences d'accompagnement.
6. Recherche des personnes ou groupes compatibles.
7. Affichage des résultats.
8. Consultation des détails d'un itinéraire.
9. Envoi d'une demande d'accompagnement.
10. Acceptation de la demande par les participants concernés.
11. Navigation individuelle jusqu'au point de rencontre.
12. Confirmation mutuelle de présence.
13. Lancement synchronisé de l'itinéraire collectif.
14. Navigation accompagnée.
15. Arrivée au point de séparation.
16. Lancement de l'itinéraire individuel final.
17. Confirmation d'arrivée à destination.
18. Évaluation facultative de l'accompagnement.
19. Possibilité facultative de reprendre contact avec l'accompagnateur.
20. Envoi facultatif d'un message aux contacts de confiance.
21. Retour à l'accueil.

Toutes ces étapes doivent être reliées entre elles.

Aucun bouton appartenant au parcours principal ne doit rester sans action.

---

## 5. Sélection et confirmation d'un accompagnement

Finaliser la fonctionnalité de sélection d'un itinéraire compatible depuis les résultats de recherche.

Lorsqu'un utilisateur consulte un résultat, afficher :

- Le prénom de l'accompagnateur.
- Sa photo de profil.
- Son âge.
- Son statut d'identité vérifiée.
- Ses points communautaires.
- Le nombre d'accompagnements réalisés.
- Le pourcentage de trajet partagé.
- La distance parcourue ensemble.
- Le temps estimé avant la rencontre.
- Le point de rencontre.
- Le point de séparation.
- Une visualisation de l'itinéraire.
- Les différentes portions individuelles et collectives.

Pour les groupes, afficher les participants et leurs informations publiques pertinentes.

Ne pas exposer les adresses personnelles exactes des autres utilisateurs.

Ajouter un bouton permettant de rejoindre ou de demander à rejoindre le trajet.

### Gestion de la demande

Prévoir les états suivants :

- Demande envoyée.
- En attente de confirmation.
- Demande acceptée.
- Demande refusée.
- Demande annulée.
- Demande expirée.

La personne destinataire doit recevoir une notification lui permettant d'accepter ou de refuser la demande.

En cas de groupe, appliquer les règles d'acceptation des participants prévues par le projet ou, en leur absence, demander leur accord avant d'intégrer un nouveau participant.

Lorsque la demande est acceptée, les utilisateurs concernés doivent pouvoir accéder au trajet confirmé.

Prévoir un fonctionnement temps réel lorsque l'infrastructure existante le permet.

---

## 6. Architecture du système de navigation

Le trajet communautaire est composé de trois portions principales :

### Étape 1 — Navigation individuelle vers le point de rencontre

L'utilisateur rejoint seul le point de rencontre convenu.

### Étape 2 — Navigation collective

Les utilisateurs effectuent ensemble la portion commune de leur itinéraire.

### Étape 3 — Navigation individuelle finale

Après séparation, chaque utilisateur rejoint individuellement sa destination.

Ne pas créer trois moteurs de navigation indépendants.

Créer ou réutiliser un seul système de navigation capable de gérer différents états et différentes portions d'itinéraire.

Prévoir une machine à états explicite permettant de gérer :

- L'attente de confirmation.
- Le trajet vers le point de rencontre.
- L'arrivée au point de rencontre.
- L'attente des autres participants.
- La confirmation mutuelle de présence.
- Le trajet collectif.
- L'arrivée au point de séparation.
- Le trajet individuel final.
- L'arrivée à destination.
- L'annulation.
- L'interruption.
- La reprise après une perte de connexion.

Adapter les noms des états aux conventions existantes du projet.

Prévoir le cas où une portion individuelle est inexistante et doit être ignorée.

L'état du trajet doit pouvoir être restauré après un rafraîchissement de la page ou une réouverture de l'application.

Le backend doit être la source de vérité pour les états partagés entre plusieurs utilisateurs.

---

## 7. Première étape : rejoindre le point de rencontre

Après acceptation de la demande d'accompagnement, permettre à chaque utilisateur de lancer son itinéraire individuel vers le point de rencontre.

### Interface de navigation

Afficher :

- La carte en plein écran.
- L'itinéraire à suivre.
- La position actuelle.
- La destination intermédiaire.
- Les instructions de navigation.
- La prochaine action à réaliser.
- La distance restante.
- Le temps restant.
- Un indicateur d'étape du trajet.
- Un bouton de signalement.
- Un bouton de sécurité.
- Un bouton de recentrage GPS.

### Informations sur l'accompagnateur

Pendant la navigation, afficher une pastille flottante contenant :

- La photo de profil de l'accompagnateur.
- Son prénom.
- Son temps restant avant d'arriver au point de rencontre.
- Son statut actuel.

Exemples de statuts :

- En préparation.
- En route.
- Arrive dans 3 minutes.
- Au point de rencontre.
- En attente.

Le temps restant doit être actualisé dynamiquement lorsque les informations nécessaires sont disponibles.

Pour un groupe, afficher plusieurs avatars superposés et un indicateur du nombre de participants déjà arrivés.

Ne pas afficher la localisation précise en temps réel d'un participant avant son accord. Privilégier l'affichage du statut et du temps estimé.

### Gestion des incidents

Prévoir :

- Un retard.
- Une annulation.
- Une perte de connexion.
- Une modification du point de rencontre nécessitant l'accord des participants.
- Une absence au rendez-vous.
- La possibilité de poursuivre seul.

---

## 8. Arrivée au point de rencontre

Lorsque l'utilisateur arrive au point de rencontre, afficher un écran intermédiaire dédié.

### Contenu

- Une animation de confirmation.
- Le message « Tu es arrivé au point de rencontre ! ».
- La photo et le prénom de l'accompagnateur.
- Le statut des autres participants.
- Le nombre de personnes présentes.
- Une indication permettant de savoir si les autres participants sont encore en route.

### Confirmation mutuelle

Ajouter un bouton :

« Confirmer la présence de mon accompagnateur »

La présence physique doit être confirmée volontairement par les utilisateurs.

Ne pas considérer la proximité GPS seule comme une preuve suffisante de présence.

Lorsque tous les participants nécessaires ont confirmé leur présence, rendre disponible le lancement du trajet collectif.

Afficher clairement les états d'attente et permettre de signaler un problème ou d'annuler la rencontre.

---

## 9. Lancement synchronisé de l'itinéraire collectif

Une fois les présences confirmées, afficher un bouton :

« Lancer le trajet ensemble »

Lorsque le lancement est validé, le trajet collectif doit démarrer sur les appareils des participants concernés de manière synchronisée.

### Synchronisation technique

Utiliser les mécanismes temps réel présents dans le projet ou mettre en place une communication temps réel compatible avec l'architecture existante.

Synchroniser :

- L'identifiant de la session de trajet.
- Les participants.
- L'état courant.
- La portion de trajet collective.
- L'heure de lancement.
- Les confirmations de présence.
- Les arrivées aux étapes.
- Les modifications validées.
- Les interruptions.
- La fin de la portion collective.

Le serveur doit être la source de vérité.

Ne pas gérer la synchronisation uniquement à travers des états locaux du frontend.

Prévoir des événements idempotents afin d'éviter les doubles transitions, doubles confirmations ou doubles lancements.

Vérifier côté backend que les utilisateurs sont autorisés à accéder à la session de trajet.

Prévoir un mécanisme de reconnexion et de récupération de l'état courant.

---

## 10. Navigation collective

Pendant le trajet accompagné, afficher :

- La carte.
- L'itinéraire collectif.
- La progression du trajet.
- Les instructions de guidage.
- La distance restante jusqu'au point de séparation.
- Le temps restant.
- Les avatars des participants.
- Les actions de sécurité.
- L'accès aux signalements.

Afficher clairement que l'utilisateur est actuellement accompagné.

Exemples de messages :

- « Tu es accompagné par Alice »
- « Vous êtes 3 sur ce trajet »
- « Encore 1,2 km ensemble »

Prévoir la possibilité de quitter l'accompagnement à tout moment.

Aucun utilisateur ne doit pouvoir imposer la poursuite d'un trajet à un autre participant.

En cas de départ anticipé d'un participant, recalculer ou actualiser la portion individuelle concernée lorsque cela est possible.

Le système doit rester utilisable en mode individuel si l'accompagnement est interrompu.

---

## 11. Refonte graphique de la cartographie et des itinéraires

La cartographie est au cœur de l'expérience TakeMeSafe.

Elle doit être graphiquement intégrée à la direction artistique globale.

### Style cartographique

Privilégier une carte nocturne avec :

- Un fond sombre.
- Des nuances violettes.
- Des routes lisibles.
- Des bâtiments et éléments géographiques discrets.
- Un contraste suffisant.
- Une hiérarchie visuelle adaptée à la navigation.

Conserver le fournisseur cartographique existant.

Ne pas migrer vers un autre fournisseur sans nécessité technique réelle.

### Effet néon sur les itinéraires

Créer un véritable effet lumineux sur les tracés.

L'effet doit être réalisé directement dans le moteur cartographique lorsque celui-ci le permet.

Utiliser plusieurs couches superposées :

- Une couche externe large et translucide.
- Une couche intermédiaire lumineuse.
- Une ligne centrale plus fine et nette.

Créer un effet de halo autour de la ligne principale sans compromettre la lisibilité de la carte.

Adapter les couleurs aux variables du design system existant.

Distinguer visuellement :

- Les portions individuelles.
- La portion collective.
- Les portions déjà parcourues.
- Les portions restantes.
- Les portions à venir.

Utiliser également des différences de style ou d'épaisseur afin de ne pas reposer uniquement sur les couleurs.

Les itinéraires non actifs doivent être plus discrets que l'itinéraire actuellement suivi.

### Marqueurs cartographiques

Harmoniser les marqueurs pour :

- La position actuelle.
- Le point de rencontre.
- Le point de séparation.
- La destination finale.
- Les Safe Places.
- Les lieux favoris.
- Les signalements.

Conserver une distinction visuelle claire entre les différentes catégories.

Ne pas présenter une zone sans signalement comme une zone garantie sans danger.

---

## 12. Guidage visuel, vocal et notifications de navigation

Implémenter un système de guidage cohérent sur trois canaux complémentaires.

### Canal 1 — Instructions dans l'application

Afficher un composant flottant de navigation contenant :

- L'icône de la prochaine manœuvre.
- La distance avant la prochaine manœuvre.
- L'instruction principale.
- Le nom de la rue lorsque disponible.
- La prochaine instruction si nécessaire.

Exemples :

- « Dans 200 mètres, tourne à droite »
- « Continue tout droit pendant 350 mètres »
- « Tourne à gauche »
- « Tu arrives au point de rencontre »

Afficher également le temps et la distance restants.

Respecter la direction artistique Liquid Glass pour les conteneurs de navigation.

### Canal 2 — Guidage vocal

Ajouter un système de synthèse vocale permettant de lire automatiquement les instructions.

Prévoir :

- Une voix française.
- Une activation et une désactivation.
- Un bouton de contrôle du son.
- La lecture des instructions importantes.
- L'annonce des changements d'étape.
- L'annonce de l'arrivée.
- L'interruption des anciennes instructions lorsqu'une nouvelle instruction devient prioritaire.
- La gestion des erreurs de synthèse vocale.
- La gestion des permissions et restrictions propres aux plateformes.

Ne pas répéter continuellement la même instruction.

Déclencher les annonces à des distances cohérentes avec la navigation piétonne.

Utiliser les capacités natives de la plateforme lorsque cela est possible et prévoir une alternative compatible avec le navigateur pour la version de démonstration.

### Canal 3 — Notifications

Afficher des notifications de navigation lorsque cela est pertinent, notamment :

- Prochaine manœuvre.
- Arrivée prochaine au point de rencontre.
- Arrivée de l'accompagnateur.
- Demande de confirmation.
- Démarrage du trajet collectif.
- Fin du trajet collectif.
- Arrivée à destination.

Utiliser les notifications natives lorsque la plateforme et les permissions le permettent.

Éviter de multiplier les notifications pour une même instruction.

Ne pas présenter les notifications ou le guidage vocal en arrière-plan comme opérationnels si les limitations de la plateforme empêchent leur fonctionnement.

Les trois canaux doivent utiliser une source commune d'instructions et un mécanisme partagé de déduplication.

---

## 13. Signalements

Finaliser entièrement le parcours de signalement.

Cette fonctionnalité doit être accessible depuis la carte principale et pendant toutes les étapes de navigation.

### Écran de création

Créer une interface permettant de :

- Choisir une catégorie de signalement.
- Renseigner un commentaire facultatif.
- Confirmer ou ajuster la localisation du signalement.
- Valider le signalement.

Réutiliser les catégories existantes si elles sont déjà définies.

À défaut, prévoir des catégories extensibles telles que :

- Harcèlement.
- Agression.
- Comportement inquiétant.
- Manque d'éclairage.
- Passage inaccessible.
- Incident sur la voie publique.
- Autre situation.

Ne pas rendre publiques les informations permettant d'identifier une victime ou une personne mise en cause.

### Confirmation

Après validation effective du signalement, afficher une modale reprenant le design system.

Exemple :

« Merci pour ta contribution. Ton signalement a bien été enregistré. »

Si une modération est nécessaire, préciser qu'il est en attente de validation.

Ne pas afficher une confirmation de succès si l'enregistrement a échoué.

Après fermeture de la modale :

- Retourner à la carte si le signalement a été créé depuis l'accueil.
- Reprendre la navigation en cours si le signalement a été créé pendant un trajet.

Le signalement ne doit jamais provoquer la perte de la session de navigation.

Ajouter le signalement à l'historique personnel.

---

## 14. Fin du trajet collectif

Lorsque les utilisateurs atteignent le point de séparation, afficher un écran intermédiaire.

### Contenu

- Une animation de validation.
- Un message « Ton trajet accompagné est terminé ! ».
- Les photos et prénoms des accompagnateurs.
- La distance parcourue ensemble.
- La durée de l'accompagnement.
- Le pourcentage du trajet effectué ensemble.
- La distance restante jusqu'à la destination personnelle.
- Le temps estimé restant.

Afficher un bouton principal :

« Lancer la suite de mon itinéraire »

Ce bouton déclenche la dernière portion individuelle.

Les participants peuvent avoir des destinations et des horaires de séparation différents.

La fin de la portion collective d'un utilisateur ne doit pas interrompre automatiquement le trajet des autres participants.

Ne pas communiquer les destinations privées des participants.

---

## 15. Dernière portion individuelle

Réutiliser le composant de navigation existant.

Afficher clairement que l'utilisateur termine désormais son trajet en autonomie.

Conserver :

- Le guidage vocal.
- Le guidage visuel.
- Les notifications de navigation.
- Les signalements.
- Les actions de sécurité.
- La distance restante.
- Le temps restant.
- Le tracé néon.

Le système doit pouvoir recalculer l'itinéraire en cas de déviation si le service cartographique utilisé le permet.

---

## 16. Arrivée à destination

Lorsque l'utilisateur arrive à destination, afficher un véritable écran de fin de parcours, graphiquement travaillé.

### Direction artistique

L'écran doit transmettre :

- Le soulagement.
- La satisfaction.
- La fin de l'accompagnement.
- Un sentiment positif.
- La réussite du parcours.

Réutiliser les animations, halos et effets lumineux de la direction artistique.

### Contenu

Afficher :

« Tu es bien arrivé à destination ! »

Puis un récapitulatif :

- Distance totale parcourue.
- Durée totale du trajet.
- Distance parcourue avec les accompagnateurs.
- Pourcentage du trajet effectué ensemble.
- Participants rencontrés.

Proposer ensuite :

« Souhaites-tu noter ton accompagnement ou reprendre contact avec [prénom] ? »

Afficher deux actions :

- Oui.
- Non, passer cette étape.

L'utilisateur doit pouvoir ignorer cette étape sans bloquer la fin de son trajet.

La confirmation GPS d'arrivée ne doit pas être présentée comme une garantie de sécurité physique.

Permettre une confirmation manuelle lorsque la localisation est imprécise.

---

## 17. Évaluation de l'accompagnement

Créer ou finaliser l'écran d'évaluation.

Afficher :

- La photo de profil.
- Le prénom.
- Le nombre d'étoiles sélectionnables.
- Un commentaire facultatif.
- Un bouton de validation.
- Un bouton permettant de passer l'étape.

Pour les groupes, permettre d'évaluer séparément les participants.

Distinguer l'évaluation classique d'un signalement de comportement inapproprié.

Un avis négatif ne doit pas automatiquement être considéré comme un signalement d'agression.

Enregistrer les évaluations réellement envoyées et empêcher les évaluations multiples injustifiées pour un même accompagnement.

Ne pas utiliser les points communautaires comme une garantie de sécurité personnelle.

---

## 18. Reprendre contact avec un accompagnateur

Après l'accompagnement, permettre facultativement à l'utilisateur de reprendre contact avec la personne rencontrée.

La messagerie instantanée complète ne fait pas partie du MVP.

Implémenter uniquement un mécanisme léger de demande de contact ou d'envoi d'un message unique après le trajet.

Prévoir :

- Un champ de message.
- Un bouton d'envoi.
- Une notification destinée à l'autre utilisateur.
- Une confirmation d'envoi.
- La possibilité d'ignorer cette étape.
- La possibilité de refuser une demande de contact.
- La prise en compte des blocages entre utilisateurs.

Ne pas développer de système complet de conversations, de chat temps réel ou de gestion de pièces jointes.

Ne pas communiquer automatiquement le numéro de téléphone ou les coordonnées personnelles des participants.

Cette fonctionnalité doit rester facultative et respecter le consentement des deux personnes.

---

## 19. Contacts de confiance — Message de confirmation d'arrivée

Après l'évaluation ou lorsque l'utilisateur choisit de passer cette étape, afficher l'écran permettant d'informer ses contacts de confiance.

### Objectif

Permettre à l'utilisateur de prévenir rapidement ses proches qu'il est arrivé à destination.

### Interface

Afficher :

- Le titre « Préviens tes proches ».
- La liste des contacts de confiance enregistrés.
- Une sélection individuelle ou multiple.
- La possibilité de sélectionner tous les contacts.
- Une prévisualisation du message.
- La possibilité de personnaliser le message.
- Un bouton d'envoi.
- Un bouton permettant de passer cette étape.

### Messages prédéfinis

Proposer plusieurs modèles :

« Je suis bien arrivé(e) à destination ! »

« Tout va bien, je suis rentré(e). »

« Mon trajet est terminé, je suis bien arrivé(e). »

Le message doit pouvoir être entièrement personnalisé.

Ajouter automatiquement une signature TakeMeSafe à la fin du message, avec une prévisualisation avant envoi.

Exemple :

Je suis bien arrivé(e) à destination, tout va bien !

— Envoyé avec TakeMeSafe

La signature doit être centralisée dans la configuration de l'application afin de pouvoir être modifiée facilement.

Si un domaine public officiel existe et est configuré, permettre l'ajout du lien vers TakeMeSafe.

Ne pas inventer d'URL publique.

Ne pas ajouter de localisation précise, d'adresse personnelle ou d'informations sur les accompagnateurs sans action explicite de l'utilisateur.

### Envoi technique

Réutiliser le fournisseur de SMS existant si celui-ci est configuré.

À défaut, prévoir l'ouverture du composeur SMS natif avec le message prérempli lorsque la plateforme le permet.

Ne pas simuler un envoi SMS réel si aucun fournisseur ou mécanisme compatible n'est disponible.

Distinguer clairement :

- Le message préparé.
- Le message transmis au fournisseur.
- Le message envoyé lorsque ce statut est disponible.
- L'échec d'envoi.

Ne pas envoyer automatiquement de SMS à l'insu de l'utilisateur.

Le bouton d'envoi doit nécessiter une action explicite.

Après confirmation ou passage de l'étape, retourner à la carte d'accueil.

---

## 20. Notifications

La messagerie complète est exclue du MVP, mais les notifications doivent être fonctionnelles.

Prévoir les notifications relatives :

- Aux demandes d'accompagnement.
- Aux acceptations.
- Aux refus.
- Aux annulations.
- Aux arrivées aux points de rencontre.
- Aux confirmations de présence.
- Aux lancements de trajets.
- Aux interruptions.
- Aux fins de trajets.
- Aux demandes de contact.
- Aux messages uniques après accompagnement.
- Aux signalements.
- Aux confirmations de fin de parcours.

Permettre :

- La consultation des notifications.
- La distinction entre notifications lues et non lues.
- Le marquage comme lu.
- La navigation vers l'écran concerné.
- L'acceptation ou le refus d'une demande lorsque cela est pertinent.

Les notifications doivent être persistées lorsque cela est nécessaire.

Ne pas afficher de notifications fictives en production.

---

## 21. Menu burger, historiques et compte

Finaliser le menu burger en respectant les fonctionnalités prévues pour le MVP.

Prévoir les entrées suivantes :

- Notifications.
- Historique des trajets.
- Historique des signalements.
- Contacts de confiance.
- Paramètres.
- Aide et assistance.
- Déconnexion.

### Historique des trajets

Afficher :

- Les trajets programmés.
- Les trajets en attente.
- Les trajets terminés.
- Les trajets annulés.
- Les accompagnateurs.
- Les dates.
- Les distances.
- Les statuts.
- L'accès aux détails.

### Historique des signalements

Afficher :

- Le type de signalement.
- La date.
- Le commentaire personnel.
- La localisation selon les règles de confidentialité.
- Le statut.
- L'accès aux détails.

### Compte utilisateur

Harmoniser la page de compte avec la direction artistique globale.

Afficher et gérer les fonctionnalités existantes relatives :

- Aux informations personnelles.
- À la photo de profil.
- Au statut d'identité vérifiée.
- Aux points communautaires.
- Aux statistiques.
- Aux préférences d'accompagnement.
- Aux destinations favorites.
- Aux contacts de confiance.
- Aux préférences de notifications.
- À la confidentialité.
- À la gestion du compte.

Ne pas ajouter de fonctionnalités commerciales ou administratives hors périmètre.

---

## 22. Architecture technique et qualité du code

Respecter strictement l'architecture existante.

Conserver la stack actuelle, notamment Angular, Ionic, Capacitor et le backend existant.

Privilégier :

- Des composants réutilisables.
- Des services spécialisés.
- Des interfaces TypeScript strictement typées.
- Une séparation claire entre l'interface et la logique métier.
- Une gestion centralisée de l'état des trajets.
- Une gestion cohérente des erreurs.
- Des repositories pour les accès aux données lorsque l'architecture le prévoit.
- Des opérations backend transactionnelles lorsque cela est nécessaire.
- La validation des données côté frontend et backend.
- La réutilisation des services cartographiques existants.

Ne pas dupliquer la logique des trois étapes de navigation.

Ne pas concentrer l'ensemble du parcours dans un composant monolithique.

Ne pas introduire de dépendances inutiles.

Ne pas modifier arbitrairement les versions des frameworks.

Ne pas introduire de secrets dans le code source.

Documenter les nouvelles variables d'environnement nécessaires dans les fichiers d'exemple existants.

---

## 23. Sécurité et confidentialité

TakeMeSafe est une application de sécurité personnelle. La confidentialité et la fiabilité sont prioritaires.

Vérifier notamment :

- Les autorisations d'accès aux sessions de trajet.
- L'authentification des requêtes.
- L'autorisation des transitions d'état.
- La validation des participants.
- La protection des informations personnelles.
- La confidentialité des destinations privées.
- La protection des données de géolocalisation.
- La minimisation des données échangées.
- La protection des événements temps réel.
- La gestion des utilisateurs bloqués.
- La prévention des actions non autorisées.
- La validation des messages et commentaires.

Ne jamais exposer directement les coordonnées GPS privées, les numéros de téléphone ou les adresses personnelles sans nécessité et autorisation.

Ne pas contourner les permissions de localisation ou de notifications.

Ne pas simuler une vérification d'identité réelle.

Le bouton d'urgence doit rester accessible sans donner une fausse impression de connexion aux services de secours.

Prévoir une solution de repli appropriée lorsque certaines fonctionnalités deviennent indisponibles.

---

## 24. Gestion des cas particuliers

Prévoir systématiquement les états suivants :

- Aucun accompagnateur disponible.
- Aucun itinéraire disponible.
- Demande refusée.
- Demande annulée.
- Accompagnateur en retard.
- Accompagnateur absent.
- Groupe indisponible.
- Géolocalisation indisponible.
- Permission GPS refusée.
- Permission de notification refusée.
- Perte de connexion.
- Erreur backend.
- Erreur cartographique.
- Déviation d'itinéraire.
- Interruption de l'accompagnement.
- Arrivée détectée de manière imprécise.
- Échec de signalement.
- Échec d'évaluation.
- Aucun contact de confiance enregistré.
- Échec d'envoi du message.
- Réouverture de l'application pendant un trajet.

Chaque état doit disposer d'un comportement et d'une interface adaptés.

Lorsque l'accompagnement n'est plus possible, permettre à l'utilisateur de poursuivre son itinéraire individuellement.

---

## 25. Mode démonstration du MVP

Le projet doit pouvoir être présenté devant un jury depuis son environnement local.

Si certains services externes, clés API, fournisseurs SMS ou infrastructures temps réel ne sont pas disponibles, prévoir un mode démonstration explicitement identifié et isolé de l'environnement de production.

Ce mode doit permettre de présenter le parcours complet, avec notamment :

- Une recherche d'accompagnement.
- Une demande acceptée par un accompagnateur de démonstration.
- Une progression simulée jusqu'au point de rencontre.
- Une confirmation mutuelle.
- Un lancement synchronisé simulé du trajet collectif.
- Une progression du trajet.
- Un signalement.
- Une fin de trajet collectif.
- Une dernière portion individuelle.
- Une confirmation d'arrivée.
- Une évaluation.
- Une demande de contact.
- La prévisualisation du message destiné aux contacts de confiance.

Le mode démonstration doit être activable par configuration et désactivé par défaut en production.

Ne jamais mélanger les données fictives avec les données réelles.

Ne jamais présenter une fonctionnalité simulée comme une fonctionnalité réellement connectée à un service externe.

---

## 26. Tests et validation finale

Après implémentation, vérifier l'intégralité du parcours.

### Tests fonctionnels

Tester :

- La connexion.
- L'accès à la carte.
- La recherche de trajet.
- L'affichage des résultats.
- La sélection d'un accompagnement.
- L'envoi et l'acceptation d'une demande.
- Le démarrage de la première étape.
- L'affichage du statut de l'accompagnateur.
- L'arrivée au point de rencontre.
- La confirmation mutuelle.
- Le lancement synchronisé.
- La navigation collective.
- Le signalement pendant la navigation.
- La reprise de navigation après signalement.
- La fin de la portion collective.
- Le démarrage de la dernière portion.
- L'arrivée finale.
- L'évaluation.
- La demande de contact.
- La préparation ou l'envoi du message aux contacts de confiance.
- Le retour à l'accueil.
- La mise à jour des historiques.

### Tests de synchronisation

Lorsque l'environnement le permet, tester avec deux sessions utilisateurs distinctes.

Vérifier que :

- Une demande est reçue par le bon utilisateur.
- Une acceptation est propagée.
- Les confirmations de présence sont synchronisées.
- Le trajet collectif démarre dans les deux sessions.
- Une reconnexion restaure l'état correct.
- Une action répétée ne provoque pas de transition dupliquée.
- Un utilisateur non autorisé ne peut pas modifier le trajet.
- Les portions individuelles finales sont indépendantes.

### Tests graphiques

Vérifier toutes les pages en affichage mobile.

Contrôler :

- La cohérence graphique.
- Les couleurs.
- Les effets Liquid Glass.
- Les dégradés.
- Les contrastes.
- Les effets néon de la cartographie.
- Les marges.
- Les alignements.
- Les tailles de texte.
- Les débordements.
- Les modales.
- Les animations.
- Les safe areas.

Vérifier également la compilation du frontend et du backend.

Exécuter les tests automatisés disponibles et corriger les erreurs introduites par les modifications.

Ne pas supprimer ou désactiver les tests uniquement pour obtenir une compilation réussie.

---

## 27. Restrictions de périmètre

Ne pas développer :

- Un back-office B2B ou B2G.
- Une interface destinée aux municipalités.
- Une messagerie instantanée complète.
- Un système de paiement supplémentaire.
- Des fonctionnalités commerciales non demandées.
- Un réseau social.
- Des fonctionnalités hors du MVP.

Ne pas recréer le projet.

Ne pas supprimer les fonctionnalités opérationnelles existantes.

Ne pas remplacer la direction artistique validée.

Ne pas modifier ou supprimer les données existantes sans nécessité et sans procédure de migration adaptée.

Ne pas effectuer de déploiement en production.

Ne pas pousser les modifications vers un dépôt distant sans autorisation.

---

## 28. Ordre de réalisation

Organiser le travail selon les dépendances suivantes :

1. Analyse du projet existant.
2. Harmonisation et mutualisation des styles.
3. Finalisation de la recherche et des résultats.
4. Sélection et confirmation des accompagnements.
5. Gestion des sessions et des états de navigation.
6. Synchronisation temps réel.
7. Navigation vers le point de rencontre.
8. Confirmation mutuelle de présence.
9. Navigation collective.
10. Effets néon et guidage multicanal.
11. Signalements.
12. Fin du trajet collectif.
13. Navigation individuelle finale.
14. Confirmation d'arrivée.
15. Évaluation et demande de contact.
16. Contacts de confiance.
17. Notifications et historiques.
18. Harmonisation graphique finale de toutes les pages.
19. Tests et corrections.

Ne pas s'arrêter après une étape intermédiaire pour demander une nouvelle instruction.

Si un service externe est inaccessible, continuer sur les autres fonctionnalités et documenter précisément le blocage.

---

## 29. Critères d'acceptation

La mission sera considérée comme terminée lorsque :

- Le parcours utilisateur principal est navigable de bout en bout.
- Toutes les pages nécessaires sont reliées entre elles.
- Les boutons principaux sont fonctionnels.
- Les états de navigation sont cohérents.
- Les trois portions d'itinéraire sont correctement gérées.
- La confirmation de présence est implémentée.
- La synchronisation est opérationnelle ou ses limites sont clairement identifiées et testables en démonstration.
- Le tracé cartographique possède un effet néon cohérent.
- Le guidage visuel est fonctionnel.
- Le guidage vocal fonctionne sur les plateformes compatibles.
- Les notifications sont fonctionnelles dans les limites des permissions et plateformes.
- Les signalements sont enregistrés.
- Les évaluations sont enregistrées.
- Les demandes de contact sont gérées.
- Les messages destinés aux contacts de confiance peuvent être préparés ou envoyés.
- Les historiques sont accessibles.
- L'intégralité de l'application respecte la direction artistique des pages de référence.
- Le frontend compile.
- Le backend compile.
- Aucun secret n'est exposé.
- Les fonctionnalités déjà opérationnelles sont préservées.

---

## 30. Livrable final

À la fin de la mission, fournir un récapitulatif synthétique contenant :

- Les fonctionnalités terminées.
- Les fonctionnalités testées.
- Les pages créées ou modifiées.
- Les composants mutualisés.
- Les services ajoutés ou modifiés.
- Les modifications backend.
- Les éventuelles migrations de base de données.
- Les nouvelles variables d'environnement.
- Les dépendances éventuellement ajoutées.
- Les commandes de démarrage.
- Les instructions permettant de lancer le mode démonstration.
- Les résultats des tests.
- Les limitations techniques restantes.
- Les services externes nécessitant une configuration réelle.

Ne pas déclarer une fonctionnalité terminée si elle n'a pas été implémentée ou vérifiée.

L'objectif final est d'obtenir une application TakeMeSafe cohérente, immersive, graphiquement aboutie et démontrable de bout en bout devant un jury.

Commencer immédiatement par l'analyse du projet existant, puis réaliser les modifications directement dans le code.
