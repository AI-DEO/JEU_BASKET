// Calculs du tir, sans dessin : distance au panier, 2 ou 3 points, probabilité de réussite.
import { HOOP, THREE_POINT_RADIUS, DEPTH_FACTOR } from '../physics/court.js';

export function distanceToHoop(x, z) {
  const dx = HOOP.x - x;
  const dz = (HOOP.z - z) * DEPTH_FACTOR;
  return Math.hypot(dx, dz);
}

export function isThreePoint(x, z) {
  return distanceToHoop(x, z) > THREE_POINT_RADIUS;
}

export function pointsForShot(x, z) {
  return isThreePoint(x, z) ? 3 : 2;
}

// Qualité du relâché : 1 au sommet du saut, 0 si on est à plus de `window` secondes du sommet.
export function timingQuality(releaseTime, apexTime, window = 0.18) {
  const q = 1 - Math.abs(releaseTime - apexTime) / window;
  return Math.max(0, Math.min(1, q));
}

// Réussite de base selon la distance (avant les autres facteurs).
export function baseChance(distance) {
  if (distance <= 40) return 0.78;
  if (distance <= THREE_POINT_RADIUS) {
    const t = (distance - 40) / (THREE_POINT_RADIUS - 40);
    return 0.78 - t * (0.78 - 0.46);
  }
  const t = Math.min(1, (distance - THREE_POINT_RADIUS) / 120);
  return 0.4 - t * (0.4 - 0.12);
}

// Facteur selon le défenseur le plus proche.
export function contestFactor(defenderDistance, defenderArmsUp = false) {
  let f = 1;
  if (defenderDistance < 14) f = 0.55;
  else if (defenderDistance < 28) f = 0.8;
  if (defenderArmsUp && defenderDistance < 28) f *= 0.8;
  return f;
}

/**
 * Probabilité qu'un tir rentre.
 * @param {object} p
 * @param {number} p.distance distance au panier
 * @param {number} p.stat qualité de tir de l'équipe (1 à 5), 2 ou 3 points selon la distance
 * @param {number} p.timing qualité du relâché (0 à 1)
 * @param {number} p.defenderDistance distance du défenseur le plus proche
 * @param {boolean} [p.defenderArmsUp]
 */
export function shotProbability({ distance, stat, timing, defenderDistance, defenderArmsUp = false }) {
  const statFactor = 0.85 + 0.05 * stat; // 3 → 1.0, 5 → 1.1
  const timingFactor = 0.45 + 0.65 * timing; // raté → 0.45, parfait → 1.1
  const p = baseChance(distance) * statFactor * timingFactor * contestFactor(defenderDistance, defenderArmsUp);
  return Math.max(0.02, Math.min(0.92, p));
}
