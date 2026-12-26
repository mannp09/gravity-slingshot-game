// Where things are on screen, and the space behind them: stars and a grid that
// bends the way gravity does.
//
// The field is wide. On a tall screen it is turned a quarter, so you launch
// upward. The physics never knows.

import { bodyAt, FIELD, strength } from '../core/physics.js';
import { layer, seeded, TAU } from './canvas.js';

export class Space {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  /** room is what the controls need above and below, in pixels. */
  resize(room) {
    const { clientWidth: W, clientHeight: H } = this.canvas;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.W = W;
    this.H = H;
    this.canvas.width = Math.round(W * this.ratio);
    this.canvas.height = Math.round(H * this.ratio);
    this.tall = H > W;
    const side = this.tall ? 10 : 28;
    const [fw, fh] = this.tall ? [FIELD.height, FIELD.width] : [FIELD.width, FIELD.height];
    this.scale = Math.min((W - side * 2) / fw, (H - room.top - room.bottom) / fh);
    this.left = (W - fw * this.scale) / 2;
    this.top = room.top + (H - room.top - room.bottom - fh * this.scale) / 2;
    this.grid = null;
    this.paintStars();
  }

  /** World to screen. */
  at(x, y) {
    const s = this.scale;
    return this.tall ? [this.left + y * s, this.top + (FIELD.width - x) * s] : [this.left + x * s, this.top + y * s];
  }

  /** Screen to world. */
  from(px, py) {
    const s = this.scale;
    return this.tall ? [FIELD.width - (py - this.top) / s, (px - this.left) / s] : [(px - this.left) / s, (py - this.top) / s];
  }

  /** Turn a movement on screen into a direction in the world. */
  direction(dx, dy) {
    return this.tall ? Math.atan2(dx, -dy) : Math.atan2(dy, dx);
  }

  paintStars() {
    const random = seeded(11);
    const [canvas, c] = layer(this.W * this.ratio, this.H * this.ratio);
    c.scale(this.ratio, this.ratio);
    const count = Math.round((this.W * this.H) / 5200);
    for (let k = 0; k < count; k++) {
      const r = random() ** 4 * 1.1 + 0.35;
      c.globalAlpha = 0.12 + random() * 0.5;
      c.fillStyle = random() < 0.2 ? '#bcd0ff' : '#fff';
      c.beginPath();
      c.arc(random() * this.W, random() * this.H, r, 0, TAU);
      c.fill();
    }
    this.stars = canvas;
  }

  /** Clear the frame and lay down stars and grid. */
  paint(level, t) {
    const c = this.ctx;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.W, this.H);
    c.drawImage(this.stars, 0, 0, this.W, this.H);
    c.drawImage(this.paintGrid(level, t), 0, 0, this.W, this.H);
  }

  /** A square grid, bent toward (or away from) everything that pulls. */
  paintGrid(level, t) {
    const moving = level.bodies.some((b) => b.orbit);
    if (this.grid?.level === level && (!moving || this.grid.t === t)) return this.grid.canvas;
    const [canvas, c] = this.grid ? [this.grid.canvas, this.grid.c] : layer(this.W * this.ratio, this.H * this.ratio);
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    const bodies = level.bodies.map((b) => ({ ...bodyAt(b, t), r: b.r, k: strength(b) }));
    const gap = 50;
    const [ax, ay] = this.tall ? this.from(0, this.H) : this.from(0, 0);
    const [bx, by] = this.tall ? this.from(this.W, 0) : this.from(this.W, this.H);
    const x0 = (Math.floor(ax / gap) - 1) * gap;
    const y0 = (Math.floor(ay / gap) - 1) * gap;

    const bend = (gx, gy) => {
      let dx = 0;
      let dy = 0;
      for (const b of bodies) {
        const vx = b.x - gx;
        const vy = b.y - gy;
        const d = Math.hypot(vx, vy) || 1;
        // Never past the middle, so lines gather under a world and don't cross.
        const shift = Math.max(-60, Math.min((b.k / d) * 0.0009, d * 0.62));
        dx += (vx / d) * shift;
        dy += (vy / d) * shift;
      }
      return this.at(gx + dx, gy + dy);
    };
    // Sample finer than the squares are wide, to keep the curves smooth.
    const fine = gap / 4;
    c.strokeStyle = 'rgb(140 170 240 / 0.2)';
    c.lineWidth = 1;
    c.lineJoin = 'round';
    c.beginPath();
    for (let gx = x0; gx <= bx + gap; gx += gap) {
      for (let gy = y0; gy <= by + gap; gy += fine) c[gy === y0 ? 'moveTo' : 'lineTo'](...bend(gx, gy));
    }
    for (let gy = y0; gy <= by + gap; gy += gap) {
      for (let gx = x0; gx <= bx + gap; gx += fine) c[gx === x0 ? 'moveTo' : 'lineTo'](...bend(gx, gy));
    }
    c.stroke();
    this.grid = { canvas, c, level, t };
    return canvas;
  }
}
