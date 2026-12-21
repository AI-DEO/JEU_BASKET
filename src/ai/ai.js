// L'ordinateur : il produit les mêmes commandes qu'un joueur humain (direction + boutons).
// Les niveaux ne trichent pas : ils changent le temps de réaction, les choix et la précision.
import { HOOP } from '../physics/court.js';
import { distanceToHoop, isThreePoint } from '../game/shooting.js';

export const LEVELS = {
  easy: {
    id: 'easy', name: 'Touriste en tongs',
    reaction: 0.55, timingError: 0.13, gap: 34, blockChance: 0.08, stealRate: 0.08,
    shootOpen: 0.45, farShot: 0.3, passRate: 0.15,
  },
  medium: {
    id: 'medium', name: 'Habitué du marché',
    reaction: 0.3, timingError: 0.07, gap: 22, blockChance: 0.35, stealRate: 0.35,
    shootOpen: 0.6, farShot: 0.08, passRate: 0.35,
  },
  hard: {
    id: 'hard', name: "Ostréiculteur de 5 h du mat'",
    reaction: 0.15, timingError: 0.035, gap: 15, blockChance: 0.65, stealRate: 0.7,
    shootOpen: 0.8, farShot: 0.03, passRate: 0.5,
  },
};

function gaussian(rand) {
  return (rand() + rand() + rand() - 1.5) * 1.15;
}

function moveToward(p, tx, tz, dead = 4) {
  const dx = tx - p.x;
  const dz = (tz - p.z) * 1.3;
  const d = Math.hypot(dx, dz);
  if (d < dead) return { mx: 0, mz: 0 };
  const k = d < 14 ? d / 14 : 1;
  return { mx: (dx / d) * k, mz: (dz / d) * k * 1.3 };
}

function intent(mv = { mx: 0, mz: 0 }) {
  return { mx: mv.mx, mz: mv.mz, shootHeld: false, shootPressed: false, passPressed: false, jumpPressed: false };
}

/** Décide ce que fait un joueur géré par l'ordinateur pendant ce pas de temps. */
export function think(p, m, dt, level) {
  const ai = p.ai;
  ai.timer = (ai.timer ?? m.rand() * level.reaction) - dt;
  const b = m.ball;
  if (m.mode !== 'live') return intent();

  if (b.state === 'held' && b.holder === p) return carrier(p, m, level, ai);

  const attacking = m.attackingTeam();
  if (attacking === p.team) return offBall(p, m, ai);
  if (b.state === 'loose') return chaseLoose(p, m, ai);
  return defend(p, m, level, ai);
}

function carrier(p, m, level, ai) {
  if (p.state === 'shooting') {
    const it = intent();
    it.shootHeld = p.shotT < ai.releaseAt;
    return it;
  }
  const it = intent(ai.move);
  if (ai.timer > 0) return it;
  ai.timer = level.reaction;

  const d = distanceToHoop(p.x, p.z);
  const { player: def, distance: open } = m.nearestOpponent(p);
  const mate = m.teammate(p);
  const mateOpen = m.nearestOpponent(mate).distance;
  const r = m.rand();

  if (m.clearNeeded) {
    ai.move = moveToward(p, HOOP.x - 180, Math.max(20, Math.min(80, p.z)));
    Object.assign(it, ai.move);
    return it;
  }

  let shoot = false;
  if (m.rules.shotClock < 2.2) shoot = true;
  else if (d < 40 && (open > 10 || r < 0.4)) shoot = true;
  else if (!isThreePoint(p.x, p.z) && d < 125 && open > 26 && r < level.shootOpen) shoot = true;
  else if (isThreePoint(p.x, p.z) && open > 38 && r < level.shootOpen * 0.35 * (p.stats.shot3 / 3)) shoot = true;
  else if (d < 240 && r < level.farShot) shoot = true;

  if (shoot) {
    it.shootPressed = true;
    it.shootHeld = true;
    ai.releaseAt = p.apex + gaussian(m.rand) * level.timingError;
    ai.move = { mx: 0, mz: 0 };
    it.mx = 0; it.mz = 0;
    return it;
  }

  if (open < 20 && mateOpen > 30 && m.rand() < level.passRate) {
    it.passPressed = true;
    return it;
  }

  // on fonce vers le panier en contournant le défenseur
  const side = def && def.z < p.z ? 1 : -1;
  ai.move = moveToward(p, HOOP.x - 34, HOOP.z + side * 20);
  Object.assign(it, ai.move);
  return it;
}

function offBall(p, m, ai) {
  const b = m.ball;
  if (b.state === 'shot') {
    // on va au rebond
    return intent(moveToward(p, HOOP.x - 34, HOOP.z + (p.index === 0 ? -16 : 16)));
  }
  const c = b.state === 'held' ? b.holder : b.passTo;
  if (!c || c === p) return intent();
  if (ai.timer <= 0 || !ai.spot) {
    ai.timer = 0.6;
    if (m.clearNeeded) {
      ai.spot = { x: HOOP.x - 200, z: c.z < 50 ? 82 : 18 };
    } else {
      ai.spot = {
        x: c.x > HOOP.x - 100 ? HOOP.x - 158 : HOOP.x - 63,
        z: c.z < 50 ? 84 : 16,
      };
    }
  }
  return intent(moveToward(p, ai.spot.x, ai.spot.z, 6));
}

function chaseLoose(p, m, ai) {
  const b = m.ball;
  const mate = m.teammate(p);
  const myD = Math.hypot(b.x - p.x, (b.z - p.z) * 1.4);
  const mateD = Math.hypot(b.x - mate.x, (b.z - mate.z) * 1.4);
  const human = m.controlled === mate && !m.humanIsAI;
  if (myD <= mateD || human || myD < 25) {
    // on anticipe un peu la trajectoire du ballon
    const tx = b.x + b.vx * 0.25;
    const tz = b.z + b.vz * 0.25;
    const it = intent(moveToward(p, tx, tz, 1));
    if (myD < 16 && b.y > 26 && b.y < 70 && p.y === 0 && b.vy < 60) it.jumpPressed = true;
    return it;
  }
  return intent(moveToward(p, HOOP.x - 70, 50));
}

/** Défense individuelle : chacun garde un attaquant, entre lui et le panier. */
function defend(p, m, level, ai) {
  const mark = assignment(p, m);
  if (!mark) return intent();
  const b = m.ball;
  const hasBall = b.state === 'held' && b.holder === mark;
  const dx = HOOP.x - mark.x;
  const dz = HOOP.z - mark.z;
  const d = Math.hypot(dx, dz) || 1;
  const gap = Math.min(level.gap * (hasBall ? 1 : 1.4), d * 0.8);
  const it = intent(moveToward(p, mark.x + (dx / d) * gap, mark.z + (dz / d) * gap, 3));

  const dist = Math.hypot(mark.x - p.x, (mark.z - p.z) * 1.4);
  if (hasBall && mark.state === 'shooting') {
    // le tireur saute : on tente le contre après un temps de réaction
    ai.react = (ai.react ?? 0) + 1 / 60;
    if (!ai.decided && ai.react > level.reaction * 0.5) {
      ai.decided = true;
      if (dist < 26 && p.y === 0 && m.rand() < level.blockChance) {
        it.jumpPressed = true;
      }
    }
  } else {
    ai.react = 0;
    ai.decided = false;
    if (hasBall && dist < 16 && mark.y === 0 && m.rand() < level.stealRate / 60) it.passPressed = true;
  }
  return it;
}

function assignment(p, m) {
  const opp = m.opponents(p);
  const human = m.controlled;
  if (!m.humanIsAI && p.team === human.team && p !== human) {
    // le coéquipier du joueur prend l'attaquant le plus loin du joueur
    const [a, c] = opp;
    const da = Math.hypot(a.x - human.x, a.z - human.z);
    const dc = Math.hypot(c.x - human.x, c.z - human.z);
    return da > dc ? a : c;
  }
  return opp[p.index];
}
