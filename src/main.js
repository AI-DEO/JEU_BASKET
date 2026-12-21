// Démarrage, écrans et boucle de jeu à pas de temps fixe.
import { TEAMS, teamById, randomOpponent } from './data/teams.js';
import { Match, HUMAN_TEAM } from './game/match.js';
import { Renderer, preloadCourts } from './render/render.js';
import { Input } from './input/input.js';
import { VIEW_W, VIEW_H } from './physics/court.js';

const STEP = 1 / 60;
const $ = (id) => document.getElementById(id);
// la police pixel n'a pas les majuscules accentuées
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const canvas = $('screen');
const renderer = new Renderer(canvas);
const input = new Input({
  stickZone: $('stick-zone'),
  stickBase: $('stick-base'),
  stickKnob: $('stick-knob'),
  buttons: { shoot: $('btn-shoot'), pass: $('btn-pass'), jump: $('btn-jump') },
});

const state = {
  screen: 'home',
  home: null,
  away: null,
  level: 'medium',
  match: null,
  paused: false,
  pickingOpponent: false,
};

const QUOTES_WIN = [
  'Gavé beau ce match !',
  'Même pas besoin de chocolatine pour ça.',
  'Pas pressé, mais efficace.',
  'Ça, c’est du basket de ponton.',
];
const QUOTES_LOSE = [
  'Retourne à Paris, on t’a vu.',
  'Il t’a volé le match comme une frite.',
  'La marée remonte, toi pas.',
  'Allez, une petite douzaine et on y retourne.',
];

// ───────────── écrans ─────────────

function show(name) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== `screen-${name}`;
  state.screen = name;
  const inMatch = name === 'match' || name === 'pause';
  $('controls').hidden = !inMatch;
  input.enabled = name === 'match';
  if (name !== 'match') input.reset();
}

function buildCards() {
  const box = $('team-cards');
  box.innerHTML = '';
  for (const t of TEAMS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card';
    b.dataset.id = t.id;
    const j = document.createElement('span');
    j.className = 'jersey';
    j.style.background = t.colors.primary;
    j.style.setProperty('--c2', t.colors.secondary);
    const txt = document.createElement('span');
    const name = document.createElement('b');
    name.textContent = t.name;
    const info = document.createElement('small');
    info.textContent = `${t.strength} · ${t.court.name}`;
    txt.append(name, info);
    b.append(j, txt);
    b.addEventListener('click', () => pickTeam(t.id));
    box.append(b);
  }
}

function openTeamScreen(opponent) {
  state.pickingOpponent = opponent;
  $('team-title').textContent = opponent ? "Choisis l'adversaire" : 'Choisis ton équipe';
  $('team-random').hidden = !opponent;
  for (const c of document.querySelectorAll('.card')) {
    c.disabled = opponent && c.dataset.id === state.home.id;
  }
  show('team');
}

function pickTeam(id) {
  if (!state.pickingOpponent) {
    state.home = teamById(id);
    openTeamScreen(true);
  } else {
    state.away = teamById(id);
    show('level');
  }
}

function startMatch() {
  state.match = new Match({ home: state.home, away: state.away, level: state.level });
  state.paused = false;
  show('match');
  last = performance.now();
  acc = 0;
}

function pause() {
  if (state.screen !== 'match') return;
  state.paused = true;
  show('pause');
}

function resume() {
  state.paused = false;
  show('match');
  last = performance.now();
  acc = 0;
}

function showEnd() {
  const m = state.match;
  const r = m.rules;
  const won = r.winner === HUMAN_TEAM;
  $('end-title').textContent = won ? 'Victoire !' : 'Défaite…';
  $('end-score').textContent = `${plain(m.teams[0].short)} ${r.score[0]} - ${r.score[1]} ${plain(m.teams[1].short)}`;
  const rows = [
    ['', plain(m.teams[0].short), plain(m.teams[1].short)],
    ['Paniers', r.stats[0].baskets, r.stats[1].baskets],
    ['3 points', r.stats[0].threes, r.stats[1].threes],
    ['Contres', r.stats[0].blocks, r.stats[1].blocks],
    ['Interceptions', r.stats[0].steals, r.stats[1].steals],
  ];
  const table = $('end-stats');
  table.innerHTML = '';
  rows.forEach((row, i) => {
    const tr = document.createElement('tr');
    for (const cell of row) {
      const td = document.createElement(i === 0 ? 'th' : 'td');
      td.textContent = String(cell);
      tr.append(td);
    }
    table.append(tr);
  });
  const pool = won ? QUOTES_WIN : QUOTES_LOSE;
  $('end-quote').textContent = `« ${pool[Math.floor(Math.random() * pool.length)]} »`;
  show('end');
}

// ───────────── boutons des écrans ─────────────

$('go-play').addEventListener('click', () => openTeamScreen(false));
$('team-back').addEventListener('click', () => (state.pickingOpponent ? openTeamScreen(false) : show('home')));
$('team-random').addEventListener('click', () => {
  state.away = randomOpponent(state.home.id);
  show('level');
});
for (const b of document.querySelectorAll('.level')) {
  b.addEventListener('click', () => {
    state.level = b.dataset.level;
    startMatch();
  });
}
$('level-back').addEventListener('click', () => openTeamScreen(true));
$('btn-pause').addEventListener('click', () => (state.screen === 'match' ? pause() : resume()));
$('pause-resume').addEventListener('click', resume);
$('pause-restart').addEventListener('click', startMatch);
$('pause-quit').addEventListener('click', () => show('home'));
$('end-again').addEventListener('click', startMatch);
$('end-teams').addEventListener('click', () => openTeamScreen(false));
input.onPause = () => (state.screen === 'match' ? pause() : state.screen === 'pause' ? resume() : null);

// pause automatique quand on quitte l'onglet ou qu'un appel arrive
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('pagehide', pause);

// pas de zoom ni de défilement
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ───────────── taille de l'écran ─────────────

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const scale = Math.min(w / VIEW_W, h / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ───────────── boucle ─────────────

let last = performance.now();
let acc = 0;

function updateButtons(m) {
  const b = m.ball;
  const attacking = (b.state === 'held' && b.holder.team === HUMAN_TEAM) || (b.state === 'pass' && b.passTo.team === HUMAN_TEAM);
  const pass = $('btn-pass');
  const label = attacking || m.mode !== 'live' ? 'PASSE' : 'CONTRE';
  if (pass.textContent !== label) {
    pass.textContent = label;
    pass.classList.toggle('contre', label === 'CONTRE');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const m = state.match;
  if (!m || (state.screen !== 'match' && state.screen !== 'pause' && state.screen !== 'end')) {
    drawIdle(now);
    return;
  }
  if (state.screen === 'match' && !state.paused) {
    acc += Math.min(0.25, (now - last) / 1000);
    while (acc >= STEP) {
      m.update(STEP, input.consume());
      acc -= STEP;
    }
    updateButtons(m);
    if (m.mode === 'over' && m.overTimer > 2.2) showEnd();
  }
  last = now;
  renderer.draw(m, { showArrow: true });
}

// derrière les menus, on fait tourner un petit match entre ordinateurs
let demo = null;
function drawIdle(now) {
  if (!demo || demo.mode === 'over') {
    const a = TEAMS[Math.floor(Math.random() * TEAMS.length)];
    demo = new Match({ home: a, away: randomOpponent(a.id), level: 'medium', humanIsAI: true, duration: 60 });
  }
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    demo.update(STEP);
    acc -= STEP;
  }
  renderer.draw(demo, { showArrow: false });
}

preloadCourts();
buildCards();
show('home');
document.fonts?.load('8px "PressStart"').finally(() => requestAnimationFrame(frame));
