// One frame of the game: space, worlds, paths, the comet and the aim.

import { COMET, bodyAt } from '../core/physics.js';
import { disc, ring, TAU } from './canvas.js';
import { Space } from './space.js';
import { Worlds } from './worlds.js';

// Solid grays, since see-through ones show every joint in a line.
const gray = (v) => `rgb(${Math.round(v * 255)} ${Math.round(v * 255)} ${Math.round(v * 255)})`;

export class Sky {
  constructor(canvas) {
    this.space = new Space(canvas);
    this.worlds = new Worlds(this.space);
  }

  resize(room) {
    this.space.resize(room);
    this.worlds.clear();
  }

  /** Draw one frame. The scene is a plain description of what is going on. */
  draw({ level, t, clock, comet, flying, trail = [], trails = [], won, ways = [], aim, chosen, sparks = [], label }) {
    const { space } = this;
    const c = space.ctx;
    space.paint(level, t);

    for (const { orbit } of level.bodies) {
      if (orbit) ring(c, ...space.at(orbit.x, orbit.y), orbit.radius * space.scale, 'rgb(255 255 255 / 0.13)', 1);
    }
    for (const old of trails) this.path(old, 'rgb(255 255 255 / 0.16)', 1.5);
    for (const way of ways) this.dashes(way, clock);
    level.bodies.forEach((body, k) => this.worlds.draw(body, k, t, clock));
    if (won) won.forEach((p, k) => k && this.path([won[k - 1], p], gray(0.4 + (k / won.length) * 0.55), 3));
    if (chosen !== undefined && chosen !== null) this.outline(level.bodies[chosen], t);
    if (aim) this.aim(comet.x, comet.y, aim.points, aim.power, aim.drag);
    if (trail.length) {
      this.path(trail, 'rgb(255 255 255 / 0.3)', 1.5);
      if (flying) this.tail(trail);
    }
    if (comet) this.comet(comet.x, comet.y);
    this.sparks(sparks);
    if (label) this.label(level.bodies[label.body], t, label);
  }

  /** The world under a point on screen, or null. */
  worldAt(level, t, px, py, slack = 8) {
    let best = null;
    let nearest = slack;
    level.bodies.forEach((body, k) => {
      const at = bodyAt(body, t);
      const [x, y] = this.space.at(at.x, at.y);
      const away = Math.hypot(px - x, py - y) - body.r * this.space.scale;
      if (away < nearest) [best, nearest] = [k, away];
    });
    return best;
  }

  // ---------------------------------------------------------------- paths

  path(points, style, width) {
    if (points.length < 2) return;
    const c = this.space.ctx;
    c.strokeStyle = style;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    points.forEach(([x, y], k) => {
      const [px, py] = this.space.at(x, y);
      if (k) c.lineTo(px, py);
      else c.moveTo(px, py);
    });
    c.stroke();
  }

  tail(points) {
    const tail = points.slice(-46);
    for (let k = 1; k < tail.length; k++) {
      const f = k / tail.length;
      this.path([tail[k - 1], tail[k]], gray(f * 0.95), 1 + f * 4);
    }
  }

  comet(x, y) {
    const c = this.space.ctx;
    const [px, py] = this.space.at(x, y);
    const r = Math.max(5, COMET * this.space.scale);
    const glow = c.createRadialGradient(px, py, r * 0.5, px, py, r * 3.4);
    glow.addColorStop(0, 'rgb(255 255 255 / 0.5)');
    glow.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(px, py, r * 3.4, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(px, py, r, 0, TAU);
    c.fill();

    // Point to a comet that has left the screen.
    if (px < 0 || py < 0 || px > this.space.W || py > this.space.H) {
      const ex = Math.min(this.space.W - 22, Math.max(22, px));
      const ey = Math.min(this.space.H - 22, Math.max(22, py));
      c.save();
      c.translate(ex, ey);
      c.rotate(Math.atan2(py - ey, px - ex));
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(10, 0);
      c.lineTo(-6, -8);
      c.lineTo(-6, 8);
      c.fill();
      c.restore();
    }
  }

  aim(x, y, points, power, drag) {
    const c = this.space.ctx;
    const [px, py] = this.space.at(x, y);
    points.forEach(([wx, wy], k) => {
      const [dx, dy] = this.space.at(wx, wy);
      c.fillStyle = `rgb(255 255 255 / ${0.95 - (k / points.length) * 0.75})`;
      c.beginPath();
      c.arc(dx, dy, 2.4, 0, TAU);
      c.fill();
    });
    const size = 24;
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.strokeStyle = 'rgb(255 255 255 / 0.18)';
    c.beginPath();
    c.arc(px, py, size, 0, TAU);
    c.stroke();
    c.strokeStyle = power > 0.85 ? '#ff9f0a' : '#2997ff';
    c.beginPath();
    c.arc(px, py, size, -TAU / 4, -TAU / 4 + TAU * Math.max(0.001, power));
    c.stroke();
    if (drag) {
      c.strokeStyle = 'rgb(255 255 255 / 0.28)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(drag.x0, drag.y0);
      c.lineTo(drag.x, drag.y);
      c.stroke();
      c.fillStyle = 'rgb(255 255 255 / 0.28)';
      c.beginPath();
      c.arc(drag.x0, drag.y0, 5, 0, TAU);
      c.fill();
    }
  }

  // -------------------------------------------------------------- marks

  /** A possible way to the target. */
  dashes(points, clock) {
    const c = this.space.ctx;
    c.save();
    c.setLineDash([2, 9]);
    c.lineDashOffset = -clock * 14;
    this.path(points, 'rgb(41 151 255 / 0.95)', 3);
    c.restore();
  }

  outline(body, t) {
    const at = bodyAt(body, t);
    ring(this.space.ctx, ...this.space.at(at.x, at.y), body.r * this.space.scale + 7, '#2997ff', 2);
  }

  sparks(list) {
    const c = this.space.ctx;
    for (const s of list) {
      c.globalAlpha = Math.max(0, s.life);
      disc(c, ...this.space.at(s.x, s.y), s.size, s.color);
    }
    c.globalAlpha = 1;
  }

  /** The name of a world and what it does, beside it and always on screen. */
  label(body, t, { name, does }) {
    const { ctx: c, W, H, scale } = this.space;
    const at = bodyAt(body, t);
    const [px, py] = this.space.at(at.x, at.y);
    c.save();
    c.font = '700 16px Manrope, sans-serif';
    const first = c.measureText(name).width;
    c.font = '500 14px Manrope, sans-serif';
    const w = Math.max(first, c.measureText(does).width) + 32;
    const h = 62;
    const above = py - body.r * scale - h - 18;
    const x = Math.min(W - w - 12, Math.max(12, px - w / 2));
    const y = above > 70 ? above : Math.min(H - h - 12, py + body.r * scale + 18);
    c.fillStyle = 'rgb(44 44 46 / 0.94)';
    c.beginPath();
    c.roundRect(x, y, w, h, 16);
    c.fill();
    c.fillStyle = '#f5f5f7';
    c.font = '700 16px Manrope, sans-serif';
    c.fillText(name, x + 16, y + 27);
    c.fillStyle = '#d2d2d7';
    c.font = '500 14px Manrope, sans-serif';
    c.fillText(does, x + 16, y + 47);
    c.restore();
  }
}
