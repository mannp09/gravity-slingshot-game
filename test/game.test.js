import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS } from '../src/content/levels.js';
import { Game } from '../src/core/game.js';
import { nameFor, Progress } from '../src/core/progress.js';

const solutions = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url)));

function play(level, shot, more = {}) {
  const heard = [];
  const on = Object.fromEntries(['launch', 'bounce', 'land', 'lose', 'hit'].map((k) => [k, (...a) => heard.push([k, ...a])]));
  const game = new Game(on, more);
  game.begin(level, 0);
  game.shot = shot;
  game.shoot();
  for (let k = 0; k < 2000 && ['fly', 'rewind'].includes(game.mode); k++) game.update(1 / 60);
  return { game, heard: heard.map(([k]) => k), last: heard.at(-1) };
}

test('a hit ends the level and reports the bend', () => {
  const { game, heard, last } = play(LEVELS[1], solutions[1].curve);
  assert.equal(game.mode, 'done');
  assert.deepEqual([heard[0], heard.at(-1)], ['launch', 'hit']);
  assert.ok(last[1].bend >= LEVELS[1].goal);
  assert.equal(last[1].launches, 1);
  assert.ok(game.won.length > 10);
});

test('speeding up changes how long you wait and nothing else', () => {
  const slow = play(LEVELS[17], solutions[17].hit[0]);
  const heard = [];
  const fast = new Game({ hit: (h) => heard.push(h) });
  fast.begin(LEVELS[17], 17);
  fast.shot = solutions[17].hit[0];
  fast.shoot();
  fast.hurry = true;
  let frames = 0;
  while (fast.mode === 'fly') {
    fast.update(1 / 60);
    frames++;
  }
  assert.equal(heard[0].bend, slow.last[1].bend);
  assert.ok(frames / 60 < fast.comet.flown * 0.6);
});

test('a lost comet goes back to where it was launched, and so do the moons', () => {
  const level = { bodies: [{ x: 200, y: 500, r: 60 }, { x: 800, y: 500, r: 90, kind: 'sun' }, { orbit: { x: 1300, y: 500, radius: 100, period: 8, phase: 0 }, r: 30, target: true, pull: 0.1 }] };
  const { game, heard } = play(level, { angle: 0, power: 0.5 });
  assert.deepEqual(heard, ['launch', 'lose']);
  assert.equal(game.mode, 'aim');
  assert.equal(game.t, 0);
  assert.equal(game.rest.body, 0);
});

test('every curve has a name', () => {
  assert.deepEqual([0, 20, 119, 120, 359, 360].map(nameFor), ['Straight Shot', 'Gentle Curve', 'Good Bend', 'Slingshot', 'Swing Around', 'Full Orbit']);
});

const memory = (value) => {
  const data = new Map(value ? [['lunar-links-levels', value]] : []);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('progress is remembered and survives bad data', () => {
  const store = memory();
  const progress = new Progress(store, 18);
  assert.equal(progress.record(0, 40, 3), false);
  assert.equal(progress.record(0, 90, 5), true);
  assert.equal(progress.record(0, 10, 1), false);
  assert.deepEqual(new Progress(store, 18).best[0], { bend: 90, launches: 1 });
  assert.equal(progress.nextOpen(0), 1);
  assert.equal(progress.nextOpen(17), 1);
  for (let k = 0; k < 18; k++) progress.record(k, 5, 1);
  assert.ok(progress.done);
  assert.equal(progress.nextOpen(3), null);
  progress.clear();
  assert.equal(progress.hits, 0);
  for (const bad of ['{', 'null', '{"best":"x","level":99,"draft":7}', '{"best":[{"bend":-4},{"bend":"a"},{"bend":4,"launches":0},4]}']) {
    const p = new Progress(memory(bad), 18);
    assert.equal(p.level, 0);
    assert.equal(p.hits, 0);
    assert.equal(p.draft, '');
  }
  const refuses = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
  new Progress(refuses, 18).record(2, 4, 1);
});
