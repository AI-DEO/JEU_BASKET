import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MatchRules, PHASE, formatClock } from '../src/game/rules.js';

test('le chrono part de 2 minutes et descend seulement quand le jeu tourne', () => {
  const r = new MatchRules();
  assert.equal(r.timeLeft, 120);
  r.tick(1, { running: false });
  assert.equal(r.timeLeft, 120);
  r.tick(1.5, { running: true });
  assert.equal(r.timeLeft, 118.5);
});

test('la fin du chrono est signalée une seule fois', () => {
  const r = new MatchRules({ duration: 1 });
  assert.deepEqual(r.tick(0.6, { running: true }), []);
  assert.deepEqual(r.tick(0.6, { running: true }), ['timeUp']);
  assert.deepEqual(r.tick(0.6, { running: true }), []);
  assert.equal(r.timeLeft, 0);
});

test('paniers à 2 et 3 points', () => {
  const r = new MatchRules();
  r.registerBasket(0, 2);
  r.registerBasket(0, 3);
  r.registerBasket(1, 2);
  assert.deepEqual(r.score, [5, 2]);
  assert.equal(r.stats[0].baskets, 2);
  assert.equal(r.stats[0].threes, 1);
});

test('un panier ne peut valoir que 2 ou 3 points', () => {
  const r = new MatchRules();
  assert.throws(() => r.registerBasket(0, 1));
  assert.throws(() => r.registerBasket(0, 4));
});

test('temps de possession : 12 secondes, puis violation', () => {
  const r = new MatchRules();
  r.setPossession(1);
  assert.equal(r.shotClock, 12);
  assert.deepEqual(r.tick(11.9, { running: true }), []);
  assert.deepEqual(r.tick(0.2, { running: true }), ['shotClockViolation']);
});

test('le temps de possession ne descend pas pendant un tir', () => {
  const r = new MatchRules();
  r.setPossession(0);
  r.tick(5, { running: true, shotClockRunning: false });
  assert.equal(r.shotClock, 12);
  assert.equal(r.timeLeft, 115);
});

test('changer de possession remet 12 secondes', () => {
  const r = new MatchRules();
  r.setPossession(0);
  r.tick(8, { running: true });
  r.setPossession(1);
  assert.equal(r.shotClock, 12);
});

test("fin du temps réglementaire : le meilleur score gagne", () => {
  const r = new MatchRules();
  r.registerBasket(1, 3);
  assert.equal(r.endRegulation(), 'finished');
  assert.equal(r.winner, 1);
  assert.equal(r.finished, true);
});

test('égalité : prolongation « panier en or », le premier panier gagne', () => {
  const r = new MatchRules({ duration: 1 });
  r.registerBasket(0, 2);
  r.registerBasket(1, 2);
  r.tick(2, { running: true });
  assert.equal(r.endRegulation(), 'golden');
  assert.equal(r.phase, PHASE.GOLDEN);
  // le chrono ne bouge plus en prolongation
  assert.deepEqual(r.tick(10, { running: true }).filter((e) => e === 'timeUp'), []);
  const ends = r.registerBasket(1, 3);
  assert.equal(ends, true);
  assert.equal(r.winner, 1);
  assert.deepEqual(r.score, [2, 5]);
});

test("après la fin du match, plus aucun panier n'est compté", () => {
  const r = new MatchRules();
  r.registerBasket(0, 2);
  r.endRegulation();
  r.registerBasket(1, 3);
  assert.deepEqual(r.score, [2, 0]);
});

test('affichage du chrono', () => {
  assert.equal(formatClock(120), '2:00');
  assert.equal(formatClock(84.2), '1:25');
  assert.equal(formatClock(9.01), '0:10');
  assert.equal(formatClock(0), '0:00');
});
