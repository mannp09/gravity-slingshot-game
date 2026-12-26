import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOLES, MAX_STROKES, TOTAL_PAR } from '../src/holes.js';
import { advance, BALL, bodyAt, FIELD, fly, launch, legalAngle, restingPlace, strength, tee } from '../src/physics.js';
import { nameFor, Scorebook, toPar } from '../src/score.js';

const solutions = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url)));

test('there are eighteen holes, each with one home and a solid tee', () => {
  assert.equal(HOLES.length, 18);
  for (const hole of HOLES) {
    assert.equal(hole.bodies.filter((b) => b.home).length, 1, hole.name);
    assert.ok(!hole.bodies[0].kind && !hole.bodies[0].home, hole.name);
  }
  assert.equal(new Set(HOLES.map((h) => h.name)).size, 18);
});

test('nothing overlaps or leaves the field, at any moment', () => {
  for (const hole of HOLES) {
    for (let t = 0; t < 90; t += 0.25) {
      const at = hole.bodies.map((b) => ({ ...bodyAt(b, t), r: b.r }));
      at.forEach((a, i) => {
        assert.ok(a.x - a.r > 0 && a.x + a.r < FIELD.width && a.y - a.r > 0 && a.y + a.r < FIELD.height, `${hole.name}: body ${i} at ${t}s`);
        for (const b of at.slice(i + 1)) {
          assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + BALL, `${hole.name} at ${t}s`);
        }
      });
    }
  }
});

HOLES.forEach((hole, k) => {
  test(`hole ${k + 1}, ${hole.name}, can be finished within par`, () => {
    let rest = tee(hole);
    const shots = solutions[k];
    assert.ok(shots.length > 0 && shots.length <= hole.par);
    shots.forEach((shot, n) => {
      const end = fly(hole, rest, shot);
      assert.equal(end.kind, n === shots.length - 1 ? 'home' : 'landed');
      rest = { body: end.body, angle: end.angle, t: end.t };
    });
  });
});

test('the same shot always ends the same way', () => {
  const hole = HOLES[17];
  const shot = { angle: 0.2, power: 0.7 };
  assert.deepEqual(fly(hole, tee(hole), shot), fly(hole, tee(hole), shot));
});

test('energy is conserved around a lone world', () => {
  const hole = { bodies: [{ x: 800, y: 500, r: 80 }] };
  const ball = launch(hole, { body: 0, angle: 0, t: 0 }, { angle: 1.2, power: 0.42 });
  const energy = () => (ball.vx ** 2 + ball.vy ** 2) / 2 - strength(hole.bodies[0]) / Math.hypot(ball.x - 800, ball.y - 500);
  const before = energy();
  for (let k = 0; k < 240 && !ball.end; k++) advance(hole, ball);
  assert.ok(!ball.end);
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
  const start = { body: 0, angle: 0, t: 0 };
  assert.equal(fly(with_({ x: 700, y: 500, r: 80, kind: 'sun' }), start, shot).kind, 'burned');
  assert.equal(fly(with_({ x: 700, y: 500, r: 40, kind: 'hole', pull: 9 }), start, shot).kind, 'swallowed');
  const ice = with_({ x: 700, y: 500, r: 80, kind: 'ice', pull: 0.5 });
  const ball = launch(ice, start, shot);
  while (!ball.end) advance(ice, ball);
  assert.ok(ball.bounces >= 1);
});

test('every flight ends, from every tee', () => {
  for (const hole of HOLES) {
    for (let k = 0; k < 24; k++) {
      const end = fly(hole, tee(hole), { angle: (k / 24) * Math.PI * 2, power: (k % 5) / 4 });
      assert.ok(['home', 'landed', 'burned', 'swallowed', 'lost'].includes(end.kind));
    }
  }
});

test('a ball resting on a moving moon moves with it', () => {
  const hole = HOLES.find((h) => h.bodies[0].orbit);
  const a = restingPlace(hole, { body: 0, angle: 0, t: 0 });
  const b = restingPlace(hole, { body: 0, angle: 0, t: 2 });
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 50);
});

test('golf words', () => {
  assert.equal(nameFor(1, 3), 'Hole In One');
  assert.equal(nameFor(2, 3), 'Birdie');
  assert.equal(nameFor(2, 4), 'Eagle');
  assert.equal(nameFor(3, 3), 'Par');
  assert.equal(nameFor(8, 3), '5 Over');
  assert.equal(nameFor(MAX_STROKES, 3, false), 'Picked Up');
  assert.equal(toPar(0), 'E');
  assert.equal(toPar(-2), '\u22122');
  assert.equal(toPar(4), '+4');
});

const memory = (value) => {
  const data = new Map(value ? [['lunar-links', value]] : []);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('the scorebook remembers a round and survives bad data', () => {
  const store = memory();
  const book = new Scorebook(store);
  assert.equal(book.record(0, 3), false);
  assert.equal(book.record(0, 2), true);
  assert.equal(new Scorebook(store).round[0], 2);
  assert.equal(book.nextOpen(0), 1);
  assert.equal(book.nextOpen(17), 1);
  for (let k = 0; k < 18; k++) book.record(k, HOLES[k].par);
  assert.ok(book.done);
  assert.equal(book.nextOpen(3), null);
  assert.equal(book.sum().strokes, TOTAL_PAR);
  assert.equal(book.sum().diff, 0);
  book.newRound();
  assert.equal(book.sum().played, 0);
  for (const bad of ['{', 'null', '{"round":"x","hole":99}', '{"round":[-4,"a",400]}']) {
    const b = new Scorebook(memory(bad));
    assert.equal(b.hole, 0);
    assert.ok(b.round.every((v) => v === null));
  }
  const refuses = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
  new Scorebook(refuses).record(2, 4);
});
