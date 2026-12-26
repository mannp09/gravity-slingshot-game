// Behind the title: comets on their way to a target, and a pointer that is a
// black hole. Everything here is the real simulation.

import { advance, launch, start, STEP } from '../core/physics.js';
import { solve, trace } from '../core/search.js';

const EVERY = 1.5; // seconds between comets
const PULL = { r: 20, kind: 'blackhole', pull: 9 };

// Room for the words: low on a wide screen, and near the launch on a tall one.
const WIDE = [
  { x: 190, y: 830, r: 74, hue: 'cobalt' },
  { x: 800, y: 810, r: 112, hue: 'clay' },
  { x: 1410, y: 760, r: 62, target: true, pull: 1.6 },
];
const TALL = [
  { x: 90, y: 250, r: 70, hue: 'cobalt' },
  { x: 420, y: 560, r: 105, hue: 'clay' },
  { x: 760, y: 780, r: 60, target: true, pull: 1.6 },
];

export class Title {
  constructor(sky, sparks, calm) {
    Object.assign(this, { sky, sparks, calm, comets: [], wait: 0, debt: 0 });
  }

  /** Lay the scene out again, after a resize. */
  reset() {
    const bodies = this.sky.space.tall ? TALL : WIDE;
    if (this.bodies === bodies) return;
    this.bodies = bodies;
    this.level = { bodies };
    // The hit that gravity bends the most, of those that stay clear of the words.
    const clear = ([x, y]) => (bodies === TALL ? x < 850 && y > 40 && y < 960 : y > 560 && y < 960);
    const { wins } = solve(this.level, { angles: 180, powers: 20, depth: 1 });
    const low = wins.filter(({ shot }) => trace(this.level, [shot])[0].every(clear));
    this.shot = (low.length ? low : wins).reduce((a, b) => (b.bend > a.bend ? b : a)).shot;
    this.comets = [];
    this.wait = 0;
  }

  /** Move the black hole to a point on screen, or take it away. */
  pull(px, py) {
    if (px === undefined) this.level = { bodies: this.bodies };
    else {
      const [x, y] = this.sky.space.from(px, py);
      this.level = { bodies: [...this.bodies, { ...PULL, x, y }] };
    }
  }

  tick(dt) {
    if (this.calm) return;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = EVERY;
      const comet = launch(this.level, start(this.level), this.shot);
      this.comets.push(Object.assign(comet, { trail: [[comet.x, comet.y]] }));
    }
    this.debt += dt;
    while (this.debt >= STEP) {
      this.debt -= STEP;
      for (const comet of this.comets) this.step(comet);
    }
    this.comets = this.comets.filter((c) => !c.end);
  }

  step(comet) {
    if (comet.end) return;
    advance(this.level, comet);
    const [x, y] = comet.trail.at(-1);
    if (Math.hypot(comet.x - x, comet.y - y) > 7) comet.trail.push([comet.x, comet.y]);
    if (comet.end?.kind === 'hit') this.sparks.burst(comet.x, comet.y, 26, ['#fff', '#ff453a', '#2997ff']);
    else if (comet.end) this.sparks.burst(comet.x, comet.y, 8, ['#d2d2d7']);
  }

  draw(clock) {
    const { sky } = this;
    sky.draw({ level: this.level, t: 0, clock, sparks: this.sparks.list });
    if (this.calm) return sky.path(trace(this.level, [this.shot])[0], 'rgb(255 255 255 / 0.6)', 2);
    for (const comet of this.comets) {
      sky.tail(comet.trail);
      sky.comet(comet.x, comet.y);
    }
  }
}
