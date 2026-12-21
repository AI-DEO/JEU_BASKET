// Dimensions du terrain dans le monde du jeu.
// x : de gauche à droite (le panier est à droite), z : profondeur (0 = fond, 100 = devant),
// y : hauteur au-dessus du sol. Une unité = un pixel de l'écran interne 480 × 270.

export const VIEW_W = 480;
export const VIEW_H = 270;

export const FLOOR_TOP = 158; // ligne de l'écran où commence le sol (z = 0)
export const COURT = {
  minX: 24,
  maxX: 436,
  minZ: 4,
  maxZ: 100,
};

export const HOOP = {
  x: 412, // centre du cercle
  z: 50,
  height: 62, // hauteur du cercle
  rimRadius: 7,
  boardX: 424,
};

export const THREE_POINT_RADIUS = 150;
export const DEPTH_FACTOR = 1.4; // la profondeur compte un peu plus que la largeur
export const GRAVITY = 700;

// Où se place l'équipe qui remet le ballon en jeu.
export const INBOUND = {
  carrier: { x: 180, z: 52 },
  mate: { x: 275, z: 22 },
};

export function groundY(z) {
  return FLOOR_TOP + z;
}

export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}
