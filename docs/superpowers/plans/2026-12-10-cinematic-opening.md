# Ouverture cinématographique — Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for inline implementation and a final independent review.

**Goal:** Une particule unique révèle le logo, le dissipe à son passage, tire le splash vers la gauche et reste présente sur la connexion.

**Architecture:** Scène persistante dans AuthLayout, au-dessus du routeur. La connexion réelle est préparée derrière la scène puis déplacée avec le splash par un seul moteur requestAnimationFrame. Chronologie et courbes pures séparées du rendu Canvas/DOM. Traînée basée sur un historique de positions en pixels CSS (80 px maximum), petites particules provenant des tracés réels du logo.

**Spec:** Brief utilisateur joint le 10 décembre 2026, implémentation directe explicitement demandée.

## Contraintes

DA, palette, fond et motif topographique conservés. Aucun bouton/texte/logo au calme initial. Lecture du logo complet 2,5 s. Pas de fade entre pages. Aucun changement de fonctionnalité du formulaire. Mouvement réduit sans vol, particules, glissement ou pulsation. Aucune dépendance supplémentaire.

## Étapes

- [x] Tester puis écrire les fonctions de chronologie, Bézier et limite de traînée.
- [x] Porter la scène et la particule dans le conteneur AuthLayout ; préparer la vraie connexion sous le splash, bloquée par inert jusqu’à sa révélation.
- [x] Synchroniser logo, dispersion, traction et arrivée avec la position de la particule ; conserver sa pulsation sur la connexion.
- [x] Gérer entrée directe, sortie anticipée, onglet masqué, redimensionnement, clavier et prefers-reduced-motion ; supprimer l’ancien moteur remplacé.
- [x] Vérifier chaque phase visuellement, la continuité, le formulaire, les formats mobiles, le build et le lint ; documenter les limites et timings.

## Review Focus

Pas de double formulaire ; aucun point recréé au changement de route ; aucun rAF caché après sortie ; traînée en pixels physiques CSS et non en pourcentage de la trajectoire ; formulaire non focusable sous la scène ; reprise correcte après rotation ou onglet masqué.

## Vérification finale

- Tests purs de chronologie, masque, jonction des surfaces et traînée : passés.
- Parcours navigateur HTTP puis HTTPS local : passé, captures inspectées (calme, logo, dissipation, traction, connexion).
- Rotation pendant le vol à 320×568 / DPR 2, formats 390×844 et 1280×800 : validés.
- Formulaire unique, inert durant ouverture, validations e-mail/mot de passe et absence de stockage/envoi conservées.
- Sortie anticipée : la chronologie cesse de progresser après destruction.
- Mouvement réduit et bascule reduce → normal après fin : régression reproduite puis corrigée (horloge avancée à restAt en fin simplifiée).
- Relecture indépendante : aucun autre défaut matériel relevé.
- Build development/production et lint : passés ; les deux avertissements de taille préexistants subsistent (initial ~573 kB, home.scss ~6,82 kB).

Décision : préparer la vraie route /login derrière le décor persistant. L’URL change avant la fin visuelle, mais aucun deuxième formulaire ni clone de page n’est créé. La pulsation persiste sur l’espace de connexion et est arrêtée en le quittant. Objectif de 60 FPS sans promesse de mesure sur matériel iPhone physique.

## Ajustement demandé ensuite : transition par la mascotte

La demande suivante remplace la dispersion du logo et le déplacement des deux surfaces par un fond unique immobile, partagé entre splash et connexion. Le logo glisse sous le geste de la mascotte ; les blocs du formulaire apparaissent progressivement.

- [x] Conserver la particule d’introduction et les 2,5 s de lecture du logo.
- [x] Faire entrer le SVG existant par la droite avec une marche stylisée ; présenter sa silhouette de dos sans yeux pendant le geste, puis revenir de face au-dessus de l’e-mail.
- [x] Garder le fond dans AuthLayout et protéger les champs pendant l’ouverture.
- [x] Réagir au focus uniquement par une inclinaison discrète, sans lire les valeurs saisies.
- [x] Vérifier chronologie, fond fixe, rotation de dos, blocs décalés, pose hors saisie, formats mobiles/desktop, sortie anticipée et mouvement réduit.

Le SVG original reste inchangé. La silhouette de dos est un masque CSS du même fichier, dans la palette existante ; aucune déclinaison dessinée n’a été créée. La chronologie détaillée est dans `docs/brand-art-direction.md`.

Tests purs, parcours navigateur HTTP/HTTPS, lint et build production passés. Les deux avertissements de taille préexistants restent présents (initial ~573 kB et home.scss ~6,82 kB). Captures de marche, geste et connexion inspectées. Le certificat serveur local a été renouvelé pour l’adresse réseau actuelle, avec la même autorité locale déjà approuvée.

### Bras articulé et volume en 2D

Suite au retour utilisateur, le corps reste en appui et le bras pivote indépendamment grâce à des découpes CSS du SVG inchangé. Le demi-tour conserve une largeur de profil et un éclairage arrondi ; aucune nouvelle illustration ni dépendance n’est ajoutée.

La relecture a identifié un décalage après validation en mouvement réduit sans changement de focus. Un test navigateur a reproduit l’échec ; l’observation de la taille du contenu login corrige le positionnement sans relancer une boucle permanente. Le même test passe après correction. Les tests purs vérifient le mouvement indépendant du bras et la conservation du volume. Les captures du demi-tour et de la poussée ont été inspectées.

### Finition du mouvement

À la demande d’affiner la version appréciée : ralentissement des pas en fin d’entrée, préparation/poussée/relâchement du bras, yeux indépendants qui suivent le volume, réception amortie et clignement unique. Les quatre images embarquées dans le SVG ont été extraites à l’identique pour articuler le visage sans le redessiner. Durée générale et fond fixe conservés.

Tests purs, parcours HTTPS complet, lint et builds development/production passés. Positions intermédiaires de trois quarts, profil et réception inspectées en captures agrandies. Les deux avertissements de taille préexistants subsistent.

### Rythme raccourci

À la demande suivante, l’ouverture passe de 7,03 à 4,24 s : calme initial plus court, révélation et lecture resserrées, entrée de la mascotte et transition accélérées ensemble. La lecture du logo complet reste de 1,1 s. La lueur claire dans le dos est retirée ; le modelé violet est conservé. Les tests de durée et le parcours navigateur suivent la nouvelle chronologie.
