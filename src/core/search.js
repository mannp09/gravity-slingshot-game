// Looks for a way to hit the target by trying a fan of launches, then another
// fan from each place they land. A launch only counts if the ones next to it
// work too, so the answers are ones a person could make.
//
// It is a generator so the page can spread the work over many frames.

import { fly, preview, MAX_FLIGHT, start } from './physics.js';

const LEAN = (85 * Math.PI) / 180;

/**
 * Returns null if nothing was found, or
 *   { launches, shots, wins, rate, lost }
 * wins are all the good last launches, each { shot, bend }. rate and lost are
 * how the very first fan went.
 */
export function* search(level, { from = start(level), angles = 150, powers = 16, depth = 3 } = {}) {
  let front = [{ rest: from, shots: [] }];
  let first = null;
  for (let launches = 1; launches <= depth; launches++) {
    const next = [];
    for (const { rest, shots } of front) {
      const grid = [];
      for (let a = 0; a < angles; a++) {
        grid.push(Array.from({ length: powers }, (_, p) => {
          const shot = { angle: rest.angle - LEAN + (2 * LEAN * a) / (angles - 1), power: (p + 1) / powers };
          return { shot, end: fly(level, rest, shot) };
        }));
        yield;
      }
      const all = grid.flat();
      const share = (kinds) => all.filter((l) => kinds.includes(l.end.kind)).length / all.length;
      first ??= { rate: share(['hit']), lost: share(['burned', 'swallowed', 'lost']) };
      const wins = steady(grid, 'hit');
      if (wins.length) {
        const middle = wins[Math.floor(wins.length / 2)];
        return { launches, shots: [...shots, middle.shot], wins: wins.map(({ shot, end }) => ({ shot, bend: end.bend })), ...first };
      }
      for (const { shot, end } of apart(steady(grid, 'landed'), 8)) {
        next.push({ rest: { body: end.body, angle: end.angle, t: end.t }, shots: [...shots, shot] });
      }
    }
    front = next.slice(0, 14);
  }
  return null;
}

/** Launches that end the same way as the ones on either side. */
function steady(grid, kind) {
  const same = (a, b) => a.end.kind === b.end.kind && a.end.body === b.end.body;
  return grid.slice(1, -1).flatMap((row, a) => row.filter((l, p) => l.end.kind === kind && same(l, grid[a][p]) && same(l, grid[a + 2][p])));
}

/** A varied handful of landing spots to try the next launch from. */
function apart(landings, most) {
  const seen = new Map();
  for (const l of landings) {
    const spot = `${l.end.body}:${Math.round(l.end.angle / 0.7)}`;
    if (!seen.has(spot)) seen.set(spot, l);
  }
  return [...seen.values()].slice(0, most);
}

/**
 * How well a launch survives a slightly unsteady hand: the share of nearby launches,
 * up to 0.4 degrees and 0.4% of power away, that still hit with at least `bend` of curve.
 */
export function sturdiness(level, from, { angle, power }, bend = 0) {
  let good = 0;
  let tried = 0;
  for (let a = -2; a <= 2; a++) {
    for (let p = -2; p <= 2; p++) {
      const end = fly(level, from, { angle: angle + (a * 0.2 * Math.PI) / 180, power: power + p * 0.002 });
      if (end.kind === 'hit' && end.bend >= bend) good++;
      tried++;
    }
  }
  return good / tried;
}

/** Where the comet is resting after a list of launches. */
export function restAfter(level, shots, from = start(level)) {
  return shots.reduce((rest, shot) => {
    const { body, angle, t } = fly(level, rest, shot);
    return { body, angle, t };
  }, from);
}

/** Run a search to its end in one go. */
export function solve(level, options) {
  const work = search(level, options);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** The paths a list of launches takes, one after the other. */
export function trace(level, shots, from = start(level)) {
  let rest = from;
  return shots.map((shot) => {
    const points = preview(level, rest, shot, MAX_FLIGHT);
    const end = fly(level, rest, shot);
    rest = { body: end.body, angle: end.angle, t: end.t };
    return points;
  });
}
