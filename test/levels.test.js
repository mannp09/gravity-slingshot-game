import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS } from '../src/content/levels.js';
import { kindOf, WORLDS } from '../src/content/worlds.js';
import { COMET, bodyAt, FIELD, fly, start } from '../src/core/physics.js';
import { degrees } from '../src/core/progress.js';
import { sturdiness } from '../src/core/search.js';

const solutions = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url)));

test('there are eighteen levels, each with one target and a solid start', () => {
  assert.equal(LEVELS.length, 18);
  for (const level of LEVELS) {
    assert.equal(level.bodies.filter((b) => b.target).length, 1, level.name);
    assert.equal(kindOf(level.bodies[0]), 'world', level.name);
    for (const body of level.bodies) assert.ok(WORLDS[kindOf(body)], level.name);
  }
  assert.equal(new Set(LEVELS.map((l) => l.name)).size, 18);
});

test('nothing overlaps or leaves the field, at any moment', () => {
  for (const level of LEVELS) {
    for (let t = 0; t < 90; t += 0.25) {
      const at = level.bodies.map((b) => ({ ...bodyAt(b, t), r: b.r }));
      at.forEach((a, i) => {
        assert.ok(a.x - a.r > 0 && a.x + a.r < FIELD.width && a.y - a.r > 0 && a.y + a.r < FIELD.height, `${level.name}: body ${i} at ${t}s`);
        for (const b of at.slice(i + 1)) {
          assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + COMET, `${level.name} at ${t}s`);
        }
      });
    }
  }
});

LEVELS.forEach((level, k) => {
  test(`level ${k + 1}, ${level.name}, can be hit, and its curve goal reached`, () => {
    let rest = start(level);
    const { hit, curve } = solutions[k];
    hit.forEach((shot, n) => {
      const end = fly(level, rest, shot);
      assert.equal(end.kind, n === hit.length - 1 ? 'hit' : 'landed');
      rest = { body: end.body, angle: end.angle, t: end.t };
    });
    const end = fly(level, start(level), curve);
    assert.equal(end.kind, 'hit');
    assert.ok(degrees(end.bend) >= level.goal);
    assert.equal(sturdiness(level, start(level), curve, (level.goal * Math.PI) / 180), 1, 'survives an unsteady hand');
  });
});
