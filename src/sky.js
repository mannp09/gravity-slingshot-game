// Everything you see: the bent grid of space, the worlds, the ball.
//
// The course is wide. On a tall screen it is turned a quarter, so the tee sits
// at the bottom and home is at the top. Physics never knows.

import { BALL, bodyAt, FIELD, strength } from './physics.js';

const HUES = { cobalt: 262, clay: 38, sand: 82, moss: 152, slate: 285 };
const CHROMA = { cobalt: 0.13, clay: 0.12, sand: 0.09, moss: 0.09, slate: 0.05 };
const TAU = Math.PI * 2;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const layer = (w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return [canvas, canvas.getContext('2d')];
};

export class Sky {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprites = new Map();
  }

  resize() {
    const { clientWidth: W, clientHeight: H } = this.canvas;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.W = W;
    this.H = H;
    this.canvas.width = Math.round(W * this.ratio);
    this.canvas.height = Math.round(H * this.ratio);
    this.tall = H > W;
    const top = 76;
    const bottom = this.tall ? 104 : 84;
    const side = this.tall ? 10 : 28;
    const [fw, fh] = this.tall ? [FIELD.height, FIELD.width] : [FIELD.width, FIELD.height];
    this.scale = Math.min((W - side * 2) / fw, (H - top - bottom) / fh);
    this.left = (W - fw * this.scale) / 2;
    this.top = top + (H - top - bottom - fh * this.scale) / 2;
    this.sprites.clear();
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

  // -------------------------------------------------------------- space

  /** A square grid, bent toward (or away from) everything that pulls. */
  paintGrid(hole, t) {
    const moving = hole.bodies.some((b) => b.orbit);
    if (this.grid?.hole === hole && (!moving || this.grid.t === t)) return this.grid.canvas;
    const [canvas, c] = this.grid ? [this.grid.canvas, this.grid.c] : layer(this.W * this.ratio, this.H * this.ratio);
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    const bodies = hole.bodies.map((b) => ({ ...bodyAt(b, t), r: b.r, k: strength(b) }));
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
    this.grid = { canvas, c, hole, t };
    return canvas;
  }

  // -------------------------------------------------------------- worlds

  /** Paint a solid or icy world once and keep it. */
  sprite(body, key) {
    const saved = this.sprites.get(key);
    if (saved) return saved;
    const r = body.r * this.scale;
    const pad = Math.max(10, Math.min(r * 0.5, 56));
    const size = (r + pad) * 2;
    const [canvas, c] = layer(size * this.ratio, size * this.ratio);
    c.scale(this.ratio, this.ratio);
    c.translate(size / 2, size / 2);
    const random = seeded(Math.round(body.r * 97 + key.length * 13 + key.charCodeAt(key.length - 1) * 31));
    const kind = body.home ? 'home' : body.kind ?? 'world';
    const hue = kind === 'home' ? 90 : kind === 'ice' ? 225 : HUES[body.hue] ?? 262;
    const chroma = kind === 'home' ? 0.012 : kind === 'ice' ? 0.045 : CHROMA[body.hue] ?? 0.1;
    const light = kind === 'home' ? 0.94 : kind === 'ice' ? 0.92 : 0.74;
    const tone = (l, a = 1) => `oklch(${l} ${chroma} ${hue} / ${a})`;

    // Air
    const air = c.createRadialGradient(0, 0, r * 0.96, 0, 0, r + pad);
    air.addColorStop(0, tone(light, kind === 'home' ? 0.42 : 0.26));
    air.addColorStop(1, tone(light, 0));
    c.fillStyle = air;
    c.beginPath();
    c.arc(0, 0, r + pad, 0, TAU);
    c.fill();

    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.clip();
    const ground = c.createRadialGradient(-r * 0.42, -r * 0.5, r * 0.05, -r * 0.1, -r * 0.12, r * 1.25);
    ground.addColorStop(0, tone(light));
    ground.addColorStop(0.5, tone(light - 0.16));
    ground.addColorStop(1, tone(light - 0.46));
    c.fillStyle = ground;
    c.fillRect(-r, -r, r * 2, r * 2);

    if (kind === 'world') {
      c.rotate(-0.35);
      for (let k = 0; k < 6; k++) {
        const y = -r + random() * r * 2;
        c.fillStyle = random() < 0.5 ? tone(light + 0.1, 0.13) : tone(0.25, 0.14);
        c.beginPath();
        c.ellipse(0, y, r * 1.2, r * (0.05 + random() * 0.13), 0, 0, TAU);
        c.fill();
      }
      c.rotate(0.35);
    } else if (kind === 'home') {
      for (let k = 0; k < 7; k++) {
        const a = random() * TAU;
        const d = Math.sqrt(random()) * r * 0.8;
        c.fillStyle = tone(0.55, 0.22);
        c.beginPath();
        c.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.06 + random() * 0.14), 0, TAU);
        c.fill();
      }
    } else {
      c.strokeStyle = 'rgb(255 255 255 / 0.5)';
      c.lineWidth = Math.max(0.75, r * 0.02);
      for (let k = 0; k < 7; k++) {
        const a = random() * TAU;
        const b = a + 1.6 + random() * 1.8;
        c.beginPath();
        c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        c.lineTo(Math.cos(b) * r * 0.9, Math.sin(b) * r * 0.9);
        c.stroke();
      }
    }

    // Night side
    const night = c.createRadialGradient(-r * 0.5, -r * 0.6, r * 0.5, -r * 0.35, -r * 0.42, r * 1.62);
    night.addColorStop(0, 'rgb(0 0 0 / 0)');
    night.addColorStop(1, `rgb(0 0 8 / ${kind === 'world' ? 0.78 : 0.6})`);
    c.fillStyle = night;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();

    const made = { canvas, size };
    this.sprites.set(key, made);
    return made;
  }

  drawBody(body, k, hole, t, clock) {
    const c = this.ctx;
    const { x, y } = bodyAt(body, t);
    const [px, py] = this.at(x, y);
    const r = body.r * this.scale;

    if (body.kind === 'sun') {
      const breathe = 1 + Math.sin(clock * 1.7 + k) * 0.025;
      const glow = c.createRadialGradient(px, py, r * 0.8, px, py, r * 2.5 * breathe);
      glow.addColorStop(0, 'rgb(255 170 60 / 0.5)');
      glow.addColorStop(0.35, 'rgb(255 110 40 / 0.16)');
      glow.addColorStop(1, 'rgb(255 80 20 / 0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(px, py, r * 2.5 * breathe, 0, TAU);
      c.fill();
      const core = c.createRadialGradient(px, py, 0, px, py, r);
      core.addColorStop(0, '#fffaf0');
      core.addColorStop(0.55, '#ffe0a0');
      core.addColorStop(0.9, '#ffb347');
      core.addColorStop(1, '#ff9330');
      c.fillStyle = core;
      c.beginPath();
      c.arc(px, py, r, 0, TAU);
      c.fill();
      return;
    }

    if (body.kind === 'hole') {
      const reach = r * 4.2;
      const dark = c.createRadialGradient(px, py, r, px, py, reach);
      dark.addColorStop(0, 'rgb(0 0 0 / 0.95)');
      dark.addColorStop(1, 'rgb(0 0 0 / 0)');
      c.fillStyle = dark;
      c.beginPath();
      c.arc(px, py, reach, 0, TAU);
      c.fill();
      c.save();
      c.translate(px, py);
      c.rotate(-0.32);
      for (const [scale, alpha] of [[2.9, 0.16], [2.45, 0.3], [2.05, 0.5]]) {
        c.strokeStyle = `rgb(255 196 128 / ${alpha})`;
        c.lineWidth = r * 0.16;
        c.beginPath();
        c.ellipse(0, 0, r * scale, r * scale * 0.3, 0, 0, TAU);
        c.stroke();
      }
      const spin = (clock * 0.9) % TAU;
      c.strokeStyle = 'rgb(255 240 220 / 0.85)';
      c.lineWidth = r * 0.1;
      c.beginPath();
      c.ellipse(0, 0, r * 2.25, r * 0.675, 0, spin, spin + 1.2);
      c.stroke();
      c.restore();
      c.fillStyle = '#000';
      c.beginPath();
      c.arc(px, py, r * 1.12, 0, TAU);
      c.fill();
      c.strokeStyle = '#ffe9cf';
      c.lineWidth = Math.max(1.5, r * 0.07);
      c.stroke();
      return;
    }

    if (body.kind === 'pulsar') {
      for (let n = 0; n < 3; n++) {
        const f = (clock * 0.38 + n / 3) % 1;
        c.strokeStyle = `rgb(196 150 255 / ${(1 - f) * 0.42})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(px, py, r * (1 + f * 2.4), 0, TAU);
        c.stroke();
      }
      const core = c.createRadialGradient(px, py, 0, px, py, r);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.45, '#dcc2ff');
      core.addColorStop(1, '#8a4dff');
      c.fillStyle = core;
      c.beginPath();
      c.arc(px, py, r, 0, TAU);
      c.fill();
      return;
    }

    if (body.home) {
      const f = (clock * 0.45) % 1;
      c.strokeStyle = `rgb(255 255 255 / ${(1 - f) * 0.5})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(px, py, r + 4 + f * 22, 0, TAU);
      c.stroke();
      this.flag(px, py - r, clock);
    }
    const { canvas, size } = this.sprite(body, `${hole.name}${k}`);
    c.drawImage(canvas, px - size / 2, py - size / 2, size, size);
  }

  flag(x, y, clock, h = Math.max(26, 50 * this.scale)) {
    const c = this.ctx;
    c.strokeStyle = '#f5f5f7';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y + 4);
    c.lineTo(x, y - h);
    c.stroke();
    const w = h * 0.62;
    const wave = Math.sin(clock * 3) * h * 0.05;
    c.fillStyle = '#ff453a';
    c.beginPath();
    c.moveTo(x + 1, y - h);
    c.quadraticCurveTo(x + w * 0.5, y - h + wave, x + w, y - h * 0.79);
    c.quadraticCurveTo(x + w * 0.5, y - h * 0.62 - wave, x + 1, y - h * 0.56);
    c.fill();
  }

  // -------------------------------------------------------------- the ball

  path(points, style, width) {
    if (points.length < 2) return;
    const c = this.ctx;
    c.strokeStyle = style;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    points.forEach(([x, y], k) => {
      const [px, py] = this.at(x, y);
      if (k) c.lineTo(px, py);
      else c.moveTo(px, py);
    });
    c.stroke();
  }

  comet(points) {
    const tail = points.slice(-46);
    for (let k = 1; k < tail.length; k++) {
      const f = k / tail.length;
      this.path([tail[k - 1], tail[k]], `rgb(255 255 255 / ${f * 0.9})`, 1 + f * 4);
    }
  }

  ball(x, y) {
    const c = this.ctx;
    const [px, py] = this.at(x, y);
    const r = Math.max(5, BALL * this.scale);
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

    // Point to a ball that has left the screen.
    if (px < 0 || py < 0 || px > this.W || py > this.H) {
      const ex = Math.min(this.W - 22, Math.max(22, px));
      const ey = Math.min(this.H - 22, Math.max(22, py));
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
    const c = this.ctx;
    const [px, py] = this.at(x, y);
    points.forEach(([wx, wy], k) => {
      const [dx, dy] = this.at(wx, wy);
      c.fillStyle = `rgb(255 255 255 / ${0.95 - (k / points.length) * 0.75})`;
      c.beginPath();
      c.arc(dx, dy, 2.4, 0, TAU);
      c.fill();
    });
    const ring = 24;
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.strokeStyle = 'rgb(255 255 255 / 0.18)';
    c.beginPath();
    c.arc(px, py, ring, 0, TAU);
    c.stroke();
    c.strokeStyle = power > 0.85 ? '#ff9f0a' : '#2997ff';
    c.beginPath();
    c.arc(px, py, ring, -TAU / 4, -TAU / 4 + TAU * Math.max(0.001, power));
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

  // -------------------------------------------------------------- the title

  /** A great moon rising, a flag on top, and one shot forever on its way in. */
  title(clock, calm) {
    const c = this.ctx;
    const { W, H } = this;
    const R = Math.max(W * 0.43, Math.min(H * 0.62, 420));
    const cx = W / 2;
    const rise = Math.max(H * 0.745, 470);
    const cy = rise + R;
    if (this.titleHole?.key !== `${W}x${H}`) {
      const [x, y] = this.from(cx, cy);
      this.titleHole = { key: `${W}x${H}`, name: 'title', bodies: [{ x, y, r: R / this.scale, home: true, pull: 0.09 }] };
    }
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.drawImage(this.stars, 0, 0, W, H);
    c.drawImage(this.paintGrid(this.titleHole, 0), 0, 0, W, H);

    const { canvas, size } = this.sprite(this.titleHole.bodies[0], 'title0');
    c.drawImage(canvas, cx - size / 2, cy - size / 2, size, size);
    // Craters, flattened by how near they are to the edge we look across.
    for (const [angle, depth, width] of [[-0.42, 0.07, 0.07], [-0.24, 0.17, 0.12], [-0.07, 0.06, 0.05], [0.12, 0.13, 0.09], [0.3, 0.06, 0.06], [0.44, 0.16, 0.1], [0.02, 0.23, 0.06]]) {
      const reach = R * (1 - depth);
      c.save();
      c.translate(cx + Math.sin(angle) * reach, cy - Math.cos(angle) * reach);
      c.rotate(angle);
      const flat = 0.16 + depth * 1.5;
      c.fillStyle = 'rgb(70 68 64 / 0.34)';
      c.beginPath();
      c.ellipse(0, 0, R * width, R * width * flat, 0, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgb(255 252 244 / 0.3)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(0, 1, R * width, R * width * flat, 0, 0.1, Math.PI - 0.1);
      c.stroke();
      c.restore();
    }
    this.flag(cx, rise, clock, Math.min(110, H * 0.12));
    const dusk = c.createLinearGradient(0, rise, 0, H);
    dusk.addColorStop(0.2, 'rgb(0 0 0 / 0)');
    dusk.addColorStop(0.8, 'rgb(0 0 0 / 0.86)');
    dusk.addColorStop(1, '#000');
    c.fillStyle = dusk;
    c.fillRect(0, rise, W, H - rise);

    // The shot: in from the left edge, down beside the flag.
    const land = [cx - Math.min(70, W * 0.1), rise + 2];
    const from = [-30, rise - H * 0.02];
    const over = [W * 0.2, rise - H * 0.36];
    const arc = (f) => [0, 1].map((k) => (1 - f) ** 2 * from[k] + 2 * f * (1 - f) * over[k] + f * f * land[k]);
    const f = calm ? 0.62 : Math.min(1, ((clock + 1.6) % 6) / 3.2);
    for (let k = 0; k <= 46; k++) {
      const [x, y] = arc(k / 46);
      c.fillStyle = `rgb(255 255 255 / ${k / 46 <= f ? 0.7 : 0.2})`;
      c.beginPath();
      c.arc(x, y, 1.8, 0, TAU);
      c.fill();
    }
    const [bx, by] = arc(f);
    const glow = c.createRadialGradient(bx, by, 2, bx, by, 26);
    glow.addColorStop(0, 'rgb(255 255 255 / 0.55)');
    glow.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = glow;
    c.fillRect(bx - 26, by - 26, 52, 52);
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(bx, by - 5, 7, 0, TAU);
    c.fill();
  }

  // -------------------------------------------------------------- a frame

  /** Draw one frame. `scene` is a plain description of what is going on. */
  draw(scene) {
    const { hole, t, clock } = scene;
    const c = this.ctx;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.W, this.H);
    c.drawImage(this.stars, 0, 0, this.W, this.H);
    c.drawImage(this.paintGrid(hole, t), 0, 0, this.W, this.H);

    for (const body of hole.bodies) {
      if (!body.orbit) continue;
      const [ox, oy] = this.at(body.orbit.x, body.orbit.y);
      c.strokeStyle = 'rgb(255 255 255 / 0.13)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(ox, oy, body.orbit.radius * this.scale, 0, TAU);
      c.stroke();
    }
    for (const old of scene.trails) this.path(old, 'rgb(255 255 255 / 0.16)', 1.5);
    hole.bodies.forEach((body, k) => this.drawBody(body, k, hole, t, clock));
    if (scene.won) {
      const won = scene.won;
      for (let k = 1; k < won.length; k++) this.path([won[k - 1], won[k]], `rgb(255 255 255 / ${0.35 + (k / won.length) * 0.55})`, 3);
    }
    if (scene.aim) this.aim(scene.ball.x, scene.ball.y, scene.aim.points, scene.aim.power, scene.aim.drag);
    if (scene.trail.length) {
      this.path(scene.trail, 'rgb(255 255 255 / 0.3)', 1.5);
      if (scene.flying) this.comet(scene.trail);
    }
    if (scene.ball) this.ball(scene.ball.x, scene.ball.y);

    for (const s of scene.sparks) {
      const [px, py] = this.at(s.x, s.y);
      c.globalAlpha = Math.max(0, s.life);
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(px, py, s.size, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}
