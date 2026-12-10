# Finalisation MVP — Implementation Plan

> Utiliser superpowers:subagent-driven-development pour les unités indépendantes, relecture ciblée et intégration continue.

**Goal:** parcours accompagné complet, persistant et synchronisé dans la démonstration locale, DA conservée.
**Architecture:** Angular standalone existant ; NestJS source de vérité des sessions ; PostgreSQL démo isolé ; Socket.IO notifie les clients qui récupèrent une vue autorisée. Un moteur de navigation pour les trois portions réutilise le calcul IGN et MapLibre existants.
**Spec:** `docs/mvp/brief.md`. Contrat : `docs/mvp/contract.md`.

## État initial vérifié

Angular 4200 et backend 3000 répondent ; test backend existant passé. Aucun dépôt Git dans ce dossier : aucune branche ni changement utilisateur à réinitialiser. Cartographie réelle, géolocalisation, itinéraire piéton, préférences et résultats de démonstration présents. Pages compte, signalements, navigation et post-trajet essentiellement squelettes. Socket.IO installé backend mais aucun gateway métier. Base/PostGIS/Redis configurés Docker. Auth actuellement uniquement formulaire local fictif.

## Contraintes

Conserver splash/login et DA violette, route search et calcul existants. Pas de déploiement, push, chat complet, paiement, nouvelle identité graphique. Pas d’envoi SMS automatique. Demo hors production ; pas de fausse identité vérifiée. Aucune destination privée d’autrui exposée.

## Tâches

- [x] 1. Contrat, styles mutualisés et client API/session/reconnexion, intégration login et menu (contrôleur).
- [x] 2. Backend sessions, permissions, persistance, temps réel, signalements, avis, demandes de contact, contacts et notifications ; tests de deux utilisateurs (agent backend).
- [x] 3. Sélection/confirmation, navigation par états, progression démo/GPS, confirmations et fin ; tracés néon et guidage commun (agent navigation).
- [x] 4. Signalements, compte, contacts, historique, notifications, avis/contact et SMS préparés ; intégration des routes existantes (agent pages).
- [x] 5. Parcours navigateur deux sessions, contrôle mobile, API tests, builds/lint, corrections et documentation de démo (contrôleur + relecture).

## Interfaces communes et vérification

| Tâches | Interface partagée            | Décision                                                            |
| ------ | ----------------------------- | ------------------------------------------------------------------- |
| 1–2    | API et cookie                 | Contrat commun, pas de token dans localStorage                      |
| 1–3–4  | Client API et classes SCSS    | Contrôleur seul propriétaire de ces fichiers                        |
| 2–3    | Journey et actions            | Backend valide chaque transition et fournit myBefore/myAfter        |
| 2–4    | Notifications, rapports, avis | Persistance serveur, actions explicites, rechargement sur événement |
| 3–4    | URLs signalement/fin/avis     | Routes existantes réutilisées, retour navigation conservé           |

Relecture : destinations privées, profils démo isolés, confirmations manuelles, indépendance de fin solo, doublons/reconnexion, erreurs et permissions refusées. Tests couvrent les transitions non autorisées, refus, annulation et reprise ; UI sans action silencieuse.

Ruling : l’authentification de production n’existe pas et n’est pas un fournisseur configuré ; le MVP sera connecté entre profils de démonstration explicitement identifiés. Le backend refuse ce mode en production. Cela permet une vraie synchronisation locale sans prétendre fournir des comptes vérifiés.
