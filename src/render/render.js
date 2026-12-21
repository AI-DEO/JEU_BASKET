// Dessin du match en 480 × 270. Phase 1 : formes simples, l'habillage pixel art arrive en phase 3.
import { VIEW_W, VIEW_H, FLOOR_TOP, HOOP, THREE_POINT_RADIUS, DEPTH_FACTOR, COURT, groundY } from '../physics/court.js';
import { formatClock, PHASE } from '../game/rules.js';
import { HUMAN_TEAM } from '../game/match.js';

const FONT = '"PressStart", monospace';

// La police pixel n'a pas les majuscules accentuées : on les retire pour le dessin.
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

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
    this.netWobble = 0;
    this.shake = 0;
  }

  /** Le décor ne bouge pas : on le dessine une fois dans une image cachée. */
  buildBackground(court) {
    const c = document.createElement('canvas');
    c.width = VIEW_W;
    c.height = VIEW_H;
    const g = c.getContext('2d');
    // ciel en bandes (dégradé « pixel »)
    const bands = 12;
    for (let i = 0; i < bands; i++) {
      g.fillStyle = mix(court.skyTop, court.skyBottom, i / (bands - 1));
      g.fillRect(0, 24 + i * 8, VIEW_W, 8);
    }
    // soleil
    g.fillStyle = '#fff3c4';
    pixelDisc(g, 360, 100, 16);
    // décor du Bassin
    drawScenery(g, court);
    // eau
    g.fillStyle = court.water;
    g.fillRect(0, 118, VIEW_W, FLOOR_TOP - 118);
    g.fillStyle = court.waterLight;
    for (let y = 122; y < FLOOR_TOP - 2; y += 6) {
      for (let x = (y * 7) % 23; x < VIEW_W; x += 23) g.fillRect(x, y, 8, 1);
    }
    // ponton (le terrain)
    for (let z = 0; z < VIEW_H - FLOOR_TOP; z += 6) {
      g.fillStyle = (z / 6) % 2 ? court.deck : court.deckDark;
      g.fillRect(0, FLOOR_TOP + z, VIEW_W, 6);
    }
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let z = 0; z < VIEW_H - FLOOR_TOP; z += 6) {
      for (let x = ((z / 6) % 3) * 31; x < VIEW_W; x += 93) g.fillRect(x, FLOOR_TOP + z, 1, 6);
    }
    g.fillStyle = court.deckDark;
    g.fillRect(0, FLOOR_TOP - 3, VIEW_W, 3);

    // lignes du terrain
    g.fillStyle = 'rgba(255,255,255,0.75)';
    // ligne de fond
    g.fillRect(COURT.maxX, groundY(0), 1, 100);
    // raquette
    const kx = HOOP.x - 72;
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(kx, groundY(HOOP.z - 22), COURT.maxX - kx, 44);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(kx, groundY(HOOP.z - 22), COURT.maxX - kx, 1);
    g.fillRect(kx, groundY(HOOP.z + 22), COURT.maxX - kx, 1);
    g.fillRect(kx, groundY(HOOP.z - 22), 1, 44);
    // arc à 3 points
    for (let a = -Math.PI / 2; a <= Math.PI / 2; a += 0.004) {
      const x = HOOP.x - Math.cos(a) * THREE_POINT_RADIUS;
      const z = HOOP.z + (Math.sin(a) * THREE_POINT_RADIUS) / DEPTH_FACTOR;
      if (z < 0 || z > 100) continue;
      g.fillRect(Math.round(x), Math.round(groundY(z)), 1, 1);
    }
    // nom du terrain, discret
    g.font = `8px ${FONT}`;
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.textAlign = 'left';
    g.fillText(plain(court.name).toUpperCase(), 8, VIEW_H - 6);
    this.bg = c;
  }

  draw(match, view) {
    const ctx = this.ctx;
    const key = match.teams[HUMAN_TEAM].id;
    if (this.bgKey !== key) {
      this.buildBackground(match.teams[HUMAN_TEAM].court);
      this.bgKey = key;
    }
    this.consumeEvents(match);

    ctx.save();
    if (this.shake > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * this.shake * 6), Math.round((Math.random() - 0.5) * this.shake * 6));
      this.shake = Math.max(0, this.shake - 1 / 30);
    }
    ctx.drawImage(this.bg, 0, 0);
    this.drawWaves(match.time);

    // repère de la ligne à 3 points qui clignote quand il faut ressortir
    if (match.clearNeeded && Math.floor(match.time * 4) % 2 === 0) this.drawArcHighlight();

    // ombres
    for (const p of match.players) shadow(ctx, p.x, p.z, 7);
    const b = match.ball;
    if (b.state !== 'dead' || b.y > 0) shadow(ctx, b.x, b.z, 3);

    // ordre d'affichage selon la profondeur
    const items = match.players.map((p) => ({ z: p.z, draw: () => this.drawPlayer(match, p, view) }));
    items.push({ z: HOOP.z - 0.1, draw: () => this.drawHoopBack() });
    items.push({ z: HOOP.z + 0.1, draw: () => this.drawHoopFront() });
    items.push({ z: b.z + 0.2, draw: () => this.drawBall(b) });
    items.sort((a, c) => a.z - c.z);
    for (const it of items) it.draw();

    this.drawShotMeter(match);
    ctx.restore();

    this.drawHud(match);
    this.drawPopups();
    this.drawBanner(match);
  }

  consumeEvents(match) {
    for (const e of match.events) {
      if (e.type === 'score') {
        this.netWobble = 1;
        this.popups.push({ text: `+${e.points}`, x: HOOP.x - 6, y: groundY(HOOP.z) - HOOP.height - 14, t: 1, color: '#ffe066' });
        if (e.points === 3) this.shake = 0.3;
      } else if (e.type === 'block') {
        this.shake = 0.35;
        const p = e.player;
        this.popups.push({ text: '★', x: p.x, y: groundY(p.z) - p.y - 40, t: 0.7, color: '#fff' });
      } else if (e.type === 'needClear') {
        const p = e.player;
        this.popups.push({ text: 'RESSORS !', x: p.x - 30, y: groundY(p.z) - 44, t: 0.9, color: '#ffe066' });
      } else if (e.type === 'rim') {
        this.netWobble = 0.5;
      }
    }
    match.events.length = 0;
  }

  drawWaves(t) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 61 + t * 12) % (VIEW_W + 20)) - 10;
      const y = 124 + ((i * 13) % 28);
      ctx.fillRect(Math.round(x), y, 6, 1);
    }
  }

  drawArcHighlight() {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffe066';
    for (let a = -Math.PI / 2; a <= Math.PI / 2; a += 0.006) {
      const x = HOOP.x - Math.cos(a) * THREE_POINT_RADIUS;
      const z = HOOP.z + (Math.sin(a) * THREE_POINT_RADIUS) / DEPTH_FACTOR;
      if (z < 0 || z > 100) continue;
      ctx.fillRect(Math.round(x) - 1, Math.round(groundY(z)), 3, 1);
    }
  }

  drawPlayer(match, p, view) {
    const ctx = this.ctx;
    const kit = match.kits[p.team];
    const gx = Math.round(p.x);
    const gy = Math.round(groundY(p.z) - p.y);
    const controlled = p === match.controlled && match.mode !== 'over';

    if (controlled) {
      ctx.fillStyle = '#ffe066';
      ring(ctx, p.x, groundY(p.z), 10, 4);
    }

    const w = 12;
    const h = 26;
    const x0 = gx - w / 2;
    const bob = p.moving && p.y === 0 ? Math.floor(match.time * 10) % 2 : 0;
    const top = gy - h - bob;

    // jambes
    ctx.fillStyle = '#5a3a2a';
    const step = p.moving && p.y === 0 ? (Math.floor(match.time * 10) % 2 ? 1 : -1) : 0;
    ctx.fillRect(x0 + 2 + step, gy - 7, 3, 7);
    ctx.fillRect(x0 + 7 - step, gy - 7, 3, 7);
    // short
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(x0 + 1, gy - 12 - bob, w - 2, 6);
    // maillot
    ctx.fillStyle = kit.primary;
    ctx.fillRect(x0, top + 7, w, 10);
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(x0, top + 7, w, 1);
    // contour pour la lisibilité
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x0 - 1, top + 7, 1, 10);
    ctx.fillRect(x0 + w, top + 7, 1, 10);
    // numéro
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(x0 + 5, top + 10, 2, 5);
    if (p.index === 1) ctx.fillRect(x0 + 4, top + 10, 4, 1);
    // tête
    ctx.fillStyle = '#e8b48a';
    ctx.fillRect(x0 + 3, top, 6, 7);
    ctx.fillStyle = '#2a1a12';
    ctx.fillRect(x0 + 3, top, 6, 2);
    ctx.fillRect(p.facing > 0 ? x0 + 7 : x0 + 4, top + 3, 1, 1);
    // bras
    ctx.fillStyle = '#e8b48a';
    const armsUp = p.armsUp > 0 || p.state === 'shooting' || p.y > 4;
    if (armsUp) {
      ctx.fillRect(x0 - 2, top - 5, 2, 12);
      ctx.fillRect(x0 + w, top - 5, 2, 12);
    } else {
      ctx.fillRect(x0 - 2, top + 8, 2, 8);
      ctx.fillRect(x0 + w, top + 8, 2, 8);
    }

    if (controlled && view.showArrow) {
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(gx - 2, top - 12, 5, 2);
      ctx.fillRect(gx - 1, top - 10, 3, 2);
      ctx.fillRect(gx, top - 8, 1, 1);
    }
  }

  drawHoopBack() {
    const ctx = this.ctx;
    const gy = groundY(HOOP.z);
    const rimY = gy - HOOP.height;
    // poteau
    ctx.fillStyle = '#3a3a48';
    ctx.fillRect(HOOP.boardX + 8, rimY - 10, 4, HOOP.height + 10);
    ctx.fillRect(HOOP.boardX + 2, rimY - 10, 8, 3);
    // planche
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(HOOP.boardX, rimY - 30, 3, 36);
    ctx.fillStyle = '#c83a2a';
    ctx.fillRect(HOOP.boardX, rimY - 12, 3, 12);
    // arrière du cercle
    ctx.fillStyle = '#b8401c';
    ctx.fillRect(HOOP.x - HOOP.rimRadius, rimY - 2, HOOP.rimRadius * 2 + 1, 1);
  }

  drawHoopFront() {
    const ctx = this.ctx;
    const gy = groundY(HOOP.z);
    const rimY = gy - HOOP.height;
    // filet
    this.netWobble = Math.max(0, this.netWobble - 1 / 40);
    const wob = Math.sin(this.netWobble * 30) * this.netWobble * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i <= 4; i++) {
      const x0 = HOOP.x - HOOP.rimRadius + i * 3.5;
      for (let k = 0; k < 10; k++) {
        const t = k / 10;
        const x = x0 + (HOOP.x - x0) * t * 0.35 + wob * t;
        ctx.fillRect(Math.round(x), rimY + 1 + k, 1, 1);
      }
    }
    // avant du cercle
    ctx.fillStyle = '#ff6a2a';
    ctx.fillRect(HOOP.x - HOOP.rimRadius - 1, rimY, HOOP.rimRadius * 2 + 3, 2);
  }

  drawBall(b) {
    if (b.state === 'dead' && b.y <= 0) return;
    const ctx = this.ctx;
    const x = Math.round(b.x);
    const y = Math.round(groundY(b.z) - b.y);
    ctx.fillStyle = '#2a1408';
    ctx.fillRect(x - 3, y - 2, 7, 5);
    ctx.fillRect(x - 2, y - 3, 5, 7);
    ctx.fillStyle = '#f07c1e';
    ctx.fillRect(x - 2, y - 2, 5, 5);
    ctx.fillStyle = '#ffb05a';
    ctx.fillRect(x - 1, y - 2, 2, 1);
  }

  /** Petite barre au-dessus du tireur : relâcher quand le curseur est dans la zone verte. */
  drawShotMeter(match) {
    const p = match.controlled;
    if (!p || p.state !== 'shooting' || match.humanIsAI) return;
    const ctx = this.ctx;
    const x = Math.round(p.x) - 12;
    const y = Math.round(groundY(p.z) - p.y) - 44;
    const span = p.apex * 2;
    ctx.fillStyle = '#1a1020';
    ctx.fillRect(x - 1, y - 1, 26, 6);
    ctx.fillStyle = '#6a5a7a';
    ctx.fillRect(x, y, 24, 4);
    const zone = (0.09 / span) * 24;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(Math.round(x + 12 - zone), y, Math.max(2, Math.round(zone * 2)), 4);
    const cx = Math.min(23, Math.round((p.shotT / span) * 24));
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + cx, y - 2, 1, 8);
  }

  drawHud(match) {
    const ctx = this.ctx;
    const r = match.rules;
    ctx.fillStyle = '#1a1020';
    ctx.fillRect(0, 0, VIEW_W, 24);
    ctx.fillStyle = '#3a2850';
    ctx.fillRect(0, 22, VIEW_W, 2);

    ctx.font = `8px ${FONT}`;
    ctx.textBaseline = 'middle';
    for (let t = 0; t < 2; t++) {
      const kit = match.kits[t];
      const left = t === 0;
      const name = match.teams[t].short;
      const sx = left ? 8 : VIEW_W - 16;
      ctx.fillStyle = kit.primary;
      ctx.fillRect(sx, 7, 8, 8);
      ctx.fillStyle = kit.secondary;
      ctx.fillRect(sx, 13, 8, 2);
      ctx.textAlign = left ? 'left' : 'right';
      ctx.fillStyle = '#fff';
      ctx.fillText(plain(name), left ? 20 : VIEW_W - 20, 12);
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = '#ffe066';
      ctx.textAlign = left ? 'right' : 'left';
      ctx.fillText(String(r.score[t]), left ? 196 : VIEW_W - 196, 13);
      ctx.font = `8px ${FONT}`;
    }
    // chrono
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0c0814';
    ctx.fillRect(VIEW_W / 2 - 30, 2, 60, 20);
    if (r.phase === PHASE.GOLDEN) {
      ctx.fillStyle = '#ffd23a';
      ctx.fillText('OR', VIEW_W / 2, 9);
    } else {
      ctx.fillStyle = r.timeLeft <= 10 ? '#ff5a5a' : '#7cf0a0';
      ctx.font = `8px ${FONT}`;
      ctx.fillText(formatClock(r.timeLeft), VIEW_W / 2, 9);
    }
    // temps de possession
    if (match.mode === 'live' && r.possession !== null) {
      ctx.fillStyle = r.shotClock <= 3 ? '#ff5a5a' : '#c9b8e0';
      ctx.fillText(String(Math.ceil(r.shotClock)), VIEW_W / 2, 18);
    }
    ctx.textBaseline = 'alphabetic';

    if (match.clearNeeded && match.ball.state === 'held' && match.ball.holder.team === HUMAN_TEAM) {
      outlineText(ctx, 'RESSORS DERRIÈRE LA LIGNE À 3 PTS', VIEW_W / 2, 36, '#ffe066', 8);
    }
  }

  drawPopups() {
    const ctx = this.ctx;
    this.popups = this.popups.filter((p) => (p.t -= 1 / 60) > 0);
    for (const p of this.popups) {
      outlineText(ctx, p.text, p.x, Math.round(p.y - (1 - p.t) * 12), p.color, 8, 'left');
    }
  }

  drawBanner(match) {
    const bn = match.banner;
    if (!bn) return;
    const ctx = this.ctx;
    const k = Math.min(1, (bn.duration - bn.t) * 8);
    const y = 76;
    ctx.fillStyle = `rgba(20,10,30,${0.6 * k})`;
    ctx.fillRect(0, y - 14, VIEW_W, 26);
    outlineText(ctx, bn.text, VIEW_W / 2, y + 6, '#ffe066', 16);
  }
}

// ───────────── petits outils de dessin ─────────────

function outlineText(ctx, text, x, y, color, size, align = 'center') {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = '#1a1020';
  text = plain(text);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) ctx.fillText(text, x + dx, y + dy);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function shadow(ctx, x, z, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  const y = Math.round(groundY(z));
  ctx.fillRect(Math.round(x - r), y - 1, r * 2, 2);
  ctx.fillRect(Math.round(x - r + 2), y - 2, r * 2 - 4, 4);
}

function ring(ctx, x, y, rx, ry) {
  for (let a = 0; a < Math.PI * 2; a += 0.12) {
    ctx.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 1, 1);
  }
}

function pixelDisc(g, cx, cy, r) {
  for (let y = -r; y <= r; y++) {
    const w = Math.round(Math.sqrt(r * r - y * y));
    g.fillRect(cx - w, cy + y, w * 2, 1);
  }
}

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const A = hex(a);
  const B = hex(b);
  const r = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${r[0]},${r[1]},${r[2]})`;
}

/** Silhouettes simples des lieux du Bassin, posées sur l'horizon. */
function drawScenery(g, court) {
  const horizon = 118;
  const dark = 'rgba(40,20,50,0.55)';
  g.fillStyle = dark;
  switch (court.scenery) {
    case 'cabanes':
    case 'tchanquees': {
      const stilts = court.scenery === 'tchanquees';
      for (const [x, w] of [[40, 34], [120, 28], [300, 36], [400, 30]]) {
        const base = stilts ? horizon - 14 : horizon;
        g.fillRect(x, base - 16, w, 16);
        for (let i = 0; i < w / 2; i++) g.fillRect(x - 2 + i, base - 16 - Math.min(i, w / 2 - i) / 2, w + 4 - i * 2, 1);
        if (stilts) for (let s = x + 3; s < x + w; s += 8) g.fillRect(s, base, 2, 14);
      }
      break;
    }
    case 'pinasses':
      for (const x of [30, 150, 280, 390]) {
        g.fillRect(x, horizon - 6, 40, 6);
        g.fillRect(x + 4, horizon - 9, 32, 3);
        g.fillRect(x + 18, horizon - 28, 2, 20);
      }
      break;
    case 'phare':
      g.fillRect(0, horizon - 8, VIEW_W, 8);
      g.fillRect(100, horizon - 60, 12, 52);
      g.fillRect(97, horizon - 66, 18, 6);
      g.fillStyle = '#fff3c4';
      g.fillRect(102, horizon - 64, 8, 3);
      g.fillStyle = dark;
      for (let x = 0; x < VIEW_W; x += 14) g.fillRect(x, horizon - 14 - ((x * 7) % 9), 10, 8);
      break;
    case 'jetee':
      g.fillRect(140, horizon - 4, 200, 4);
      for (let x = 146; x < 340; x += 16) g.fillRect(x, horizon - 4, 2, 6);
      g.fillRect(330, horizon - 14, 14, 10);
      for (let x = 0; x < 120; x += 12) g.fillRect(x, horizon - 18 - ((x * 5) % 11), 10, 18);
      break;
    case 'dune':
      for (let x = 0; x < VIEW_W; x++) {
        const h = Math.max(0, 50 - Math.abs(x - 150) * 0.28);
        g.fillRect(x, horizon - h, 1, h);
      }
      g.fillStyle = 'rgba(255,240,200,0.5)';
      g.fillRect(320, horizon - 3, 60, 3);
      break;
    default:
      break;
  }
}
