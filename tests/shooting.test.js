import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceToHoop, isThreePoint, pointsForShot, timingQuality, shotProbability } from '../src/game/shooting.js';
import { HOOP, THREE_POINT_RADIUS } from '../src/physics/court.js';

test('sous le panier : 2 points ; loin dans l’axe : 3 points', () => {
  assert.equal(pointsForShot(HOOP.x - 20, HOOP.z), 2);
  assert.equal(pointsForShot(HOOP.x - THREE_POINT_RADIUS + 1, HOOP.z), 2);
  assert.equal(pointsForShot(HOOP.x - THREE_POINT_RADIUS - 1, HOOP.z), 3);
});

test('la profondeur compte dans la distance', () => {
  assert.ok(distanceToHoop(HOOP.x - 100, HOOP.z + 40) > distanceToHoop(HOOP.x - 100, HOOP.z));
  assert.equal(isThreePoint(HOOP.x - 140, HOOP.z), false);
  assert.equal(isThreePoint(HOOP.x - 140, HOOP.z + 45), true);
});

test('relâcher au sommet du saut donne le meilleur tir', () => {
  assert.equal(timingQuality(0.3, 0.3), 1);
  assert.ok(timingQuality(0.35, 0.3) < 1);
  assert.equal(timingQuality(0.6, 0.3), 0);
  assert.equal(timingQuality(0, 0.3), 0);
});

test('la réussite baisse avec la distance, un défenseur proche et un mauvais timing', () => {
  const base = { stat: 3, timing: 1, defenderDistance: 60 };
  const near = shotProbability({ ...base, distance: 20 });
  const mid = shotProbability({ ...base, distance: 120 });
  const far = shotProbability({ ...base, distance: 200 });
  assert.ok(near > mid && mid > far);
  assert.ok(shotProbability({ ...base, distance: 120, defenderDistance: 10 }) < mid);
  assert.ok(shotProbability({ ...base, distance: 120, timing: 0 }) < mid);
});

test('une meilleure qualité de tir aide', () => {
  const p = { distance: 180, timing: 1, defenderDistance: 60 };
  assert.ok(shotProbability({ ...p, stat: 5 }) > shotProbability({ ...p, stat: 3 }));
});

test('la probabilité reste entre 2 % et 92 %', () => {
  for (const distance of [0, 50, 150, 300, 1000]) {
    for (const timing of [0, 0.5, 1]) {
      for (const defenderDistance of [0, 20, 100]) {
        const p = shotProbability({ distance, stat: 5, timing, defenderDistance, defenderArmsUp: true });
        assert.ok(p >= 0.02 && p <= 0.92, `p=${p}`);
      }
    }
  }
});
