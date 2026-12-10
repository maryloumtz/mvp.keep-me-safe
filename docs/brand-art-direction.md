# Direction artistique KeepMeSafe

La palette maîtresse reste dans `frontend/src/_variables.scss` : violet profond, violet, magenta, rose rouge et orange. `tint()` et les nuances 50/100/150 produisent les teintes plus claires par mélange avec du blanc. Les accents n’ajoutent ni bleu ni vert empruntés aux références.

## Assets fournis

Les trois fichiers sont copiés à l’identique dans `frontend/public/assets/branding/` :

- `FOND.svg` → `brand-gradient.svg` : dégradé lumineux.
- `Group 10.svg` → `brand-gradient-grain.svg` : dégradé voilé et grainé.
- `Gugus.svg` → `mascot.svg` : seule version de la mascotte utilisée.

Les SVG contiennent des images intégrées ; ils n’ont pas été retracés ni convertis. La planche JPEG de déclinaisons est une référence, pas un asset utilisé dans l’application. La rotation de dos utilise temporairement la silhouette du SVG comme masque CSS, sans yeux et sans créer de nouvelle illustration.

Pour articuler le visage, les quatre PNG déjà intégrés à `Gugus.svg` sont également extraits sans modification : `mascot-body.png`, `mascot-heart.png`, `mascot-eye-left.png`, `mascot-eye-right.png`. Leurs positions reprennent les transformations du SVG source. Ce sont les calques originaux, pas de nouvelles déclinaisons.

## Emplacements

- **Splash :** fond grainé et topographie seuls au départ, puis particule et révélation du logo. La mascotte entre par la droite, se tourne de dos et accompagne la sortie du logo. Aucun bouton ni texte ajouté.
- **Connexion :** le fond reste strictement le même élément immobile. Les blocs apparaissent progressivement par-dessus. La mascotte revient de face et se pose au-dessus du champ e-mail, sans couvrir la saisie. La composition reste centrée sur ordinateur.
- **Recherche et résultats :** relief organique statique dans la partie supérieure, dégradé discret dans l’en-tête des filtres. Les grandes zones de lecture restent sombres.
- **Résultats vides / trajet expiré :** mascotte près du message et de l’action de retour.
- **Menu de l’accueil :** mascotte à côté du message de bienvenue.
- **Carte active :** aucun décor ni mascotte ajouté par-dessus les trajets. Les boutons principaux et la navigation reprennent la palette commune.

## Composants et remplacement

`BrandLandscapeComponent` propose `journey`, `contours` et `ambient`. `AuthLayout` porte un seul fond `ambient`, immobile et partagé. `OpeningSceneComponent`, au-dessus du routeur, porte le logo, un unique Canvas persistant pour le point lumineux et `MascotActorComponent` pour le personnage. Le fond ne glisse pas avec le logo.

La connexion réelle est préparée derrière la scène : l’URL passe donc sur `/login` pendant l’ouverture. Aucun second formulaire n’est créé. La surface est `inert` jusqu’à sa révélation et le statut d’ouverture est disponible aux lecteurs d’écran. Aucun décor ne capte les clics.

`BrandMascotComponent` centralise l’image statique ; `MascotActorComponent` utilise le même fichier pour la scène animée. La marche est stylisée par déplacement et balancement. Deux découpes CSS séparent le bras du corps : le bras pivote à l’épaule pour préparer la poussée, pousser puis revenir au repos, tandis que le corps reste en appui. Le demi-tour conserve au moins 84 % de sa largeur ; le passage face/dos et un éclairage latéral donnent du volume en 2D sans transformer le personnage en carte plate.

Les yeux se déplacent latéralement et se compriment avec l’angle, puis disparaissent au profil. Le bras dépasse légèrement sa pose de poussée avant de se relâcher. La réception occupe la dernière partie du mouvement vers le champ : pieds ancrés, compression légère du corps, ombre de contact et clignement unique. Aucun mouvement supplémentaire n’est ajouté en mode réduit ni au repos.

Pour remplacer la pose actuelle, remplacer `mascot.svg` dans le dossier public et renouveler les quatre calques extraits ; si sa silhouette change, adapter aussi les découpes, les positions des yeux et le pivot dans `MascotActorComponent`. Si plusieurs poses sont fournies, ajouter les fichiers d’origine puis faire évoluer les composants avec une entrée explicite. Ne pas utiliser de pose émotionnelle pour prétendre qu’un accompagnement est vérifié ou garanti.

La classe `.brand-action` applique le dégradé aux actions principales. Les surfaces conservent le liquid glass partagé, avec des reflets atténués.

## Vérification

`node scripts/check-login.mjs` vérifie le splash, la connexion de démonstration, l’absence de stockage des identifiants, les formats 320/390/1280 px et le mouvement réduit. `node scripts/check-companion-flow.mjs` couvre les filtres et la carte partagée. Les deux utilisent un profil Chrome isolé et des données de test ; ils ne changent pas les comptes ni les préférences du navigateur utilisateur.

## Chronologie cinématographique

La chronologie est centralisée dans `opening-scene/opening-choreography.ts` :

- 0–0,25 s : fond actuel et topographie seuls.
- 0,25–0,87 s : traversée organique rapide vers la droite.
- 0,71–1,41 s : révélation douce du logo, démarrant pendant la sortie de la particule.
- 1,41–2,51 s : lecture du logo complet pendant 1,1 s.
- 1,81–2,51 s : la mascotte arrive par la droite pendant la lecture.
- 2,51–2,85 s : elle se tourne de dos ; ses yeux disparaissent.
- 2,85–3,59 s : son geste accompagne le logo vers la gauche ; les blocs de connexion apparaissent avec un léger décalage, sur le fond fixe.
- 3,59–4,24 s : la mascotte revient de face et rejoint le bord supérieur du champ e-mail. Le point rejoint son ancre près du logo de connexion, puis pulse doucement sur 3,2 s.

La séquence complète dure 4,24 s au lieu de 7,03 s. Le dos conserve uniquement son modelé violet, sans lueur claire ajoutée.

Si la connexion charge lentement, le logo reste lisible jusqu’à ce qu’elle soit prête. Une boucle requestAnimationFrame unique pilote le point, la mascotte, le logo et les blocs. Elle tourne hors de la détection de changements Angular ; seuls les changements de phase y rentrent. La mascotte s’incline légèrement selon le champ sélectionné : seul l’identifiant du champ actif est consulté, jamais sa valeur.

La traînée suit les positions successives (positions intermédiaires calculées tous les 4 ms), découpées à 80 pixels CSS et 140 ms maximum. Son opacité baisse selon la distance et l’âge. Le Canvas est limité à un ratio de pixels de 2 ; en présence calme, seule la petite zone du halo est effacée à chaque image.

Le redimensionnement recalcule les coordonnées sans relancer la chronologie. L’onglet masqué suspend la boucle ; quitter l’espace d’authentification arrête les frames, observateurs et événements. En mouvement réduit : fond calme, logo statique 1,1 s, puis connexion directe avec point et mascotte statiques. Changer cette préférence après l’ouverture ne rejoue pas la scène. Le SVG original est conservé ; le dos utilise les violets existants de la charte.

Un observateur de taille du contenu de connexion repositionne la mascotte après apparition des erreurs, y compris en mouvement réduit et sans changement de focus. Il ne maintient pas une boucle d’animation permanente dans ce mode.

## Vérifications complémentaires

`node scripts/check-opening-choreography.mjs` vérifie les courbes, sorties hors champ, 1,1 s de lecture, durée totale inférieure à 4,5 s, rotation de la mascotte, apparition décalée des blocs, pose finale et limite de 80 px. Le parcours navigateur de `check-login.mjs` couvre les phases, le formulaire protégé, le fond immobile unique, la continuité du Canvas, la mascotte hors des champs, la sortie anticipée, le redimensionnement Retina et la modification de la préférence de mouvement.

Le rendu a été inspecté dans Chrome aux dimensions mobiles et desktop, avec captures des phases et accès HTTPS local. La cible est une animation à 60 images/s ; la fluidité sur un iPhone physique dépend du matériel et reste à apprécier sur l’appareil.

Référence technique : [inert pour protéger le formulaire masqué](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert).
