# Basket du Bassin

Jeu de basket arcade **2 contre 2**, vu de côté, à jouer seul contre l'ordinateur **sur téléphone**, avec six équipes du Bassin d'Arcachon.
Le cahier des charges complet est dans [CAHIER-DES-CHARGES.md](CAHIER-DES-CHARGES.md).

**Où on en est : phase 1 jouable, avec l'habillage pixel art de la phase 3** (sprites animés, six décors du Bassin, panier et tableau de score façon arcade). Les vraies règles (dunk, contres, interceptions avancées) arrivent en phase 2.

## Jouer

- En ligne : https://ai-deo.github.io/JEU_BASKET/ (une fois GitHub Pages activé).
- Sur ordinateur : ouvrir le dossier avec un petit serveur local, par exemple `python3 -m http.server`, puis http://localhost:8000.

Tourne le téléphone à l'horizontale, choisis ton équipe, l'adversaire (ou « Au hasard ») et le niveau de l'ordinateur.

| Commande | Téléphone | Clavier |
|---|---|---|
| Se déplacer | Pouce n'importe où sur la moitié gauche (croix flottante) | Flèches |
| Tirer | Appuyer sur **TIR** pour sauter, relâcher au sommet (curseur dans la zone verte) | X |
| Passer / contrer | **PASSE** en attaque, **CONTRE** en défense (tentative d'interception) | C |
| Sauter | **SAUT** (contre, rebond) | Espace |
| Pause | Bouton en haut à droite | Échap |

Règles de la phase 1 : match de 2 minutes, paniers à 2 et 3 points, 12 secondes pour tirer, ballon récupéré en défense à ressortir derrière la ligne à 3 points, prolongation « panier en or » en cas d'égalité.

## Organisation du code

Aucune dépendance, aucun outil de construction : HTML, CSS et JavaScript (modules ES).

```
index.html, style.css   la page et les écrans
src/main.js             démarrage, écrans, boucle à pas de temps fixe (60 par seconde)
src/game/rules.js       score, chrono, temps de possession, panier en or (sans dessin)
src/game/shooting.js    distance, 2 ou 3 points, probabilité de réussite (sans dessin)
src/game/match.js       le match : joueurs, ballon, tirs, passes, interceptions, rebonds
src/physics/            terrain, sauts, trajectoire et rebonds du ballon
src/ai/ai.js            l'ordinateur et ses trois niveaux
src/input/input.js      croix tactile, boutons (pointer events, multitouch) et clavier
src/render/render.js    dessin en 480 × 270, agrandi sans flou : décor, ponton, panier, interface
src/render/sprites.js   joueurs dessinés pixel par pixel en code (poses, contour, ombrage)
src/data/teams.js       les six équipes : noms, couleurs, qualités, terrain
assets/fonts/           police Press Start 2P (licence OFL)
assets/courts/          les six décors du Bassin, générés avec Nano Banana 2.1 (Higgsfield) puis réduits en pixel art 480 × 270
tests/                  tests automatiques
```

## Tests

Avec Node.js 20 ou plus : `npm test`. Les tests vérifient les règles, le calcul des tirs, et font jouer des matchs complets entre ordinateurs pour contrôler que le score affiché correspond aux paniers marqués.
