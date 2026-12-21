// Dessin du match en 480 × 270, agrandi sans flou.
// Décors du Bassin (images pixel art dans assets/courts), ponton, joueurs et interface dessinés en code.
import { VIEW_W, VIEW_H, FLOOR_TOP, HOOP, THREE_POINT_RADIUS, DEPTH_FACTOR, COURT, groundY } from '../physics/court.js';
import { formatClock, PHASE } from '../game/rules.js';
import { HUMAN_TEAM } from '../game/match.js';
import { TEAMS } from '../data/teams.js';
import { getSprite, getBall, SKINS, FOOT_X, FOOT_Y } from './sprites.js';

const FONT = '"PressStart", monospace';
const INK = '#1b1024';

// La police pixel n'a pas les majuscules accentuées : on les retire pour le dessin.
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const courtImages = new Map();
function courtImage(id) {
  let img = courtImages.get(id);
  if (!img) {
    img = new Image();
    img.src = `assets/courts/${id}.png`;
    courtImages.set(id, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

/** Précharge les décors pour éviter un flash au lancement du match. */
export function preloadCourts() {
  for (const t of TEAMS) courtImage(t.id);
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.bg = null;
    this.bgKey = null;
    this.popups = [];
    this.dust = [];
    this.netWobble = 0;
    this.shake = 0;
    this.flash = 0;
  }

  // ───────────── décor (dessiné une fois) ─────────────

  buildBackground(team) {
    const img = courtImage(team.id);
    const c = document.createElement('canvas');
    c.width = VIEW_W;
    c.height = VIEW_H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (img) g.drawImage(img, 0, -6, VIEW_W, VIEW_H);
    else {
      const grd = g.createLinearGradient(0, 0, 0, FLOOR_TOP);
      grd.addColorStop(0, team.court.skyTop);
      grd.addColorStop(1, team.court.skyBottom);
      g.fillStyle = grd;
      g.fillRect(0, 0, VIEW_W, FLOOR_TOP);
    }
    drawDeck(g, team.court);
    drawCourtLines(g);
    drawHoopStructure(g);
    this.bg = c;
    this.bgKey = `${team.id}|${img ? 1 : 0}`;
  }

  // ───────────── image complète ─────────────

  draw(match, view) {
    const ctx = this.ctx;
    const team = match.teams[HUMAN_TEAM];
    const wanted = `${team.id}|${courtImage(team.id) ? 1 : 0}`;
    if (this.bgKey !== wanted) this.buildBackground(team);
    this.consumeEvents(match);

    ctx.save();
    if (this.shake > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * this.shake * 8), Math.round((Math.random() - 0.5) * this.shake * 8));
      this.shake = Math.max(0, this.shake - 1 / 30);
    }
    ctx.drawImage(this.bg, 0, 0);
    this.drawWater(match.time);

    if (match.clearNeeded && Math.floor(match.time * 4) % 2 === 0) this.drawArcHighlight();

    // ombres au sol
    for (const p of match.players) shadow(ctx, p.x, p.z, 8 - Math.min(4, p.y / 12));
    const b = match.ball;
    if (b.state !== 'dead' || b.y > 0) shadow(ctx, b.x, b.z, 3);

    this.drawDust();

    const items = match.players.map((p) => ({ z: p.z, draw: () => this.drawPlayer(match, p, view) }));
    items.push({ z: HOOP.z - 0.1, draw: () => this.drawRimBack() });
    items.push({ z: HOOP.z + 0.1, draw: () => this.drawRimFront() });
    items.push({ z: b.z + 0.2, draw: () => this.drawBall(b) });
    items.sort((a, c) => a.z - c.z);
    for (const it of items) it.draw();

    this.drawShotMeter(match);
    ctx.restore();

    if (view.showArrow) {
      // pendant un vrai match seulement (pas derrière les menus)
      this.drawHud(match);
      this.drawPopups();
      this.drawBanner(match);
    }
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,240,200,${this.flash * 0.5})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      this.flash = Math.max(0, this.flash - 1 / 15);
    }
  }

  consumeEvents(match) {
    const rimY = groundY(HOOP.z) - HOOP.height;
    for (const e of match.events) {
      if (e.type === 'score') {
        this.netWobble = 1;
        this.popups.push({ text: `+${e.points}`, x: HOOP.x - 30, y: rimY - 8, t: 1.1, color: '#ffd23a' });
        if (e.points === 3) {
          this.shake = 0.3;
          this.flash = 0.6;
        }
      } else if (e.type === 'block') {
        this.shake = 0.35;
        const p = e.player;
        for (let i = 0; i < 6; i++) {
          this.dust.push({ x: p.x + (Math.random() - 0.5) * 16, y: groundY(p.z) - p.y - 48, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, t: 0.6, star: true });
        }
      } else if (e.type === 'needClear') {
        const p = e.player;
        this.popups.push({ text: 'RESSORS !', x: p.x - 34, y: groundY(p.z) - 58, t: 0.9, color: '#ffd23a' });
      } else if (e.type === 'rim') {
        this.netWobble = 0.5;
      } else if (e.type === 'jump') {
        this.puff(e.player.x, e.player.z);
      } else if (e.type === 'steal') {
        const p = e.player;
        this.popups.push({ text: 'CHIPÉ !', x: p.x - 24, y: groundY(p.z) - 58, t: 0.8, color: '#9ff0ff' });
      }
    }
    match.events.length = 0;
  }

  puff(x, z) {
    for (let i = 0; i < 5; i++) {
      this.dust.push({ x: x + (Math.random() - 0.5) * 10, y: groundY(z) - 1, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 15, t: 0.4 });
    }
  }

  drawDust() {
    const ctx = this.ctx;
    this.dust = this.dust.filter((d) => (d.t -= 1 / 60) > 0);
    for (const d of this.dust) {
      d.x += d.vx / 60;
      d.y += d.vy / 60;
      if (d.star) d.vy += 2;
      if (d.star) {
        ctx.fillStyle = '#fff6b0';
        ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y), 3, 1);
        ctx.fillRect(Math.round(d.x), Math.round(d.y) - 1, 1, 3);
      } else {
        ctx.fillStyle = `rgba(235,215,180,${d.t * 1.5})`;
        ctx.fillRect(Math.round(d.x), Math.round(d.y), 2, 2);
      }
    }
  }

  /** Reflets qui scintillent sur l'eau, derrière le ponton. */
  drawWater(t) {
    const ctx = this.ctx;
    const r = seeded(7);
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(r() * VIEW_W);
      const y = 118 + Math.floor(r() * 24);
      const phase = r() * 6.28;
      const w = 3 + Math.floor(r() * 4);
      const a = Math.sin(t * 2 + phase);
      if (a > 0.3) {
        ctx.fillStyle = `rgba(255,236,200,${(a - 0.3) * 0.9})`;
        ctx.fillRect(x, y, w, 1);
      }
    }
  }

  drawArcHighlight() {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffd23a';
    for (let a = -Math.PI / 2; a <= Math.PI / 2; a += 0.006) {
      const x = HOOP.x - Math.cos(a) * THREE_POINT_RADIUS;
      const z = HOOP.z + (Math.sin(a) * THREE_POINT_RADIUS) / DEPTH_FACTOR;
      if (z < 0 || z > 100) continue;
      ctx.fillRect(Math.round(x) - 1, Math.round(groundY(z)), 3, 2);
    }
  }

  // ───────────── joueurs ─────────────

  look(match, p) {
    const teamIdx = TEAMS.findIndex((t) => t.id === match.teams[p.team].id);
    const s = SKINS[(teamIdx * 3 + p.index * 5 + p.team) % SKINS.length];
    const kit = match.kits[p.team];
    return { primary: kit.primary, secondary: kit.secondary, skin: s.skin, hair: s.hair, style: s.style, number: p.index === 0 ? 1 : 2 };
  }

  pose(match, p) {
    const b = match.ball;
    const hasBall = b.state === 'held' && b.holder === p;
    const t = match.time + p.id * 0.37;
    if (match.mode === 'over') {
      const won = match.rules.winner === p.team;
      return { kind: won ? 'cheer' : 'sad', frame: Math.floor(t * 4) };
    }
    if (p.state === 'shooting') return { kind: p.y < 3 ? 'crouch' : 'shoot', frame: 0 };
    if (p.y > 0) {
      if (hasBall) return { kind: 'shoot', frame: 0 };
      if (p.armsUp > 0) return { kind: 'block', frame: 0 };
      return { kind: 'jump', frame: 0 };
    }
    if (hasBall) return p.moving ? { kind: 'dribble', frame: Math.floor(t * 12) } : { kind: 'hold', frame: Math.floor(t * 3) };
    if (p.armsUp > 0) return { kind: 'contest', frame: 0 };
    const att = match.attackingTeam();
    if (att !== null && att !== p.team && match.mode === 'live') {
      return { kind: 'defend', frame: Math.floor(t * (p.moving ? 8 : 2)) };
    }
    if (p.moving) return { kind: 'run', frame: Math.floor(t * 12) };
    return { kind: 'idle', frame: Math.floor(t * 2) };
  }

  drawPlayer(match, p, view) {
    const ctx = this.ctx;
    const gx = Math.round(p.x);
    const gy = Math.round(groundY(p.z));
    const controlled = view.showArrow && p === match.controlled && match.mode !== 'over';

    if (controlled) {
      ctx.fillStyle = 'rgba(255,210,58,0.35)';
      ring(ctx, p.x, gy + 1, 11, 4);
      ctx.fillStyle = '#ffd23a';
      ring(ctx, p.x, gy, 11, 4);
    }

    const { kind, frame } = this.pose(match, p);
    const spr = getSprite(kind, frame, this.look(match, p), p.facing < 0);
    const top = gy - Math.round(p.y) - FOOT_Y;
    ctx.drawImage(spr, gx - FOOT_X, top);

    if (controlled) {
      const ay = top - 6 + (Math.floor(match.time * 3) % 2);
      ctx.fillStyle = INK;
      ctx.fillRect(gx - 4, ay - 1, 9, 4);
      ctx.fillRect(gx - 3, ay + 3, 7, 1);
      ctx.fillRect(gx - 2, ay + 4, 5, 1);
      ctx.fillRect(gx - 1, ay + 5, 3, 1);
      ctx.fillStyle = '#ffd23a';
      ctx.fillRect(gx - 3, ay, 7, 2);
      ctx.fillRect(gx - 2, ay + 2, 5, 1);
      ctx.fillRect(gx - 1, ay + 3, 3, 1);
      ctx.fillRect(gx, ay + 4, 1, 1);
    }
  }

  // ───────────── panier ─────────────

  drawRimBack() {
    const ctx = this.ctx;
    const rimY = groundY(HOOP.z) - HOOP.height;
    ctx.fillStyle = '#a8401a';
    for (let x = -8; x <= 8; x++) {
      const y = Math.round(rimY - Math.sqrt(Math.max(0, 1 - (x * x) / 64)) * 2);
      ctx.fillRect(HOOP.x + x, y, 1, 1);
    }
  }

  drawRimFront() {
    const ctx = this.ctx;
    const rimY = groundY(HOOP.z) - HOOP.height;
    this.netWobble = Math.max(0, this.netWobble - 1 / 45);
    const wob = Math.sin(this.netWobble * 28) * this.netWobble * 2.5;
    const rows = 11 + Math.round(this.netWobble * 3);
    // filet en losanges
    for (let k = 0; k < rows; k++) {
      const t = k / rows;
      const half = Math.round(8 - t * 3.5);
      const dx = Math.round(wob * t);
      for (let x = -half; x <= half; x++) {
        const mesh = (x + k + 30) % 3 === 0 || (x - k + 30) % 3 === 0;
        if (!mesh && Math.abs(x) < half) continue;
        ctx.fillStyle = (x + k) % 2 ? '#f4f0ea' : '#c9c2c0';
        ctx.fillRect(HOOP.x + x + dx, rimY + 1 + k, 1, 1);
      }
    }
    // avant du cercle
    ctx.fillStyle = INK;
    ctx.fillRect(HOOP.x - 10, rimY - 2, 21, 5);
    ctx.fillStyle = '#ff6a1e';
    ctx.fillRect(HOOP.x - 9, rimY - 1, 19, 3);
    ctx.fillStyle = '#ffb070';
    ctx.fillRect(HOOP.x - 7, rimY - 1, 7, 1);
    ctx.fillStyle = '#b8401a';
    ctx.fillRect(HOOP.x - 9, rimY + 1, 19, 1);
  }

  drawBall(b) {
    if (b.state === 'dead' && b.y <= 0) return;
    const x = Math.round(b.x) - 4;
    const y = Math.round(groundY(b.z) - b.y) - 4;
    this.ctx.drawImage(getBall(), x, y);
  }

  /** Petite barre au-dessus du tireur : relâcher quand le curseur est dans la zone verte. */
  drawShotMeter(match) {
    const p = match.controlled;
    if (!p || p.state !== 'shooting' || match.humanIsAI) return;
    const ctx = this.ctx;
    const x = Math.round(p.x) - 14;
    const y = Math.round(groundY(p.z) - p.y) - 64;
    const span = p.apex * 2;
    ctx.fillStyle = INK;
    ctx.fillRect(x - 2, y - 2, 32, 8);
    ctx.fillStyle = '#4a3a5e';
    ctx.fillRect(x, y, 28, 4);
    const zone = (0.09 / span) * 28;
    const zx = Math.round(x + 14 - zone);
    const zw = Math.max(2, Math.round(zone * 2));
    ctx.fillStyle = '#5ce08a';
    ctx.fillRect(zx, y, zw, 4);
    ctx.fillStyle = '#b6ffd0';
    ctx.fillRect(zx, y, zw, 1);
    const cx = Math.min(27, Math.round((p.shotT / span) * 28));
    ctx.fillStyle = INK;
    ctx.fillRect(x + cx - 1, y - 3, 3, 10);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + cx, y - 2, 1, 8);
  }

  // ───────────── interface ─────────────

  drawHud(match) {
    const ctx = this.ctx;
    const r = match.rules;
    ctx.textBaseline = 'middle';
    for (let t = 0; t < 2; t++) {
      const left = t === 0;
      const px = left ? 6 : VIEW_W - 6 - 184;
      panel(ctx, px, 4, 184, 20);
      const kit = match.kits[t];
      const sx = left ? px + 6 : px + 184 - 16;
      ctx.fillStyle = INK;
      ctx.fillRect(sx - 1, 8, 12, 12);
      ctx.fillStyle = kit.primary;
      ctx.fillRect(sx, 9, 10, 10);
      ctx.fillStyle = kit.secondary;
      ctx.fillRect(sx, 16, 10, 3);
      ctx.font = `8px ${FONT}`;
      ctx.textAlign = left ? 'left' : 'right';
      text(ctx, plain(match.teams[t].short), left ? px + 22 : px + 184 - 22, 15, left ? '#ffd23a' : '#f4f0ff');
      ctx.font = `16px ${FONT}`;
      ctx.textAlign = left ? 'right' : 'left';
      text(ctx, String(r.score[t]), left ? px + 180 : px + 4, 15, '#ffd23a');
    }
    // chrono
    const cx = VIEW_W / 2;
    panel(ctx, cx - 38, 2, 76, 24, true);
    ctx.textAlign = 'center';
    if (r.phase === PHASE.GOLDEN) {
      ctx.font = `8px ${FONT}`;
      text(ctx, 'EN OR', cx, 15, '#ffd23a');
    } else {
      ctx.font = `16px ${FONT}`;
      text(ctx, formatClock(r.timeLeft), cx + 1, 15, r.timeLeft <= 10 ? '#ff6a5a' : '#f4f0ff');
    }
    // temps de possession
    if (match.mode === 'live' && r.possession !== null) {
      panel(ctx, cx - 13, 27, 26, 13);
      ctx.font = `8px ${FONT}`;
      text(ctx, String(Math.ceil(r.shotClock)), cx + 1, 34, r.shotClock <= 3 ? '#ff6a5a' : '#ffd23a');
    }
    ctx.textBaseline = 'alphabetic';

    if (match.clearNeeded && match.ball.state === 'held' && match.ball.holder.team === HUMAN_TEAM) {
      outlineText(ctx, 'RESSORS DERRIERE LA LIGNE A 3 PTS', VIEW_W / 2, 54, '#ffd23a', 8);
    }
  }

  drawPopups() {
    const ctx = this.ctx;
    this.popups = this.popups.filter((p) => (p.t -= 1 / 60) > 0);
    for (const p of this.popups) {
      outlineText(ctx, p.text, p.x, Math.round(p.y - (1.1 - p.t) * 14), p.color, 8, 'left');
    }
  }

  drawBanner(match) {
    const bn = match.banner;
    if (!bn) return;
    const ctx = this.ctx;
    const k = Math.min(1, (bn.duration - bn.t) * 8);
    const y = 84;
    const w = Math.round(VIEW_W * k);
    ctx.fillStyle = 'rgba(27,16,36,0.72)';
    ctx.fillRect((VIEW_W - w) / 2, y - 15, w, 28);
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect((VIEW_W - w) / 2, y - 15, w, 1);
    ctx.fillRect((VIEW_W - w) / 2, y + 12, w, 1);
    if (k >= 1) outlineText(ctx, bn.text, VIEW_W / 2, y + 7, '#ffd23a', 16);
  }
}

// ───────────── ponton, lignes et structure du panier ─────────────

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function tone(c, k) {
  const [r, g, b] = hex(c);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function drawDeck(g, court) {
  const r = seeded(42);
  const top = FLOOR_TOP - 6;
  // poutre arrière
  g.fillStyle = tone(court.deckDark, 0.7);
  g.fillRect(0, top - 2, VIEW_W, 5);
  g.fillStyle = tone(court.deck, 1.15);
  g.fillRect(0, top - 2, VIEW_W, 1);
  // planches : plus fines au fond, plus larges devant
  let y = top + 3;
  let h = 4;
  let row = 0;
  while (y < VIEW_H) {
    const hh = Math.floor(h);
    let x = -Math.floor(r() * 80);
    while (x < VIEW_W) {
      const len = 60 + Math.floor(r() * 90);
      const k = 0.88 + r() * 0.24 - (row % 2) * 0.04;
      g.fillStyle = tone(court.deck, k);
      g.fillRect(x, y, len, hh);
      g.fillStyle = tone(court.deck, k * 1.12);
      g.fillRect(x, y, len, 1);
      // veines du bois
      g.fillStyle = tone(court.deck, k * 0.85);
      for (let i = 0; i < len / 14; i++) {
        const vx = x + Math.floor(r() * len);
        const vy = y + 1 + Math.floor(r() * Math.max(1, hh - 2));
        g.fillRect(vx, vy, 3 + Math.floor(r() * 8), 1);
      }
      // joint et clous
      g.fillStyle = tone(court.deckDark, 0.6);
      g.fillRect(x + len - 1, y, 1, hh);
      if (hh >= 5) {
        g.fillStyle = tone(court.deckDark, 0.55);
        g.fillRect(x + len - 4, y + 1, 1, 1);
        g.fillRect(x + len - 4, y + hh - 2, 1, 1);
      }
      x += len;
    }
    g.fillStyle = tone(court.deckDark, 0.55);
    g.fillRect(0, y + hh - 1, VIEW_W, 1);
    y += hh;
    h = Math.min(10, h + 0.5);
    row++;
  }
  // lumière du couchant sur le bois
  const grd = g.createLinearGradient(0, top, 0, VIEW_H);
  grd.addColorStop(0, 'rgba(255,190,120,0.18)');
  grd.addColorStop(1, 'rgba(40,10,40,0.22)');
  g.fillStyle = grd;
  g.fillRect(0, top, VIEW_W, VIEW_H - top);
  // poteaux d'amarrage au fond du ponton
  for (const px of [18, 132, 246, 358]) {
    const ph = 16 + Math.floor(r() * 5);
    g.fillStyle = INK;
    g.fillRect(px - 1, top - ph - 1, 9, ph + 2);
    g.fillStyle = tone(court.deckDark, 0.85);
    g.fillRect(px, top - ph, 7, ph);
    g.fillStyle = tone(court.deck, 1.1);
    g.fillRect(px, top - ph, 2, ph);
    g.fillStyle = tone(court.deck, 1.25);
    g.fillRect(px, top - ph, 7, 2);
    g.fillStyle = tone(court.deckDark, 0.55);
    g.fillRect(px + 5, top - ph + 2, 2, ph - 2);
  }
}

function drawCourtLines(g) {
  const col = 'rgba(244,234,212,0.82)';
  const dot = (x, z) => {
    const t = z > 55 ? 2 : 1;
    g.fillRect(Math.round(x), Math.round(groundY(z)), t, t);
  };
  g.fillStyle = col;
  // bords du terrain
  for (let x = COURT.minX - 10; x <= COURT.maxX; x++) {
    dot(x, 0);
    dot(x, 100);
  }
  // ligne de fond
  for (let z = 0; z <= 100; z += 0.5) dot(COURT.maxX, z);
  // raquette
  const kx = HOOP.x - 72;
  g.fillStyle = 'rgba(120,30,30,0.16)';
  g.fillRect(kx, groundY(HOOP.z - 22), COURT.maxX - kx, 44);
  g.fillStyle = col;
  for (let x = kx; x <= COURT.maxX; x++) {
    dot(x, HOOP.z - 22);
    dot(x, HOOP.z + 22);
  }
  for (let z = HOOP.z - 22; z <= HOOP.z + 22; z += 0.5) dot(kx, z);
  // demi-cercle de lancer franc
  for (let a = Math.PI / 2; a <= (Math.PI * 3) / 2; a += 0.01) {
    dot(kx + Math.cos(a) * 31, HOOP.z + (Math.sin(a) * 31) / DEPTH_FACTOR);
  }
  // arc à 3 points
  for (let a = -Math.PI / 2; a <= Math.PI / 2; a += 0.004) {
    const z = HOOP.z + (Math.sin(a) * THREE_POINT_RADIUS) / DEPTH_FACTOR;
    if (z < 0 || z > 100) continue;
    dot(HOOP.x - Math.cos(a) * THREE_POINT_RADIUS, z);
  }
  // rond central, à gauche
  for (let a = -Math.PI / 2; a <= Math.PI / 2; a += 0.01) {
    dot(COURT.minX - 10 + Math.cos(a) * 42, 50 + (Math.sin(a) * 42) / DEPTH_FACTOR);
  }
}

function drawHoopStructure(g) {
  const base = groundY(HOOP.z);
  const rimY = base - HOOP.height;
  const px = HOOP.boardX + 24;
  // socle
  g.fillStyle = INK;
  g.fillRect(px - 8, base - 6, 20, 8);
  g.fillStyle = '#3c4a6a';
  g.fillRect(px - 7, base - 5, 18, 6);
  g.fillStyle = '#5b6c92';
  g.fillRect(px - 7, base - 5, 18, 1);
  // poteau
  const poleTop = rimY - 30;
  g.fillStyle = INK;
  g.fillRect(px - 1, poleTop - 1, 7, base - poleTop);
  g.fillStyle = '#56637e';
  g.fillRect(px, poleTop, 5, base - poleTop - 5);
  g.fillStyle = '#8fa0bd';
  g.fillRect(px, poleTop, 1, base - poleTop - 5);
  // bras et renfort
  const armY = rimY - 16;
  g.fillStyle = INK;
  g.fillRect(HOOP.boardX + 6, armY - 1, px - HOOP.boardX - 6, 5);
  g.fillStyle = '#56637e';
  g.fillRect(HOOP.boardX + 6, armY, px - HOOP.boardX - 6, 3);
  g.fillStyle = '#8fa0bd';
  g.fillRect(HOOP.boardX + 6, armY, px - HOOP.boardX - 6, 1);
  for (let i = 0; i < 16; i++) {
    g.fillStyle = INK;
    g.fillRect(HOOP.boardX + 8 + i, armY + 3 + i, 2, 2);
    g.fillStyle = '#56637e';
    g.fillRect(HOOP.boardX + 8 + i, armY + 3 + i, 1, 1);
  }
  // planche
  const bx = HOOP.boardX - 2;
  const bt = rimY - 32;
  const bw = 10;
  const bh = 36;
  g.fillStyle = INK;
  g.fillRect(bx - 1, bt - 1, bw + 2, bh + 2);
  g.fillStyle = '#d8dce6';
  g.fillRect(bx, bt, bw, bh);
  g.fillStyle = '#ffffff';
  g.fillRect(bx + 1, bt + 1, bw - 3, bh - 2);
  g.fillStyle = '#c83a2a';
  g.fillRect(bx + 2, rimY - 14, 5, 1);
  g.fillRect(bx + 2, rimY - 3, 5, 1);
  g.fillRect(bx + 2, rimY - 14, 1, 12);
  g.fillRect(bx + 6, rimY - 14, 1, 12);
  // support du cercle
  g.fillStyle = INK;
  g.fillRect(HOOP.x + 8, rimY - 2, bx - HOOP.x - 8, 4);
  g.fillStyle = '#d04a18';
  g.fillRect(HOOP.x + 8, rimY - 1, bx - HOOP.x - 8, 2);
}

// ───────────── petits outils ─────────────

function panel(ctx, x, y, w, h, strong = false) {
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y, w + 2, h);
  ctx.fillRect(x, y - 1, w, h + 2);
  ctx.fillStyle = strong ? '#e8e2f4' : '#b9b1cc';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#241a38';
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  ctx.fillStyle = '#2f2448';
  ctx.fillRect(x + 3, y + 3, w - 6, 2);
}

function text(ctx, s, x, y, color) {
  ctx.fillStyle = INK;
  ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function outlineText(ctx, s, x, y, color, size, align = 'center') {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  s = plain(s);
  ctx.fillStyle = INK;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [2, 2]]) ctx.fillText(s, x + dx, y + dy);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function shadow(ctx, x, z, r) {
  ctx.fillStyle = 'rgba(30,10,30,0.35)';
  const y = Math.round(groundY(z));
  r = Math.max(2, Math.round(r));
  ctx.fillRect(Math.round(x - r), y - 1, r * 2, 3);
  ctx.fillRect(Math.round(x - r + 2), y - 2, r * 2 - 4, 5);
}

function ring(ctx, x, y, rx, ry) {
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    ctx.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 2, 1);
  }
}
