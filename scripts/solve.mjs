// Plays the course by search, to prove every hole can be finished and to keep
// pars honest.
//
//   node scripts/solve.mjs          report on every hole
//   node scripts/solve.mjs --save   also save the winning shots for the tests
//
// A shot only counts if the shots next to it work too, so the answers are ones
// a person could hit and not one-in-a-million lines.

import { writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { HOLES } from '../src/holes.js';
import { fly, tee } from '../src/physics.js';

const ANGLES = 150;
const POWERS = 16;
const LEAN = (85 * Math.PI) / 180;

/** Fly a fan of shots from one resting place. */
function fan(hole, rest) {
  const grid = [];
  for (let a = 0; a < ANGLES; a++) {
    const row = [];
    for (let p = 0; p < POWERS; p++) {
      const shot = { angle: rest.angle - LEAN + (2 * LEAN * a) / (ANGLES - 1), power: (p + 1) / POWERS };
      row.push({ shot, end: fly(hole, rest, shot) });
    }
    grid.push(row);
  }
  return grid;
}

const same = (a, b) => a && b && a.end.kind === b.end.kind && a.end.body === b.end.body;

/** Shots whose neighbors in angle do the same thing. */
function steady(grid, kind) {
  const found = [];
  for (let a = 1; a < ANGLES - 1; a++) {
    for (let p = 0; p < POWERS; p++) {
      const here = grid[a][p];
      if (here.end.kind === kind && same(here, grid[a - 1][p]) && same(here, grid[a + 1][p])) found.push(here);
    }
  }
  return found;
}

/** A varied handful of landing spots to try the next shot from. */
function spots(landed, limit) {
  const seen = new Map();
  for (const l of landed) {
    const key = `${l.end.body}:${Math.round(l.end.angle / 0.7)}`;
    if (!seen.has(key)) seen.set(key, l);
  }
  return [...seen.values()].slice(0, limit);
}

function solve(hole, depth = 3) {
  let front = [{ rest: tee(hole), shots: [] }];
  let first = null;
  for (let stroke = 1; stroke <= depth; stroke++) {
    const next = [];
    for (const { rest, shots } of front) {
      const grid = fan(hole, rest);
      const wins = steady(grid, 'home');
      const all = grid.flat();
      const rate = all.filter((s) => s.end.kind === 'home').length / all.length;
      first ??= { rate, lost: all.filter((s) => !['home', 'landed'].includes(s.end.kind)).length / all.length };
      if (wins.length) {
        const middle = wins[Math.floor(wins.length / 2)];
        return { strokes: stroke, shots: [...shots, middle.shot], rate, first };
      }
      for (const l of spots(steady(grid, 'landed'), 8)) next.push({ rest: { body: l.end.body, angle: l.end.angle, t: l.end.t }, shots: [...shots, l.shot] });
    }
    front = next.slice(0, 14);
  }
  return { strokes: Infinity, shots: [], rate: 0, first };
}

if (isMainThread) {
  const results = [];
  const queue = HOLES.map((_, k) => k);
  const work = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url));
      const next = () => (queue.length ? worker.postMessage(queue.shift()) : worker.terminate().then(resolve));
      worker.on('message', ({ k, answer }) => {
        results[k] = answer;
        next();
      });
      worker.on('error', reject);
      next();
    });
  await Promise.all(Array.from({ length: Math.min(6, Math.max(1, availableParallelism() - 2)) }, work));

  const pct = (v) => `${(v * 100).toFixed(1)}%`.padStart(6);
  HOLES.forEach((hole, k) => {
    const s = results[k];
    console.log(`${String(k + 1).padStart(2)}  ${hole.name.padEnd(17)} par ${hole.par}  best ${s.strokes}  tee shots home ${pct(s.first.rate)}  lost ${pct(s.first.lost)}`);
  });
  if (process.argv.includes('--save')) {
    await writeFile(new URL('../test/solutions.json', import.meta.url), `${JSON.stringify(results.map((r) => r.shots))}\n`);
    console.log('Saved test/solutions.json');
  }
} else {
  parentPort.on('message', (k) => parentPort.postMessage({ k, answer: solve(HOLES[k]) }));
}
