import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kindOf } from '../src/content/worlds.js';
import { add, fits, makeBody, MOST_BODIES, PARTS, place, read, removable, STARTER, toLevel, write } from '../src/core/build.js';
import { fly, start } from '../src/core/physics.js';
import { solve, trace } from '../src/core/search.js';

const allFit = (bodies) => bodies.every((_, k) => fits(bodies, k));

test('the starter level is fine and can be hit in one launch', () => {
  assert.ok(allFit(STARTER));
  const level = toLevel(STARTER);
  const found = solve(level, { depth: 1 });
  assert.equal(found.launches, 1);
  assert.equal(fly(level, start(level), found.shots[0]).kind, 'hit');
  assert.ok(trace(level, found.shots)[0].length > 5);
});

test('a level goes into a link and comes back the same', () => {
  let bodies = STARTER;
  for (const part of Object.keys(PARTS).filter((p) => p !== 'target')) bodies = add(bodies, part);
  assert.equal(bodies.length, 8);
  assert.ok(allFit(bodies));
  const text = write(bodies);
  assert.match(text, /^[\w.]{1,200}$/);
  assert.deepEqual(read(text).map((b) => [kindOf(b), b.x, b.y, b.r]), bodies.map((b) => [kindOf(b), b.x, b.y, b.r]));
});

test('a link that is not a level is refused', () => {
  const [a, , t] = write(STARTER).split('_');
  const bad = [
    undefined, '', 'x', a, `${a}_`, `${t}_${a}`, `${a}_${t}_${t}`, `${a}_${a}_${t}`, `${a}_${t}_z1.2.3`,
    `${a}_t99.99999.40`, `${a}_t1340.380.999`, `${a}_t5.380.40`, `s260.640.90_${t}`, `${a}_${t}_w<b>`,
    [a, t, ...Array(MOST_BODIES).fill('w800.480.40')].join('_'),
  ];
  for (const text of bad) assert.equal(read(text), null, String(text));
});

test('worlds never end up on top of each other, wherever they are dragged', () => {
  let bodies = STARTER;
  for (const part of ['sun', 'ice', 'blackhole', 'world']) bodies = add(bodies, part);
  for (let k = 0; k < bodies.length; k++) {
    for (let x = -200; x < 1900; x += 130) {
      for (let y = -200; y < 1300; y += 130) {
        const moved = place(bodies, k, { x, y });
        if (moved) assert.ok(allFit(moved));
      }
    }
  }
  const huge = place(STARTER, 1, { r: 5000 });
  assert.ok(huge === null || huge[1].r <= PARTS.world.most);
});

test('there is a limit, and the start and the target stay', () => {
  let bodies = STARTER;
  for (;;) {
    const more = add(bodies, 'blackhole');
    if (!more) break;
    bodies = more;
  }
  assert.ok(bodies.length <= MOST_BODIES);
  assert.deepEqual(STARTER.map((_, k) => removable(STARTER, k)), [false, true, false]);
});

test('a target walled in by suns has no way in', () => {
  const ring = Array.from({ length: 7 }, (_, k) => makeBody('sun', 1100 + Math.cos((k / 7) * 6.2832) * 150, 500 + Math.sin((k / 7) * 6.2832) * 150, 65));
  const level = toLevel([STARTER[0], makeBody('target', 1100, 500, 30), ...ring]);
  assert.equal(solve(level, { angles: 60, powers: 8, depth: 1 }), null);
});
