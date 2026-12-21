// Le match : joueurs, ballon et enchaînement des actions. Aucun dessin ici.
import { MatchRules, PHASE } from './rules.js';
import { distanceToHoop, pointsForShot, isThreePoint, timingQuality, shotProbability } from './shooting.js';
import { HOOP, INBOUND, GRAVITY, clamp } from '../physics/court.js';
import { jumpSpeed, runSpeed, stepJump, clampToCourt, separate, launchVelocity, stepLooseBall } from '../physics/body.js';
import { think, LEVELS } from '../ai/ai.js';
import { awayKit } from '../data/teams.js';

export const HUMAN_TEAM = 0;

// Accélération et freinage des joueurs (pixels par seconde au carré).
const ACCEL = 1100;
const DECEL = 750;

const NO_INTENT = { mx: 0, mz: 0, shootHeld: false, shootPressed: false, passPressed: false, jumpPressed: false };

export class Match {
  /**
   * @param {object} o
   * @param {object} o.home équipe du joueur
   * @param {object} o.away équipe de l'ordinateur
   * @param {string} [o.level] 'easy' | 'medium' | 'hard'
   * @param {() => number} [o.rand]
   * @param {boolean} [o.humanIsAI] pour les tests : l'ordinateur joue aussi à la place du joueur
   */
  constructor({ home, away, level = 'medium', rand = Math.random, duration = 120, humanIsAI = false }) {
    this.teams = [home, away];
    this.kits = [{ ...home.colors }, awayKit(home, away)];
    this.level = level;
    this.levels = [LEVELS.medium, LEVELS[level]]; // le coéquipier du joueur reste au niveau moyen
    this.rand = rand;
    this.humanIsAI = humanIsAI;
    this.rules = new MatchRules({ duration });
    this.time = 0;
    this.events = []; // pour le dessin : paniers, contres… (vidé par l'affichage)
    this.banner = null;
    this.mode = 'dead';
    this.deadTimer = 1.6;
    this.nextInbound = HUMAN_TEAM;
    this.waitingBuzzer = false;
    this.clearNeeded = false;
    this.overTimer = 0;

    this.players = [];
    for (let team = 0; team < 2; team++) {
      for (let index = 0; index < 2; index++) {
        this.players.push({
          id: team * 2 + index,
          team,
          index,
          name: this.teams[team].players[index],
          stats: this.teams[team].stats,
          x: team === 0 ? 180 + index * 40 : 260 + index * 40,
          z: 30 + index * 40,
          y: 0,
          vy: 0,
          vx: 0,
          vz: 0,
          facing: 1,
          moving: false,
          state: 'idle', // 'idle' | 'shooting'
          shotT: 0,
          apex: jumpSpeed(this.teams[team].stats.jump) / GRAVITY,
          armsUp: 0,
          stealCooldown: 0,
          grabCooldown: 0,
          ai: {},
        });
      }
    }
    this.controlled = this.players[0];
    this.ball = {
      state: 'dead', // 'held' | 'pass' | 'shot' | 'loose' | 'net' | 'dead'
      holder: null,
      x: 240, z: 50, y: 0, vx: 0, vz: 0, vy: 0,
      lastTeam: HUMAN_TEAM,
      fromRim: false,
      shot: null,
      passTo: null,
    };
    this.setBanner("C'EST PARTI !", 1.4);
  }

  setBanner(text, duration = 1.2) {
    this.banner = { text, t: duration, duration };
  }

  emit(e) {
    this.events.push(e);
  }

  teammate(p) {
    return this.players.find((q) => q.team === p.team && q !== p);
  }

  opponents(p) {
    return this.players.filter((q) => q.team !== p.team);
  }

  nearestOpponent(p) {
    let best = null;
    let bestD = Infinity;
    for (const q of this.opponents(p)) {
      const d = Math.hypot(q.x - p.x, (q.z - p.z) * 1.4);
      if (d < bestD) { bestD = d; best = q; }
    }
    return { player: best, distance: bestD };
  }

  /** L'équipe qui attaque en ce moment, ou null si le ballon est libre. */
  attackingTeam() {
    const b = this.ball;
    if (b.state === 'held') return b.holder.team;
    if (b.state === 'pass') return b.passTo.team;
    if (b.state === 'shot') return b.shot.team;
    return null;
  }

  // ───────────────────────── boucle ─────────────────────────

  /** Un pas de simulation. `humanIntent` vient des boutons tactiles ou du clavier. */
  update(dt, humanIntent = NO_INTENT) {
    this.time += dt;
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }

    if (this.mode === 'over') {
      this.overTimer += dt;
      this.stepIdle(dt);
      return;
    }

    if (this.mode === 'dead') {
      this.stepDead(dt);
      return;
    }

    this.chooseControlled();

    for (const p of this.players) {
      const human = !this.humanIsAI && p === this.controlled;
      const intent = human ? humanIntent : think(p, this, dt, this.levels[p.team]);
      this.applyIntent(p, intent, dt);
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) separate(this.players[i], this.players[j]);
    }
    for (const p of this.players) clampToCourt(p);

    this.stepBall(dt);

    if (this.mode !== 'live') return;

    if (this.clearNeeded && this.ball.state === 'held' && isThreePoint(this.ball.holder.x, this.ball.holder.z)) {
      this.clearNeeded = false;
    }

    const events = this.rules.tick(dt, { running: true, shotClockRunning: this.ball.state === 'held' || this.ball.state === 'pass' });
    for (const e of events) {
      if (e === 'timeUp') this.onTimeUp();
      if (e === 'shotClockViolation' && this.mode === 'live' && this.ball.state !== 'shot') this.onShotClockViolation();
    }
  }

  stepIdle(dt) {
    for (const p of this.players) {
      stepJump(p, dt);
      p.moving = false;
    }
    if (this.ball.state === 'loose' || this.ball.state === 'net') stepLooseBall(this.ball, dt);
  }

  /** Ballon mort : les joueurs se replacent pour la remise en jeu. */
  stepDead(dt) {
    this.deadTimer -= dt;
    const spots = this.inboundSpots(this.nextInbound);
    for (const p of this.players) {
      stepJump(p, dt);
      p.state = 'idle';
      p.vx = 0;
      p.vz = 0;
      const s = spots[p.id];
      const dx = s.x - p.x;
      const dz = s.z - p.z;
      const d = Math.hypot(dx, dz);
      const sp = runSpeed(p.stats.speed) * dt;
      if (d > 1) {
        p.x += (dx / d) * Math.min(sp, d);
        p.z += (dz / d) * Math.min(sp, d);
        p.facing = dx >= 0 ? 1 : -1;
        p.moving = true;
      } else {
        p.moving = false;
        p.facing = 1;
      }
    }
    if (this.ball.state === 'loose' || this.ball.state === 'net') stepLooseBall(this.ball, dt);
    if (this.deadTimer <= 0) this.inbound(this.nextInbound);
  }

  inboundSpots(team) {
    const spots = {};
    const att = this.players.filter((p) => p.team === team);
    const def = this.players.filter((p) => p.team !== team);
    const carrierIdx = 0;
    const a0 = att[carrierIdx];
    const a1 = att[1 - carrierIdx];
    spots[a0.id] = { ...INBOUND.carrier };
    spots[a1.id] = { ...INBOUND.mate };
    for (let i = 0; i < 2; i++) {
      const a = i === 0 ? spots[a0.id] : spots[a1.id];
      const dx = HOOP.x - a.x;
      const dz = HOOP.z - a.z;
      const d = Math.hypot(dx, dz);
      spots[def[i].id] = { x: a.x + (dx / d) * 30, z: a.z + (dz / d) * 30 };
    }
    return spots;
  }

  inbound(team) {
    const spots = this.inboundSpots(team);
    for (const p of this.players) {
      Object.assign(p, spots[p.id]);
      p.y = 0; p.vy = 0; p.vx = 0; p.vz = 0; p.state = 'idle'; p.armsUp = 0; p.ai = {};
      p.facing = 1;
    }
    const carrier = this.players.find((p) => p.team === team && p.index === 0);
    this.giveBall(carrier);
    this.rules.setPossession(team);
    this.clearNeeded = false;
    this.mode = 'live';
  }

  giveBall(p) {
    const b = this.ball;
    b.state = 'held';
    b.holder = p;
    b.passTo = null;
    b.shot = null;
    b.fromRim = false;
    b.lastTeam = p.team;
  }

  /** Qui le joueur dirige : celui qui a le ballon en attaque, le plus proche du ballon sinon. */
  chooseControlled() {
    const b = this.ball;
    const mine = this.players.filter((p) => p.team === HUMAN_TEAM);
    if (b.state === 'held' && b.holder.team === HUMAN_TEAM) { this.controlled = b.holder; return; }
    if (b.state === 'pass' && b.passTo.team === HUMAN_TEAM) { this.controlled = b.passTo; return; }
    if (b.state === 'shot' && b.shot.team === HUMAN_TEAM) return; // on garde le tireur
    const cur = this.controlled;
    if (cur.state === 'shooting' || cur.y > 0) return;
    const other = mine.find((p) => p !== cur);
    const dCur = Math.hypot(b.x - cur.x, (b.z - cur.z) * 1.4);
    const dOther = Math.hypot(b.x - other.x, (b.z - other.z) * 1.4);
    if (dOther + 15 < dCur) {
      this.controlled = other;
      cur.ai = {};
    }
  }

  // ───────────────────────── actions ─────────────────────────

  applyIntent(p, it, dt) {
    p.armsUp = Math.max(0, p.armsUp - dt);
    p.stealCooldown = Math.max(0, p.stealCooldown - dt);
    p.grabCooldown = Math.max(0, p.grabCooldown - dt);
    const b = this.ball;
    const hasBall = b.state === 'held' && b.holder === p;
    const onGround = p.y <= 0 && p.vy <= 0;

    // déplacement avec inertie : on accélère vite, on freine un peu moins vite.
    // Pas de changement de direction en l'air ni pendant un tir.
    p.moving = false;
    if (p.state !== 'shooting' && onGround) {
      let { mx, mz } = it;
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }
      const active = len > 0.15;
      const sp = runSpeed(p.stats.speed) * (hasBall ? 0.92 : 1);
      const tvx = active ? mx * sp : 0;
      const tvz = active ? mz * sp * 0.75 : 0;
      const rate = (active ? ACCEL : DECEL) * dt;
      const prevVx = p.vx;
      p.vx += clamp(tvx - p.vx, -rate, rate);
      p.vz += clamp(tvz - p.vz, -rate * 0.75, rate * 0.75);
      // changement de direction brutal avec le ballon : crissement de baskets
      if (hasBall && Math.sign(prevVx) !== Math.sign(p.vx) && Math.abs(prevVx) > sp * 0.5) {
        this.emit({ type: 'cut', player: p });
      }
      if (active && Math.abs(mx) > 0.2) p.facing = mx > 0 ? 1 : -1;
    } else if (p.state === 'shooting') {
      p.vx = 0;
      p.vz = 0;
    }
    if (p.state !== 'shooting') {
      p.x += p.vx * dt;
      p.z += p.vz * dt;
    }
    p.moving = Math.hypot(p.vx, p.vz) > 12;

    if (p.state === 'shooting') {
      p.shotT += dt;
      p.facing = 1;
      const landed = stepJump(p, dt);
      if (!it.shootHeld || landed) this.releaseShot(p);
      return;
    }

    if (hasBall) {
      if (it.shootPressed && onGround) {
        if (this.clearNeeded) {
          this.emit({ type: 'needClear', player: p });
        } else {
          p.state = 'shooting';
          p.shotT = 0;
          p.vy = jumpSpeed(p.stats.jump);
          p.y = 0.01;
          this.emit({ type: 'jump', player: p });
        }
      } else if (it.passPressed) {
        this.pass(p);
      } else if (it.jumpPressed && onGround) {
        p.vy = jumpSpeed(p.stats.jump) * 0.8;
        p.y = 0.01;
      }
    } else {
      if (it.passPressed) {
        // en défense, PASSE devient CONTRE : bras levés, tentative d'interception
        p.armsUp = 0.35;
        this.trySteal(p);
      }
      if (it.jumpPressed && onGround) {
        p.vy = jumpSpeed(p.stats.jump);
        p.y = 0.01;
        p.armsUp = Math.max(p.armsUp, 0.5);
        this.emit({ type: 'jump', player: p });
      }
    }
    stepJump(p, dt);
  }

  pass(p) {
    const mate = this.teammate(p);
    const b = this.ball;
    b.state = 'pass';
    b.holder = null;
    b.passTo = mate;
    b.passSpeed = this.teams[p.team].bonus === 'passe' ? 400 : 320;
    b.y = p.y + 22;
    this.emit({ type: 'pass', player: p });
  }

  trySteal(p) {
    const b = this.ball;
    if (b.state !== 'held' || b.holder.team === p.team || p.stealCooldown > 0) return;
    const c = b.holder;
    const d = Math.hypot(c.x - p.x, (c.z - p.z) * 1.4);
    if (d > 18 || c.y > 0) return;
    p.stealCooldown = 0.7;
    const bonus = this.teams[p.team].bonus === 'interception' ? 0.1 : 0;
    const chance = 0.12 + p.stats.defense * 0.04 + bonus;
    if (this.rand() < chance) {
      this.rules.addStat(p.team, 'steals');
      c.grabCooldown = 0.5;
      this.looseBall(c.x + c.facing * 8, c.z, 16, (this.rand() - 0.5) * 160, (this.rand() - 0.5) * 100, 120);
      this.emit({ type: 'steal', player: p });
      this.setBanner('INTERCEPTÉ !', 0.9);
    }
  }

  releaseShot(p) {
    p.state = 'idle';
    const b = this.ball;
    const dist = distanceToHoop(p.x, p.z);
    const points = pointsForShot(p.x, p.z);
    const timing = timingQuality(p.shotT, p.apex);
    const { player: def, distance: defDist } = this.nearestOpponent(p);
    this.rules.addStat(p.team, 'shots');

    // contre : un défenseur en l'air tout près du tireur
    if (def && defDist < 20 && def.y > 8) {
      const blockChance = 0.3 + def.stats.defense * 0.06;
      if (this.rand() < blockChance) {
        this.rules.addStat(def.team, 'blocks');
        p.grabCooldown = 0.4;
        this.looseBall(p.x + 4, p.z, p.y + 42, -110 - this.rand() * 60, (this.rand() - 0.5) * 80, 40);
        this.emit({ type: 'block', player: def });
        this.setBanner('CONTRE !', 0.9);
        return;
      }
    }

    const stat = points === 3 ? p.stats.shot3 : p.stats.shot2;
    const prob = shotProbability({ distance: dist, stat, timing, defenderDistance: defDist, defenderArmsUp: def && def.armsUp > 0 });
    const made = this.rand() < prob;
    const from = { x: p.x + 4, z: p.z, y: p.y + 45 };
    const to = made
      ? { x: HOOP.x, z: HOOP.z, y: HOOP.height + 1 }
      : { x: HOOP.x + (this.rand() < 0.5 ? -8 : 7), z: HOOP.z + (this.rand() - 0.5) * 10, y: HOOP.height + 2 };
    const T = 0.5 + dist / 550;
    const v = launchVelocity(from, to, T);
    Object.assign(b, { state: 'shot', holder: null, x: from.x, z: from.z, y: from.y, ...v });
    b.shot = { team: p.team, shooter: p, points, made, T, t: 0, timing, prob };
    b.lastTeam = p.team;
    this.lastShooterTeam = p.team;
    this.emit({ type: 'shot', player: p, timing, points });
  }

  looseBall(x, z, y, vx, vz, vy) {
    Object.assign(this.ball, { state: 'loose', holder: null, passTo: null, shot: null, x, z, y, vx, vz, vy, fromRim: false });
  }

  // ───────────────────────── ballon ─────────────────────────

  stepBall(dt) {
    const b = this.ball;
    switch (b.state) {
      case 'held': {
        const h = b.holder;
        const shooting = h.state === 'shooting' || h.y > 0;
        b.x = h.x + h.facing * (shooting ? 4 : 9);
        b.z = h.z + 0.5;
        const speed = h.moving ? 11 : 7;
        const dribble = Math.abs(Math.cos(this.time * speed)) * 16;
        const prevY = b.y;
        b.y = shooting ? h.y + 45 : h.y + 3 + dribble;
        if (!shooting && b.y > prevY && b.dribbleDown) this.emit({ type: 'dribble', player: h });
        b.dribbleDown = !shooting && b.y < prevY;
        break;
      }
      case 'pass': {
        const t = b.passTo;
        const tx = t.x + t.facing * 6;
        const tz = t.z;
        const ty = t.y + 20;
        const dx = tx - b.x, dz = tz - b.z, dy = ty - b.y;
        const d = Math.hypot(dx, dz, dy);
        const step = b.passSpeed * dt;
        if (d <= step + 2) {
          this.giveBall(t);
          this.emit({ type: 'catch', player: t });
        } else {
          b.x += (dx / d) * step;
          b.z += (dz / d) * step;
          b.y += (dy / d) * step;
        }
        break;
      }
      case 'shot': {
        const s = b.shot;
        s.t += dt;
        b.vy -= GRAVITY * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y += b.vy * dt;
        if (s.t >= s.T) this.resolveShot();
        break;
      }
      case 'loose':
      case 'net': {
        const vy = b.vy;
        const vx = b.vx;
        stepLooseBall(b, dt);
        if (vy < -60 && b.vy > 0) this.emit({ type: 'bounce', strength: Math.min(1, -vy / 300) });
        if (vx > 40 && b.vx < 0 && b.x >= HOOP.boardX - 3) this.emit({ type: 'board' });
        if (b.state === 'loose') this.tryGrab();
        break;
      }
      default:
        break;
    }
  }

  resolveShot() {
    const b = this.ball;
    const s = b.shot;
    if (s.made) {
      Object.assign(b, { state: 'net', x: HOOP.x, z: HOOP.z, y: HOOP.height - 2, vx: -20, vz: 0, vy: -40 });
      const ends = this.rules.registerBasket(s.team, s.points);
      this.emit({ type: 'score', team: s.team, points: s.points, player: s.shooter });
      this.setBanner(s.points === 3 ? '3 POINTS !' : 'PANIER !', 1.2);
      if (ends) {
        this.finish();
        return;
      }
      if (this.waitingBuzzer) {
        this.waitingBuzzer = false;
        this.endRegulation();
        return;
      }
      this.mode = 'dead';
      this.deadTimer = 1.4;
      this.nextInbound = 1 - s.team;
    } else {
      // le ballon touche le cercle et rebondit vers le terrain
      b.state = 'loose';
      b.fromRim = true;
      b.vx = -(50 + this.rand() * 100);
      b.vz = (this.rand() - 0.5) * 90;
      b.vy = 90 + this.rand() * 110;
      b.shot = null;
      this.rules.possession = null;
      this.emit({ type: 'rim' });
      if (this.waitingBuzzer) {
        this.waitingBuzzer = false;
        this.endRegulation();
      }
    }
  }

  tryGrab() {
    const b = this.ball;
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.grabCooldown > 0) continue;
      const d = Math.hypot(b.x - p.x, (b.z - p.z) * 1.4);
      const reach = b.y >= p.y - 2 && b.y <= p.y + 48;
      if (d < 12 && reach && d < bestD) { best = p; bestD = d; }
    }
    if (!best) return;
    const changed = best.team !== b.lastTeam;
    const fromRim = b.fromRim;
    this.giveBall(best);
    if (changed) {
      this.rules.setPossession(best.team);
      this.clearNeeded = !isThreePoint(best.x, best.z);
    } else if (fromRim) {
      this.rules.setPossession(best.team);
    } else {
      this.rules.possession = best.team;
    }
    this.emit({ type: 'grab', player: best, rebound: fromRim });
  }

  // ───────────────────────── fin de match ─────────────────────────

  onTimeUp() {
    if (this.ball.state === 'shot') {
      this.waitingBuzzer = true; // on attend de voir si le dernier tir rentre
      return;
    }
    this.endRegulation();
  }

  endRegulation() {
    const r = this.rules.endRegulation();
    if (r === 'golden') {
      this.setBanner('PANIER EN OR !', 2.2);
      this.mode = 'dead';
      this.deadTimer = 2.2;
      this.nextInbound = this.rand() < 0.5 ? 0 : 1;
      this.emit({ type: 'golden' });
    } else {
      this.finish();
    }
  }

  finish() {
    this.mode = 'over';
    this.overTimer = 0;
    this.setBanner(this.rules.winner === HUMAN_TEAM ? 'VICTOIRE !' : 'DÉFAITE…', 3);
    this.emit({ type: 'buzzer' });
  }

  onShotClockViolation() {
    const team = this.rules.possession;
    this.setBanner('12 SECONDES !', 1.3);
    this.mode = 'dead';
    this.deadTimer = 1.3;
    this.nextInbound = 1 - team;
    const b = this.ball;
    if (b.state === 'held') {
      this.looseBall(b.x, b.z, b.y, 0, 0, 0);
      b.state = 'dead';
    }
    this.emit({ type: 'violation' });
  }

  get finished() {
    return this.rules.phase === PHASE.FINISHED;
  }
}

export { NO_INTENT, clamp };
