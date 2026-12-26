// Proves that every level can be hit, and that its curve goal can be reached.
//
//   node scripts/solve.mjs          report on every level
//   node scripts/solve.mjs --save   also save the winning launches for the tests

import { writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { LEVELS } from '../src/content/levels.js';
import { degrees } from '../src/core/progress.js';
import { solve } from '../src/core/search.js';

if (isMainThread) {
  const results = [];
  const queue = LEVELS.map((_, k) => k);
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

  /** The gentlest launch that still reaches the level's curve goal. */
  const curve = (k) => results[k]?.wins.filter((w) => degrees(w.bend) >= LEVELS[k].goal).sort((a, b) => a.bend - b.bend)[0];

  const pct = (v) => `${(v * 100).toFixed(1)}%`.padStart(6);
  LEVELS.forEach((level, k) => {
    const s = results[k];
    const found = s ? `${s.launches} to hit  goal ${String(level.goal).padStart(3)} ${curve(k) ? 'reached' : 'MISSED '}  first launch hits ${pct(s.rate)}  is lost ${pct(s.lost)}` : 'no way found';
    console.log(`${String(k + 1).padStart(2)}  ${level.name.padEnd(17)} ${found}`);
  });
  if (LEVELS.some((_, k) => !curve(k))) process.exitCode = 1;
  else if (process.argv.includes('--save')) {
    await writeFile(new URL('../test/solutions.json', import.meta.url), `${JSON.stringify(results.map((s, k) => ({ hit: s.shots, curve: curve(k).shot })))}\n`);
    console.log('Saved test/solutions.json');
  }
} else {
  parentPort.on('message', (k) => parentPort.postMessage({ k, answer: solve(LEVELS[k], { angles: 300, powers: 24 }) }));
}
