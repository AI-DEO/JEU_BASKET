# Basket du Bassin : cahier des charges

**Version 1.0, 21 décembre 2026.** Document de référence pour développer le jeu avec Claude Code.

## En bref

Un jeu de basket arcade **2 contre 2**, vu de côté, en **pixel art rétro**, à jouer **seul contre l'ordinateur sur téléphone**, avec des boutons tactiles. Un match dure **2 minutes**. Le joueur choisit son équipe parmi **six équipes du Bassin d'Arcachon** aux noms taquins, chacune avec sa couleur et son terrain.

Le jeu tourne dans le navigateur du téléphone, sans installation, sans compte et sans serveur. Il est hébergé gratuitement sur **GitHub Pages**.

**Ce que Fred doit faire pour lancer le développement :** créer un dépôt GitHub vide (par exemple `jeu-basket-bassin`), l'ajouter au projet, puis confier ce document à Claude Code (le message de départ est à la fin).

**Première étape livrée :** un match complet jouable sur téléphone, avec des formes simples à la place des personnages (phase 1). L'habillage pixel art arrive à la phase 3.

---

## 1. L'expérience de jeu

### Ce que vit le joueur

1. Il ouvre un lien sur son téléphone et le tourne à l'horizontale.
2. Il choisit son équipe, puis l'équipe adverse (ou « au hasard »), puis le niveau de l'ordinateur.
3. Il joue un match de 2 minutes, nerveux et lisible, avec des dunks spectaculaires.
4. Il voit le score final, une petite phrase taquine en parler du Bassin, et peut rejouer en un toucher.

### Les principes

- **Prise en main en 30 secondes.** Pas de tutoriel long : trois bulles d'aide au premier match suffisent.
- **Arcade, pas simulation.** Pas de fautes, pas de lancers francs, des sauts exagérés.
- **Lisible sur un petit écran.** Personnages contrastés, ballon toujours visible, boutons larges.
- **Léger et respectueux.** Moins de 3 Mo au total, aucune publicité, aucun traceur, aucune donnée collectée.

---

## 2. Les écrans

| Écran | Contenu | Actions |
|---|---|---|
| Accueil | Titre « Basket du Bassin », décor animé du Bassin au coucher du soleil | JOUER, Réglages |
| Choix de l'équipe | Les 6 équipes en cartes : maillot, nom, terrain | Choisir son équipe, puis l'adversaire ou « Au hasard » |
| Choix du niveau | 3 niveaux de l'ordinateur | Choisir, puis lancer le match |
| Match | Terrain, 4 joueurs, tableau de score en haut, boutons tactiles | Jouer, Pause |
| Pause | Match figé | Reprendre, Recommencer, Quitter |
| Fin de match | Score final, statistiques simples (paniers, 3 points, dunks, contres), phrase taquine | Rejouer, Changer d'équipe |
| Réglages | Son, musique, vibrations, boutons pour gaucher | Retour |

**Orientation :** le jeu se joue à l'horizontale. Si le téléphone est vertical, un écran demande de le tourner.

---

## 3. Les règles d'un match

| Règle | Valeur |
|---|---|
| Format | 2 contre 2, un seul panier (demi-terrain arcade) |
| Durée | 2 minutes de jeu, chrono qui s'arrête pendant les remises en jeu |
| Panier | 2 points, 3 points derrière la ligne à 3 points |
| Dunk | 2 points, seulement quand la jauge dunk est pleine |
| Temps pour tirer | 12 secondes par possession, sinon le ballon change de camp |
| Après un panier | L'équipe qui a encaissé remet le ballon en jeu depuis le haut du terrain |
| Ballon récupéré en défense | Il faut ressortir derrière la ligne à 3 points avant de pouvoir marquer (règle classique du demi-terrain) |
| Égalité à la fin | Prolongation « panier en or » : le premier qui marque gagne |
| Fautes | Aucune. Les contacts font tomber le ballon, rien de plus |

### La jauge dunk

- Elle se remplit avec les belles actions : panier (+20 %), panier à 3 points (+30 %), contre réussi (+25 %), interception (+20 %).
- Quand elle est pleine, elle clignote et le bouton TIR devient **DUNK** dès que le joueur est près du panier.
- Le dunk est presque imparable : animation exagérée, léger ralenti, secousse de l'écran. La jauge revient à zéro.
- L'ordinateur a sa propre jauge et dunke aussi.

### Le tir

- Le joueur **appuie sur TIR** pour sauter et **relâche** au sommet du saut.
- Une petite barre au-dessus du joueur indique le bon moment. Relâcher au bon moment augmente fortement la réussite.
- La réussite dépend aussi de la distance, de la proximité d'un défenseur et des qualités de l'équipe.
- Le ballon suit une vraie trajectoire en cloche. Il peut toucher le cercle, rebondir et être récupéré (rebond).

---

## 4. Les commandes tactiles

```
 ┌──────────────────────────────────────────────────────────┐
 │  HUÎTRES 12        1:24        10 PARIGOTS      [II]     │
 │                                                          │
 │                                                          │
 │    ▲                                         (TIR)       │
 │  ◀ ● ▶                                (PASSE)  (SAUT)    │
 │    ▼                                                     │
 └──────────────────────────────────────────────────────────┘
```

| Bouton | En attaque | En défense |
|---|---|---|
| Croix à gauche | Déplacer son joueur (8 directions) | Déplacer son joueur |
| TIR | Appui long pour tirer, devient DUNK quand la jauge est pleine | Sans effet |
| PASSE | Passe au coéquipier | Devient **CONTRE** : bras levés pour contrer un tir ou intercepter une passe |
| SAUT | Saut seul (feinte, rebond) | Saut pour contrer ou prendre le rebond |
| Pause | En haut à droite | En haut à droite |

### Comportement détaillé

- **Joueur contrôlé :** en attaque, c'est celui qui a le ballon. En défense, c'est automatiquement le défenseur le plus proche du ballon, entouré d'un petit cercle au sol.
- **Coéquipier :** joué par l'ordinateur. Il se démarque, coupe vers le panier et va au rebond.
- **Croix :** une zone tactile large sur toute la moitié gauche de l'écran. Le centre se place là où le pouce touche (croix flottante), ce qui évite de rater la croix.
- **Boutons d'action :** au moins 64 pixels de diamètre, espacés, avec un retour visuel (le bouton s'enfonce) et une petite vibration sur Android.
- **Multitouch :** se déplacer et appuyer sur un bouton en même temps doit marcher sans accroc.
- **Clavier pour tester sur ordinateur :** flèches pour se déplacer, X pour TIR, C pour PASSE et CONTRE, Espace pour SAUT, Échap pour pause.
- **Option gaucher :** dans les réglages, inverse la croix et les boutons.

---

## 5. Les six équipes

Toutes les équipes ont le même niveau global. Chacune a un petit point fort, pour donner envie de les essayer toutes.

| Équipe | Couleurs du maillot | Terrain | Point fort |
|---|---|---|---|
| Les Huîtres Gavé Salées | Gris nacré et bleu océan | Ponton du port ostréicole de Larros, à Gujan-Mestras, cabanes en bois | Défense solide |
| Les Pinasses Chocolatine | Marron chocolat et jaune beurre | Port de pêche d'Arcachon, pinasses amarrées | Passes rapides |
| Les Parigots du Cap Ferret | Bleu marine et blanc | Pointe du Cap Ferret, avec le phare au fond | Tir à 3 points |
| Les Tchanquées Pas Pressées | Turquoise et bois clair | Ponton face aux cabanes tchanquées de l'Île aux Oiseaux, au coucher du soleil (le décor de l'image de référence) | Sauts et rebonds |
| Les Mouettes Voleuses de Frites | Blanc et jaune frite | Front de mer d'Arcachon, jetée Thiers, mouettes qui passent | Interceptions |
| Les Dune du Pyla, Pas Pilat | Orange sable et rouge brique | Sommet de la dune, vue sur le Banc d'Arguin | Vitesse |

**Règles visuelles :**

- Le match se joue sur le terrain de l'équipe du joueur.
- Si les deux équipes ont des couleurs trop proches, l'adversaire porte une tenue de rechange claire.
- Chaque joueur a un petit nom affiché à la fin du match (deux prénoms par équipe, à proposer par Claude Code et à valider par Fred).

**Les qualités** sont des nombres de 1 à 5 : vitesse, tir à 2 points, tir à 3 points, saut, défense. Le total est le même pour toutes les équipes (par exemple 16 points), et le point fort est à 5.

---

## 6. L'ordinateur et ses trois niveaux

| Niveau | Nom affiché | Comportement |
|---|---|---|
| Facile | Touriste en tongs | Réagit lentement, tire souvent de loin et mal, défend peu, ne contre presque jamais |
| Moyen | Habitué du marché | Joue correctement, fait des passes, contre parfois, utilise son dunk |
| Difficile | Ostréiculteur de 5 h du mat' | Réagit vite, choisit de bons tirs, intercepte, contre souvent, ne laisse rien passer |

Les niveaux ne trichent pas : l'ordinateur respecte les mêmes règles et la même physique. Ce qui change, c'est son temps de réaction, la qualité de ses choix et sa précision de tir.

Le coéquipier du joueur garde toujours le niveau « Moyen », pour qu'il aide sans voler la vedette.

---

## 7. Le style visuel : pixel art rétro

L'image de référence est `styles-visuels/1-pixel-art-retro.png` dans les fichiers du projet.

- **Résolution interne :** le jeu est dessiné en 480 × 270 pixels, puis agrandi sans flou pour remplir l'écran. C'est ce qui donne les gros pixels nets.
- **Palette :** lumière de coucher de soleil (orange, rose, violet), bois chaud des pontons, eau du Bassin, et des maillots aux couleurs vives qui ressortent sur le décor.
- **Joueurs :** environ 24 × 40 pixels, avec des animations courtes : attente, course, dribble, passe, tir, saut, dunk, contre, chute, célébration.
- **Décors :** un fond par terrain en trois plans (ciel, paysage du Bassin, sol du terrain), avec un léger mouvement (vagues, mouettes, bateaux).
- **Tableau de score :** en haut, comme sur l'image de référence : nom de l'équipe, score, chrono au centre.
- **Police :** une police pixel lisible, par exemple « Press Start 2P » (gratuite, Google Fonts), copiée dans le dépôt pour fonctionner hors ligne.
- **Effets :** filet qui bouge, poussière à la réception d'un saut, étoiles sur un contre, secousse sur un dunk.

**Fabrication des images :** les personnages et l'interface sont dessinés par Claude Code, pixel par pixel, en code. Les six décors peuvent être produits de la même façon, ou générés avec Nano Banana sur Higgsfield puis réduits en pixel art. On tranchera à la phase 3.

---

## 8. Le son

- Une petite musique chiptune pour les menus et une autre, plus rythmée, pendant le match.
- Des effets courts : dribble, filet, cercle, buzzer de fin, foule, cri de mouette sur le terrain des Mouettes.
- Les sons sont fabriqués en code (synthèse dans le navigateur), donc pas de fichiers audio à acheter ni de droits à gérer.
- Le son ne démarre qu'après le premier toucher, comme l'exigent les téléphones. Un bouton coupe le son.

### Les phrases du Bassin

À la fin du match ou après une belle action, une courte phrase apparaît, par exemple :

- « Gavé beau ce panier ! »
- « Même pas besoin de chocolatine pour ça. »
- « Retourne à Paris, on t'a vu. »
- « Pas pressé, mais efficace. »
- « Il t'a volé le ballon comme une frite. »

Claude Code en proposera une vingtaine, que Fred validera ou réécrira.

---

## 9. Les choix techniques

| Sujet | Choix | Pourquoi |
|---|---|---|
| Langage | HTML, CSS et JavaScript, sans framework | Rien à installer, le code reste simple à reprendre |
| Dessin | Canvas 2D, rendu sans lissage | Idéal pour le pixel art, fluide sur téléphone |
| Hébergement | GitHub Pages, depuis la branche `main` | Gratuit, mise en ligne automatique à chaque modification |
| Serveur | Aucun | Pas de coût, pas de données personnelles |
| Sauvegarde | Stockage local du navigateur | Garde les réglages et les records sur le téléphone |
| Hors ligne | Jeu installable sur l'écran d'accueil (phase 5) | Se lance comme une application, même sans réseau |
| Navigateurs visés | Safari sur iPhone (iOS 16 et plus), Chrome sur Android (version 110 et plus) | Couvre presque tous les téléphones |
| Performance | 60 images par seconde sur un téléphone de milieu de gamme de 2022 | Un jeu d'action doit être fluide |

### Organisation du code (indicative)

```
index.html          page unique du jeu
style.css           mise en page plein écran
src/
  main.js           démarrage et boucle de jeu
  game/             règles, chrono, score, jauge dunk (sans dessin, testable)
  physics/          déplacements, sauts, trajectoire du ballon, collisions
  ai/               comportement de l'ordinateur et des 3 niveaux
  input/            croix tactile, boutons, clavier
  render/           dessin des terrains, joueurs, interface
  audio/            musique et effets synthétisés
  data/teams.js     les 6 équipes : noms, couleurs, qualités, terrain
assets/             police, éventuels décors
tests/              tests automatiques des règles
```

### Exigences pour Claude Code

- Les règles du jeu (score, chrono, jauge, temps de possession, prolongation) sont dans des fichiers séparés du dessin, avec des tests automatiques qui tournent avec Node.js.
- La boucle de jeu utilise un pas de temps fixe, pour que le jeu se comporte pareil sur tous les téléphones.
- Les commandes tactiles utilisent les « pointer events », avec le zoom et le défilement de la page bloqués pendant le match.
- Le jeu se met en pause tout seul si le joueur quitte l'onglet ou reçoit un appel.
- Chaque phase se termine par une mise en ligne sur GitHub Pages et un lien que Fred peut ouvrir sur son téléphone.
- Le dépôt contient un `README.md` en français qui explique comment jouer et comment le jeu est organisé.

---

## 10. Le plan de développement

Chaque phase se termine par une version jouable en ligne, que Fred teste sur son téléphone avant de passer à la suite.

### Phase 0 : mise en place

- Dépôt créé, GitHub Pages activé, page « Basket du Bassin, bientôt » visible en ligne.
- **C'est validé quand** le lien s'ouvre sur le téléphone de Fred.

### Phase 1 : premier match jouable

- Terrain simple, 4 joueurs en rectangles de couleur, un ballon, un panier.
- Croix et boutons TIR, PASSE, SAUT qui marchent au doigt.
- Tir avec trajectoire, panier à 2 et 3 points, score, chrono de 2 minutes, fin de match.
- Un ordinateur basique qui attaque et défend.
- **C'est validé quand** Fred joue un match complet de 2 minutes sur son téléphone, que les commandes répondent bien et que le score est juste.

### Phase 2 : les vraies règles

- Jauge dunk et dunk, CONTRE en défense, interceptions, rebonds.
- Temps de possession de 12 secondes, remise en jeu, sortie derrière la ligne à 3 points, prolongation « panier en or ».
- Les trois niveaux de l'ordinateur.
- **C'est validé quand** le niveau Facile se gagne sans effort, le Difficile demande de vraies tentatives, et un dunk procure un vrai plaisir.

### Phase 3 : l'habillage pixel art

- Sprites animés des joueurs, six terrains, six jeux de maillots.
- Tableau de score façon arcade, écrans d'accueil, de choix d'équipe, de niveau et de fin de match.
- **C'est validé quand** le jeu ressemble à l'image de référence et que Fred reconnaît chaque terrain du Bassin.

### Phase 4 : son et sensations

- Musique, effets sonores, vibrations, secousses, ralenti du dunk.
- Phrases du Bassin, statistiques de fin de match.
- **C'est validé quand** un match est plus fun avec le son qu'en silence.

### Phase 5 : finitions et partage

- Jeu installable sur l'écran d'accueil et jouable hors ligne.
- Records enregistrés (plus large victoire, nombre de dunks), réglages, option gaucher, bulles d'aide au premier match.
- Tests sur un iPhone et un Android, correction des derniers défauts, page de partage soignée (titre et image quand on envoie le lien).
- **C'est validé quand** Fred peut envoyer le lien à quelqu'un qui joue sans aucune explication.

### Plus tard (hors de cette version)

- Mode tournoi : enchaîner les cinq autres équipes jusqu'à la finale.
- Déblocage de tenues ou de terrains bonus.
- Deux joueurs sur le même écran, ou à distance.

---

## 11. Ce qui n'est pas dans cette version

- Pas de multijoueur, pas de compte, pas de classement en ligne.
- Pas de fautes ni de lancers francs.
- Pas de publicité, d'achats ou de collecte de données.
- Pas de version tablette spécifique (le jeu s'adapte, mais il est pensé pour le téléphone).

---

## 12. Points à valider par Fred

Chaque point a une réponse par défaut, utilisée tant que Fred ne dit pas autre chose.

| Question | Réponse par défaut |
|---|---|
| Nom du jeu | « Basket du Bassin » |
| Noms des niveaux | Touriste en tongs, Habitué du marché, Ostréiculteur de 5 h du mat' |
| Terrains associés aux équipes | Ceux du tableau de la partie 5 |
| Égalité en fin de match | Prolongation « panier en or » |
| Décors | Dessinés en code, Nano Banana en option à la phase 3 |
| Phrases du Bassin | Une vingtaine proposées par Claude Code, relues par Fred |

---

## 13. Message de départ pour Claude Code

À coller dans Claude Code une fois le dépôt ajouté au projet :

> Lis le cahier des charges `cahier-des-charges-jeu-basket.md` (copie-le à la racine du dépôt sous le nom `CAHIER-DES-CHARGES.md`). Réalise la phase 0 puis la phase 1. Respecte les choix techniques de la partie 9 : HTML, CSS et JavaScript sans framework, Canvas 2D, aucune dépendance, mise en ligne sur GitHub Pages. Écris les règles du jeu dans des fichiers séparés du dessin, avec des tests Node.js. À la fin, donne-moi le lien GitHub Pages à ouvrir sur mon téléphone et la liste de ce que je dois tester.
