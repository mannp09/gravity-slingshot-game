// The rules of play: aim, fly, land, try again. No drawing and no buttons.
// Whoever makes a Game passes `on`, a set of callbacks for what happens.

import { advance, bodyAt, launch, legalAngle, preview, restingPlace, start, STEP } from './physics.js';
import { degrees } from './progress.js';

const GUIDE = 330; // how far ahead the aiming dots reach, in world units
const HURRY = 3;

export class Game {
  constructor(on = {}, { calm = false } = {}) {
    this.on = on;
    this.calm = calm;
    this.mode = 'title'; // title, build, aim, fly, rewind, done
    this.trails = [];
  }

  /** Start a level. index is its place in the list, or null for one somebody built. */
  begin(level, index = null) {
    Object.assign(this, {
      mode: 'aim', level, index, rest: start(level), launches: 0, comet: null, aiming: false, hurry: false,
      t: 0, debt: 0, pace: 1, trail: [], trails: [], won: null,
    });
    this.faceTarget();
  }

  /** Point the keyboard aim roughly at the target. */
  faceTarget() {
    const from = restingPlace(this.level, this.rest);
    const to = bodyAt(this.level.bodies.find((b) => b.target), this.rest.t);
    this.shot = { angle: legalAngle(this.rest, Math.atan2(to.y - from.y, to.x - from.x)), power: 0.5 };
  }

  turn(by) {
    this.shot.angle = legalAngle(this.rest, this.shot.angle + by);
    this.aiming = true;
  }

  push(by) {
    this.shot.power = Math.min(1, Math.max(0.02, this.shot.power + by));
    this.aiming = true;
  }

  shoot() {
    if (this.mode !== 'aim') return;
    this.launches++;
    this.comet = launch(this.level, this.rest, this.shot);
    Object.assign(this, { mode: 'fly', aiming: false, hurry: false, debt: 0, pace: 1, trail: [[this.comet.x, this.comet.y]] });
    this.on.launch?.(this.shot.power);
  }

  get bend() {
    return this.comet && this.mode !== 'aim' ? degrees(this.comet.bend) : 0;
  }

  update(dt) {
    if (this.mode === 'fly') this.fly(dt);
    else if (this.mode === 'rewind') {
      // The moons run back to where they were.
      this.t += (this.rest.t - this.t) * Math.min(1, dt * 9);
      if (this.calm || Math.abs(this.t - this.rest.t) < 0.01) {
        this.t = this.rest.t;
        this.mode = 'aim';
      }
    }
  }

  fly(dt) {
    const { level, comet } = this;
    // Ease into slow motion on the way in to the target.
    const target = level.bodies.find((b) => b.target);
    const at = bodyAt(target, comet.t);
    const dx = at.x - comet.x;
    const dy = at.y - comet.y;
    const near = Math.hypot(dx, dy) < target.r + 130 && dx * (comet.vx - at.vx) + dy * (comet.vy - at.vy) > 0;
    const pace = this.hurry ? HURRY : near && !this.calm ? 0.35 : 1;
    this.pace += (pace - this.pace) * Math.min(1, dt * 10);
    this.debt += dt * this.pace;
    while (this.debt >= STEP && !comet.end) {
      const { bounces } = comet;
      advance(level, comet);
      this.debt -= STEP;
      if (comet.bounces > bounces) this.on.bounce?.(comet);
      const last = this.trail.at(-1);
      if (Math.hypot(comet.x - last[0], comet.y - last[1]) > 7) this.trail.push([comet.x, comet.y]);
    }
    this.t = comet.t;
    if (comet.end) {
      this.trail.push([comet.x, comet.y]);
      this.arrive(comet.end);
    }
  }

  arrive(end) {
    this.trails.push(this.trail);
    this.trail = [];
    if (end.kind === 'hit' || end.kind === 'landed') this.rest = { body: end.body, angle: end.angle, t: end.t };
    if (end.kind === 'hit') {
      this.mode = 'done';
      this.won = this.trails.at(-1);
      this.on.hit?.({ bend: degrees(this.comet.bend), launches: this.launches, comet: this.comet });
    } else if (end.kind === 'landed') {
      this.mode = 'aim';
      this.faceTarget();
      this.on.land?.(end, this.comet);
    } else {
      this.mode = 'rewind';
      this.on.lose?.(end, this.comet);
    }
  }

  /** Aiming dots, cut to a fixed distance so soft shots are not easier to read. */
  guide() {
    const from = restingPlace(this.level, this.rest);
    const reach = this.index !== null && this.index < 2 ? GUIDE * 1.6 : GUIDE;
    let length = 0;
    let [x, y] = [from.x, from.y];
    return preview(this.level, this.rest, this.shot, 3).filter(([px, py]) => {
      length += Math.hypot(px - x, py - y);
      [x, y] = [px, py];
      return length < reach;
    });
  }

  /** Where the comet is right now, in flight or at rest. */
  place() {
    if (this.mode === 'fly') return this.comet;
    return restingPlace(this.level, this.mode === 'rewind' ? { ...this.rest, t: this.t } : this.rest);
  }
}
