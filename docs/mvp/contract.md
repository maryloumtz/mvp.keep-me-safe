# Contrat d’intégration MVP

API préfixée `/api/mvp`. Auth de démonstration explicite uniquement hors production : cookie opaque HttpOnly, SameSite strict ; aucune saisie du formulaire de connexion transmise. `POST /auth/demo {persona:'camille'|'alice'|'noah'|'lou'}` puis `GET /me`, `POST /auth/logout`. Le serveur refuse ces APIs si DEMO_MODE n’est pas true ou NODE_ENV est production. Profils publics fictifs fixes, aucune vérification réelle. Toutes les mutations vérifient l’utilisateur courant.

## Types publics

`Coordinate = {lng:number;lat:number}` ; `Path = {coordinates:[number,number][];distance:number;duration:number;destination:Coordinate}`.

`Profile = {id:string;name:string;age:number;avatar:string;verified:boolean;points:number;completed:number}`. Avatar local illustré ou initiales de repli, pas de fausse photo réelle. `Me = Profile & {demo:true;blockedIds:string[];preferences:Record<string,unknown>}`.

`Participant = {profile:Profile;accepted:boolean;arrived:boolean;confirmed:boolean;stage:'preparing'|'to_meeting'|'waiting'|'shared'|'separated'|'solo'|'arrived'|'left';etaSeconds:number|null;updatedAt:string}`. Aucun GPS individuel dans les vues partagées.

`Journey = {id:string;revision:number;ownerId:string;status:'pending'|'accepted'|'declined'|'cancelled'|'expired'|'shared'|'completed';participants:Participant[];meeting:Coordinate;separation:Coordinate;shared:Path;myBefore:Path|null;myAfter:Path|null;departureAt:string;createdAt:string;expiresAt:string;startedAt:string|null;meetingProposal: {point:Coordinate;approvedIds:string[];shared:Path}|null;demo:boolean}`. Seuls myBefore/myAfter appartiennent au demandeur connecté ; le backend filtre toutes les portions privées. La portion finale et l’arrivée de chaque participant sont indépendantes.

`Notice = {id:string;kind:string;title:string;body:string;journeyId?:string;contactRequestId?:string;read:boolean;createdAt:string}`.

`Report = {id:string;category:string;comment:string;location:Coordinate;createdAt:string;status:'recorded'}`. Historique privé ; carte publique uniquement catégorie + position approximative, jamais commentaire ni auteur.

`TrustedContact = {id:string;name:string;phone:string}`.

`ContactRequest = {id:string;journeyId:string;from:Profile;to:Profile;message:string;status:'pending'|'accepted'|'declined';createdAt:string}`.

## Endpoints

- GET /profiles → Profile[] (démo uniquement).
- GET /journeys → Journey[] ; GET /journeys/:id → Journey.
- POST /journeys {participantIds:string[];before:Path|null;shared:Path;after:Path|null;departureAt:string;requestId:string} → Journey. L’auteur accepte implicitement, tous les invités doivent accepter.
- POST /journeys/:id/actions {action;requestId;etaSeconds?;point?;before?:Path;after?:Path} → Journey. Actions: accept, decline, cancel, start_meeting, arrive_meeting, confirm_presence, start_shared, arrive_separation, start_solo, arrive_destination, leave, delay, propose_meeting, approve_meeting. Presence manuelle, tous arrivés et confirmés requis pour start_shared. Idempotence par utilisateur/requestId et transitions valides. Une seconde confirmation/démarrage n’ajoute pas de notification.
- POST /journeys/:id/demo {action:'accept'|'arrive'|'confirm'|'decline';requestId:string} → Journey. Commandes explicites de simulation des autres participants, réservé auteur et démo ; aucune transition cachée par minuterie.
- GET /notifications → Notice[] ; POST /notifications/:id/read → Notice.
- GET /reports → Report[] ; POST /reports {category;comment;location;requestId} → Report ; GET /reports/map → {id;category;location}[] (arrondis).
- POST /reviews {journeyId;participantId;stars;comment;requestId} ; GET /reviews → avis propres.
- POST /contact-requests {journeyId;participantId;message;requestId} → ContactRequest ; GET /contact-requests → ContactRequest[] ; POST /contact-requests/:id/respond {accept:boolean} → ContactRequest.
- GET /trusted-contacts → TrustedContact[] ; POST /trusted-contacts {name;phone} → TrustedContact ; PATCH /trusted-contacts/:id {name;phone} ; DELETE /trusted-contacts/:id.
- PATCH /me {name?;preferences?} → Me ; POST /blocks {participantId} ; DELETE /blocks/:id.

Socket.IO `/socket.io` : authentification par le même cookie, salons privés par utilisateur, événement `mvp:changed` contenant uniquement `{resource:'journeys'|'notifications'|'reports'|'contacts',id?:string}`. Le client refait un GET autorisé. Reconnexion et intervalle de secours restaurent l’état serveur. Pas de coordonnées privées dans les événements.

Erreurs HTTP : 400 invalides, 401 sans session, 403 autre utilisateur, 404 introuvable, 409 transition incohérente. Corps `{message:string}`. Horodatages ISO UTC ; affichage local. Aucune API SMS réelle : composeur natif, message seulement préparé, signature centralisée KeepMeSafe.

## Répartition

Backend : module `backend/src/mvp`, persistance PostgreSQL isolée namespace démo, tests autorisations/transitions/idempotence/privacité. Agent backend peut adapter détails en informant le contrôleur.

Frontend central : `core/mvp/mvp.models.ts`, `mvp-api.service.ts` (fetch cookie, generic get/post/patch/delete, me signal, ensureSession, logout, connectRealtime, changes signal). Contrôleur fournit ces interfaces.

Navigation : fonctionnalités routes/details/confirmation et navigation, guidage et cartographie. Consomme API types et méthodes génériques.

Vie du compte : reports, reviews, trusted-contacts, notifications, history, account. Consomme API types et méthodes génériques, styles globaux `.mvp-page`, `.mvp-card`, `.mvp-button`, `.mvp-secondary`, `.mvp-field`, `.mvp-error`, `.mvp-muted`, `.mvp-row`, `.mvp-avatar` fournis par contrôleur. Screens review `/reviews/:id` (vérifier route), contacts message `?journey=id`, signalements `?returnTo=/navigation/id`.

## Changement de rendez-vous

`propose_meeting` calcule côté serveur une nouvelle portion partagée IGN piétonne vers la séparation. En cas d’indisponibilité, aucun changement n’est enregistré. La proposition contient ce tracé routable complet et ses métriques. L’approbation unanime remplace la portion commune et réinitialise les trajets privés vers la rencontre : chaque participant recalcule depuis sa propre position. Une ligne droite ajoutée au tracé précédent n’est jamais utilisée comme guidage.

Un participant déjà en `solo` peut compléter son `after` manquant. Seule sa propre portion est modifiée, sans répéter la notification de départ. Un tracé déjà présent ou un trajet individuel terminé ne peut pas être écrasé par cette commande. La destination est choisie explicitement ; le client calcule depuis la position actuelle après abandon, depuis la séparation à la fin normale de la portion commune.
