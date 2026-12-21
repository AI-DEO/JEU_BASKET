import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/game/match.js';
import { TEAMS } from '../src/data/teams.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function play(m, maxSeconds = 400) {
  const points = [0, 0];
  for (let i = 0; i < maxSeconds * 60 && m.mode !== 'over'; i++) {
    m.update(1 / 60);
    for (const e of m.events) if (e.type === 'score') points[e.team] += e.points;
    m.events.length = 0;
  }
  return points;
}

test('un match complet entre ordinateurs se termine et le score est juste', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const m = new Match({ home: TEAMS[seed % 6], away: TEAMS[(seed + 2) % 6], level: 'medium', humanIsAI: true, rand: seeded(seed) });
    const points = play(m);
    assert.equal(m.mode, 'over', `match ${seed} pas terminé`);
    assert.ok(m.rules.finished);
    assert.deepEqual(m.rules.score, points, 'le tableau doit correspondre aux paniers marqués');
    assert.notEqual(m.rules.score[0], m.rules.score[1], 'pas de match nul');
    assert.ok(m.rules.score[0] + m.rules.score[1] > 0, 'il y a des paniers');
  }
});

test('le niveau Difficile bat largement le niveau Facile sur plusieurs matchs', () => {
  let diff = 0;
  for (let seed = 10; seed < 16; seed++) {
    const easy = new Match({ home: TEAMS[0], away: TEAMS[1], level: 'easy', humanIsAI: true, rand: seeded(seed) });
    play(easy);
    const hard = new Match({ home: TEAMS[0], away: TEAMS[1], level: 'hard', humanIsAI: true, rand: seeded(seed) });
    play(hard);
    diff += (hard.rules.score[1] - hard.rules.score[0]) - (easy.rules.score[1] - easy.rules.score[0]);
  }
  assert.ok(diff > 0, `écart cumulé ${diff}`);
});

test('égalité à la fin : panier en or', () => {
  const m = new Match({ home: TEAMS[0], away: TEAMS[1], humanIsAI: true, rand: seeded(3), duration: 5 });
  m.rules.score = [4, 4];
  m.rules.timeLeft = 0;
  m.ball.state = 'dead';
  m.mode = 'live';
  m.onTimeUp();
  assert.equal(m.rules.phase, 'golden');
  play(m);
  assert.equal(m.mode, 'over');
  assert.equal(Math.abs(m.rules.score[0] - m.rules.score[1]) >= 2, true);
});

test('chaque équipe a un total de qualités de 16', () => {
  for (const t of TEAMS) {
    const s = t.stats;
    assert.equal(s.speed + s.shot2 + s.shot3 + s.jump + s.defense, 16, t.id);
  }
});
