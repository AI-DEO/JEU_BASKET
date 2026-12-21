// Déplacements, sauts et ballon : la physique simple du jeu.
import { COURT, HOOP, GRAVITY, clamp } from './court.js';

export function jumpSpeed(jumpStat) {
  return 190 + jumpStat * 10;
}

export function runSpeed(speedStat) {
  return 62 + speedStat * 9;
}

/** Applique la gravité au joueur. Renvoie vrai s'il vient de retomber au sol. */
export function stepJump(p, dt) {
  if (p.y <= 0 && p.vy <= 0) return false;
  p.vy -= GRAVITY * dt;
  p.y += p.vy * dt;
  if (p.y <= 0) {
    p.y = 0;
    p.vy = 0;
    return true;
  }
  return false;
}

export function clampToCourt(p) {
  p.x = clamp(p.x, COURT.minX, COURT.maxX - 6);
  p.z = clamp(p.z, COURT.minZ, COURT.maxZ);
}

/** Écarte deux joueurs qui se chevauchent. */
export function separate(a, b, minDist = 11) {
  const dx = b.x - a.x;
  const dz = (b.z - a.z) * 1.6;
  const d = Math.hypot(dx, dz);
  if (d >= minDist || d === 0) return;
  const push = (minDist - d) / 2;
  const nx = dx / d;
  const nz = dz / d / 1.6;
  a.x -= nx * push;
  a.z -= nz * push;
  b.x += nx * push;
  b.z += nz * push;
}

/** Vitesse initiale pour aller d'un point à un autre en `T` secondes avec la gravité. */
export function launchVelocity(from, to, T) {
  return {
    vx: (to.x - from.x) / T,
    vz: (to.z - from.z) / T,
    vy: (to.y - from.y + 0.5 * GRAVITY * T * T) / T,
  };
}

/** Ballon libre : gravité, rebonds au sol, sur les bords et sur la planche. */
export function stepLooseBall(ball, dt) {
  ball.vy -= GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  ball.y += ball.vy * dt;

  if (ball.y <= 0) {
    ball.y = 0;
    ball.vy = Math.abs(ball.vy) < 40 ? 0 : -ball.vy * 0.55;
  }
  if (ball.y === 0) {
    const f = Math.max(0, 1 - 1.6 * dt);
    ball.vx *= f;
    ball.vz *= f;
  }
  if (ball.x < COURT.minX) { ball.x = COURT.minX; ball.vx = Math.abs(ball.vx) * 0.6; }
  if (ball.x > COURT.maxX) { ball.x = COURT.maxX; ball.vx = -Math.abs(ball.vx) * 0.6; }
  if (ball.z < COURT.minZ) { ball.z = COURT.minZ; ball.vz = Math.abs(ball.vz) * 0.6; }
  if (ball.z > COURT.maxZ) { ball.z = COURT.maxZ; ball.vz = -Math.abs(ball.vz) * 0.6; }
  // la planche
  if (ball.x > HOOP.boardX - 2 && ball.y > HOOP.height - 6 && ball.y < HOOP.height + 30 && Math.abs(ball.z - HOOP.z) < 14) {
    ball.x = HOOP.boardX - 2;
    ball.vx = -Math.abs(ball.vx) * 0.7;
  }
}
