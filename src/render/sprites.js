// Sprites des joueurs, dessinés pixel par pixel en code.
// Chaque image est construite une fois (pose + couleurs), avec contour sombre et ombrage,
// puis gardée en cache. Taille : 32 × 50 pixels, pieds au centre en bas.

export const SPRITE_W = 32;
export const SPRITE_H = 50;
export const FOOT_X = 16;
export const FOOT_Y = 49;

const OUTLINE = [27, 16, 36, 255];

export const SKINS = [
  { skin: '#f2c7a1', hair: '#6b3b1f', style: 'short' },
  { skin: '#5a3420', hair: '#1a0f0a', style: 'afro' },
  { skin: '#d79b6e', hair: '#2a1a12', style: 'pony' },
  { skin: '#8a5434', hair: '#1a0f0a', style: 'buzz' },
  { skin: '#f6d2b0', hair: '#e0b050', style: 'bun' },
  { skin: '#b0754c', hair: '#3a2416', style: 'curly' },
  { skin: '#7a4a2c', hair: '#120a06', style: 'short' },
  { skin: '#e8b48a', hair: '#a0401e', style: 'pony' },
];

// ───────── couleurs ─────────

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function shade(c, k) {
  return [Math.round(c[0] * k), Math.round(c[1] * k), Math.round(c[2] * k), 255];
}

function lighten(c, k) {
  return [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k, 255].map(Math.round);
}

function luminance(c) {
  return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
}

// ───────── tampon de pixels ─────────

class Buf {
  constructor() {
    this.px = new Array(SPRITE_W * SPRITE_H).fill(null);
  }
  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= SPRITE_W || y >= SPRITE_H) return;
    this.px[y * SPRITE_W + x] = c;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= SPRITE_W || y >= SPRITE_H) return null;
    return this.px[y * SPRITE_W + x];
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  /** Trait épais entre deux points (tampon carré à chaque pas). */
  line(a, b, w, c) {
    const [x0, y0] = a;
    const [x1, y1] = b;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const o = Math.floor((w - 1) / 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      this.rect(x - o, y - o, w, w, c);
    }
  }
}

// ───────── poses ─────────
// Une pose donne : dy (décalage du haut du corps), bras arrière/avant [épaule, coude, main],
// jambes arrière/avant [hanche, genou, pied].

function base(dy = 0) {
  return {
    dy,
    armB: [[12, 19 + dy], [11, 24 + dy], [11, 29 + dy]],
    armF: [[19, 19 + dy], [21, 24 + dy], [21, 29 + dy]],
    legB: [[14, 34 + dy], [13, 40 + Math.ceil(dy / 2)], [13, 46]],
    legF: [[18, 34 + dy], [19 + (dy ? 1 : 0), 40 + Math.ceil(dy / 2)], [19, 46]],
  };
}

function runPose(f, dribble) {
  const a = (f / 6) * Math.PI * 2;
  const s = Math.sin(a);
  const dy = Math.abs(Math.cos(a)) > 0.7 ? 1 : 0;
  const leg = (sign) => {
    const k = s * sign;
    const hip = [sign > 0 ? 18 : 14, 34 + dy];
    const foot = [16 + Math.round(7 * k), 46 - Math.round(Math.max(0, -k) * 5)];
    const knee = [Math.round((hip[0] + foot[0]) / 2 + 2 + Math.max(0, k) * 2), 40 - Math.round(Math.max(0, k) * 2)];
    return [hip, knee, foot];
  };
  const p = {
    dy,
    legF: leg(1),
    legB: leg(-1),
    armF: [[19, 19 + dy], [Math.round(19 - 4 * s), 24 + dy], [Math.round(22 - 4 * s), 27 + dy]],
    armB: [[12, 19 + dy], [Math.round(12 + 4 * s), 24 + dy], [Math.round(15 + 4 * s), 27 + dy]],
  };
  if (dribble) p.armF = [[19, 19 + dy], [22, 24 + dy], [25, 28 + dy]];
  return p;
}

const POSES = {
  idle: (f) => base(f % 2),
  hold: (f) => {
    const p = base(f % 2);
    p.armF = [[19, 19 + p.dy], [22, 24 + p.dy], [25, 28 + p.dy]];
    return p;
  },
  run: (f) => runPose(f, false),
  dribble: (f) => runPose(f, true),
  crouch: () => {
    const p = base(3);
    p.armF = [[19, 22], [22, 25], [23, 21]];
    p.armB = [[12, 22], [14, 25], [20, 21]];
    p.legB = [[14, 37], [11, 42], [13, 46]];
    p.legF = [[18, 37], [22, 42], [19, 46]];
    return p;
  },
  shoot: () => ({
    dy: -1,
    armF: [[19, 18], [22, 11], [21, 5]],
    armB: [[12, 18], [15, 11], [18, 5]],
    legB: [[14, 33], [14, 39], [12, 45]],
    legF: [[18, 33], [19, 39], [17, 45]],
  }),
  block: () => ({
    dy: -1,
    armF: [[19, 18], [20, 10], [21, 3]],
    armB: [[12, 18], [12, 10], [12, 3]],
    legB: [[14, 33], [12, 39], [12, 45]],
    legF: [[18, 33], [21, 38], [19, 44]],
  }),
  jump: () => ({
    dy: -1,
    armF: [[19, 18], [23, 14], [25, 9]],
    armB: [[12, 18], [9, 14], [8, 9]],
    legB: [[14, 33], [12, 38], [13, 44]],
    legF: [[18, 33], [22, 38], [20, 43]],
  }),
  defend: (f) => {
    const dy = 2 + (f % 2);
    return {
      dy,
      armF: [[19, 20 + dy], [24, 22 + dy], [27, 20 + dy]],
      armB: [[12, 20 + dy], [8, 22 + dy], [5, 20 + dy]],
      legB: [[14, 34 + dy], [11, 41], [11, 46]],
      legF: [[18, 34 + dy], [21, 41], [21, 46]],
    };
  },
  contest: () => ({
    dy: 2,
    armF: [[19, 21], [23, 15], [25, 9]],
    armB: [[12, 21], [9, 15], [7, 9]],
    legB: [[14, 36], [11, 41], [11, 46]],
    legF: [[18, 36], [21, 41], [21, 46]],
  }),
  cheer: (f) => {
    const dy = f % 2 ? -1 : 0;
    return {
      dy,
      armF: [[19, 19 + dy], [22, 12 + dy], [24, 5 + dy]],
      armB: [[12, 19 + dy], [9, 12 + dy], [7, 5 + dy]],
      legB: [[14, 34 + dy], [13, 40], [13, 46]],
      legF: [[18, 34 + dy], [19, 40], [19, 46]],
    };
  },
  sad: (f) => {
    const p = base(1 + (f % 2));
    p.armF = [[19, 21], [20, 26], [20, 31]];
    p.armB = [[12, 21], [12, 26], [12, 31]];
    return p;
  },
};

export const FRAME_COUNT = { idle: 2, hold: 2, run: 6, dribble: 6, crouch: 1, shoot: 1, block: 1, jump: 1, defend: 2, contest: 1, cheer: 2, sad: 2 };

// ───────── dessin d'une image ─────────

function paint(pose, look) {
  const b = new Buf();
  const skin = rgb(look.skin);
  const skinB = shade(skin, 0.78);
  const hair = rgb(look.hair);
  const jersey = rgb(look.primary);
  const trim = rgb(look.secondary);
  const jerseyB = shade(jersey, 0.8);
  const sock = [240, 236, 226, 255];
  const shoe = luminance(trim) > 200 ? [40, 34, 50, 255] : trim;
  const shoeSole = [235, 230, 220, 255];
  const dy = pose.dy;

  const leg = (L, back) => {
    const sk = back ? skinB : skin;
    b.line(L[0], L[1], 4, sk);
    b.line(L[1], [L[2][0], L[2][1] - 3], 3, sk);
    b.line([L[2][0], L[2][1] - 3], L[2], 3, back ? shade(sock, 0.85) : sock);
    // chaussure
    const [fx, fy] = L[2];
    b.rect(fx - 1, fy + 1, 5, 1, back ? shade(shoe, 0.8) : shoe);
    b.rect(fx - 1, fy + 2, 5, 1, shoeSole);
    b.rect(fx - 1, fy, 3, 1, back ? shade(shoe, 0.8) : shoe);
  };
  const arm = (A, back) => {
    const sk = back ? skinB : skin;
    b.line(A[0], A[1], 3, sk);
    b.line(A[1], A[2], 3, sk);
    b.rect(A[2][0] - 1, A[2][1] - 1, 3, 3, back ? skinB : lighten(skin, 0.08));
  };

  arm(pose.armB, true);
  leg(pose.legB, true);
  leg(pose.legF, false);

  // short
  b.rect(10, 28 + dy, 12, 7, jersey);
  b.rect(10, 34 + dy, 12, 1, trim);
  b.rect(20, 28 + dy, 2, 7, trim);
  b.rect(15, 32 + dy, 1, 3, jerseyB);
  // maillot
  b.rect(11, 17 + dy, 10, 12, jersey);
  b.rect(10, 18 + dy, 1, 10, jersey);
  b.rect(11, 17 + dy, 2, 1, trim);
  b.rect(19, 17 + dy, 2, 1, trim);
  b.rect(14, 17 + dy, 4, 1, trim);
  b.rect(15, 18 + dy, 2, 1, trim);
  b.rect(11, 28 + dy, 10, 1, jerseyB);
  // numéro
  const num = look.number ?? 1;
  const nx = 15;
  const ny = 21 + dy;
  // numéros symétriques : ils restent lisibles quand le sprite est retourné
  if (num === 1) {
    b.rect(nx + 1, ny, 1, 5, trim);
    b.rect(nx, ny + 4, 3, 1, trim);
  } else {
    b.rect(nx, ny, 3, 5, trim);
    b.set(nx + 1, ny + 1, jersey);
    b.set(nx + 1, ny + 3, jersey);
  }
  // cou et tête
  b.rect(15, 15 + dy, 3, 2, skinB);
  b.rect(12, 7 + dy, 9, 8, skin);
  b.rect(13, 15 + dy, 7, 1, skin);
  b.set(21, 11 + dy, skin); // nez
  b.set(18, 10 + dy, [30, 20, 26, 255]); // œil
  b.set(19, 13 + dy, shade(skin, 0.7)); // bouche
  b.set(14, 11 + dy, skinB); // oreille
  b.set(14, 12 + dy, skinB);
  hairStyle(b, look.style, hair, dy);

  arm(pose.armF, false);

  // contour et ombrage
  const out = new Buf();
  for (let y = 0; y < SPRITE_H; y++) {
    for (let x = 0; x < SPRITE_W; x++) {
      const c = b.get(x, y);
      if (c) {
        const edgeR = !b.get(x + 1, y);
        const edgeB = !b.get(x, y + 1);
        out.set(x, y, edgeR || edgeB ? shade(c, 0.82) : c);
        const edgeT = !b.get(x, y - 1);
        if (edgeT && !edgeR && y < 30) out.set(x, y, lighten(c, 0.15));
      } else if (b.get(x - 1, y) || b.get(x + 1, y) || b.get(x, y - 1) || b.get(x, y + 1)) {
        out.set(x, y, OUTLINE);
      }
    }
  }
  return out;
}

function hairStyle(b, style, hair, dy) {
  const h = (x, y, w = 1, hh = 1) => b.rect(x, y + dy, w, hh, hair);
  const hl = lighten(hair, 0.25);
  switch (style) {
    case 'afro':
      h(11, 4, 11, 5);
      h(10, 5, 1, 4);
      h(12, 3, 8, 1);
      h(11, 9, 3, 3);
      b.set(15, 5 + dy, hl);
      b.set(18, 4 + dy, hl);
      break;
    case 'pony':
      h(12, 6, 9, 3);
      h(11, 7, 2, 4);
      h(9, 9, 3, 2);
      h(8, 10, 2, 4);
      b.set(16, 6 + dy, hl);
      break;
    case 'buzz':
      h(12, 6, 9, 2);
      h(12, 8, 2, 2);
      break;
    case 'bun':
      h(12, 6, 9, 3);
      h(11, 7, 2, 4);
      h(12, 3, 4, 3);
      b.set(13, 3 + dy, hl);
      b.set(17, 6 + dy, hl);
      break;
    case 'curly':
      h(11, 5, 10, 4);
      h(12, 4, 2, 1);
      h(15, 4, 2, 1);
      h(18, 4, 2, 1);
      h(11, 9, 2, 2);
      b.set(14, 6 + dy, hl);
      b.set(18, 6 + dy, hl);
      break;
    default: // short
      h(12, 5, 9, 3);
      h(11, 6, 2, 5);
      h(20, 7, 1, 1);
      b.set(15, 5 + dy, hl);
      b.set(16, 5 + dy, hl);
      break;
  }
}

// ───────── cache ─────────

const cache = new Map();

/**
 * Renvoie un canvas pour une pose donnée.
 * @param {object} look { primary, secondary, skin, hair, style, number }
 */
export function getSprite(kind, frame, look, flip) {
  const f = frame % FRAME_COUNT[kind];
  const key = `${kind}|${f}|${look.primary}|${look.secondary}|${look.skin}|${look.style}|${look.number}|${flip ? 1 : 0}`;
  let c = cache.get(key);
  if (c) return c;
  const buf = paint(POSES[kind](f), look);
  c = document.createElement('canvas');
  c.width = SPRITE_W;
  c.height = SPRITE_H;
  const g = c.getContext('2d');
  const img = g.createImageData(SPRITE_W, SPRITE_H);
  for (let y = 0; y < SPRITE_H; y++) {
    for (let x = 0; x < SPRITE_W; x++) {
      const px = buf.get(flip ? SPRITE_W - 1 - x : x, y);
      if (!px) continue;
      const i = (y * SPRITE_W + x) * 4;
      img.data[i] = px[0];
      img.data[i + 1] = px[1];
      img.data[i + 2] = px[2];
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  cache.set(key, c);
  return c;
}

/** Position de la main avant dans une pose (pour y placer le ballon), relative aux pieds. */
export function handOffset(kind) {
  if (kind === 'shoot') return { x: 4, y: -45 };
  if (kind === 'dribble' || kind === 'hold') return { x: 9, y: -21 };
  return { x: 5, y: -20 };
}

// ───────── ballon ─────────

let ballSprite = null;
export function getBall() {
  if (ballSprite) return ballSprite;
  const rows = [
    '..ooooo..',
    '.oaabaao.',
    'oaahbaaao',
    'oahabaaso',
    'obbbbbbbo',
    'oaaabaaso',
    'oaasbasso',
    '.osssbso.',
    '..ooooo..',
  ];
  const col = { o: '#2a1206', a: '#ee7a26', h: '#ffc07a', b: '#6a2a0a', s: '#b8521a' };
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 9;
  const g = c.getContext('2d');
  rows.forEach((r, y) => {
    [...r].forEach((ch, x) => {
      const k = col[ch] ? ch : null;
      if (!k) return;
      g.fillStyle = col[k];
      g.fillRect(x, y, 1, 1);
    });
  });
  ballSprite = c;
  return c;
}
