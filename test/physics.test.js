import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/content/levels.js';
import { advance, fly, launch, legalAngle, restingPlace, start, strength } from '../src/core/physics.js';

test('the same shot always ends the same way', () => {
  const level = LEVELS[17];
  const shot = { angle: 0.2, power: 0.7 };
  assert.deepEqual(fly(level, start(level), shot), fly(level, start(level), shot));
});

test('energy is conserved around a lone world', () => {
  const level = { bodies: [{ x: 800, y: 500, r: 80 }] };
  const comet = launch(level, { body: 0, angle: 0, t: 0 }, { angle: 1.2, power: 0.42 });
  const energy = () => (comet.vx ** 2 + comet.vy ** 2) / 2 - strength(level.bodies[0]) / Math.hypot(comet.x - 800, comet.y - 500);
  const before = energy();
  for (let k = 0; k < 240 && !comet.end; k++) advance(level, comet);
  assert.ok(!comet.end);
  assert.ok(Math.abs((energy() - before) / before) < 0.002);
});

test('a shot can never be fired into the ground', () => {
  for (let a = -7; a < 7; a += 0.1) {
    const lean = legalAngle({ angle: 0.5 }, a) - 0.5;
    assert.ok(Math.cos(lean) > 0);
  }
});

test('ice bounces, suns burn, black holes swallow', () => {
  const shot = { angle: 0, power: 0.5 };
  const with_ = (body) => ({ bodies: [{ x: 200, y: 500, r: 60 }, body] });
  const from = { body: 0, angle: 0, t: 0 };
  assert.equal(fly(with_({ x: 700, y: 500, r: 80, kind: 'sun' }), from, shot).kind, 'burned');
  assert.equal(fly(with_({ x: 700, y: 500, r: 40, kind: 'blackhole', pull: 9 }), from, shot).kind, 'swallowed');
  const ice = with_({ x: 700, y: 500, r: 80, kind: 'ice', pull: 0.5 });
  const comet = launch(ice, from, shot);
  while (!comet.end) advance(ice, comet);
  assert.ok(comet.bounces >= 1);
});

test('every flight ends, from every start', () => {
  for (const level of LEVELS) {
    for (let k = 0; k < 24; k++) {
      const end = fly(level, start(level), { angle: (k / 24) * Math.PI * 2, power: (k % 5) / 4 });
      assert.ok(['hit', 'landed', 'burned', 'swallowed', 'lost'].includes(end.kind));
    }
  }
});

test('a comet resting on a moving moon moves with it', () => {
  const level = LEVELS.find((h) => h.bodies[0].orbit);
  const a = restingPlace(level, { body: 0, angle: 0, t: 0 });
  const b = restingPlace(level, { body: 0, angle: 0, t: 2 });
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 50);
});

test('bend counts gravity, and not a bounce', () => {
  // Nothing to turn it: straight up from a lone world.
  const alone = { bodies: [{ x: 800, y: 500, r: 60 }] };
  assert.ok(fly(alone, start(alone), { angle: 0, power: 1 }).bend < 1e-6);
  // A head-on bounce turns the path right around, and still no bend.
  const wall = { bodies: [{ x: 200, y: 500, r: 60 }, { x: 700, y: 500, r: 80, kind: 'ice', pull: 0.5 }] };
  const comet = launch(wall, start(wall), { angle: 0, power: 0.5 });
  while (!comet.bounces && !comet.end) advance(wall, comet);
  assert.ok(comet.vx < 0 && comet.bend < 1e-6);
  // Passing a planet turns it.
  const planet = { bodies: [{ x: 200, y: 500, r: 60 }, { x: 700, y: 640, r: 100 }] };
  assert.ok(fly(planet, start(planet), { angle: 0, power: 0.9 }).bend > 0.1);
});
