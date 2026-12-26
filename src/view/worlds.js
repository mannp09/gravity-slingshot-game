// Paints the worlds: planets, ice, suns, black holes, violet stars, targets.

import { kindOf } from '../content/worlds.js';
import { bodyAt } from '../core/physics.js';
import { disc, layer, ring, seeded, TAU } from './canvas.js';

const HUES = { cobalt: 262, clay: 38, sand: 82, moss: 152, slate: 285 };
const CHROMA = { cobalt: 0.13, clay: 0.12, sand: 0.09, moss: 0.09, slate: 0.05 };
const RED = '#e5342b';
const WHITE = '#fbf7f2';

export class Worlds {
  constructor(space) {
    this.space = space;
    this.sprites = new Map();
  }

  /** Forget painted worlds, after a resize or a long edit. */
  clear() {
    this.sprites.clear();
  }

  /** Paint a solid or icy world once and keep it. */
  sprite(body, k) {
    const key = `${kindOf(body)}/${body.hue}/${body.r}/${k}/${this.space.scale}/${this.space.ratio}`;
    const saved = this.sprites.get(key);
    if (saved) return saved;
    const r = body.r * this.space.scale;
    const pad = Math.max(10, Math.min(r * 0.5, 56));
    const size = (r + pad) * 2;
    const [canvas, c] = layer(size * this.space.ratio, size * this.space.ratio);
    c.scale(this.space.ratio, this.space.ratio);
    c.translate(size / 2, size / 2);
    const random = seeded(Math.round(body.r * 97 + k * 31));
    const kind = kindOf(body);
    const hue = kind === 'target' ? 60 : kind === 'ice' ? 225 : HUES[body.hue] ?? 262;
    const chroma = kind === 'target' ? 0.012 : kind === 'ice' ? 0.045 : CHROMA[body.hue] ?? 0.1;
    const light = kind === 'target' ? 0.94 : kind === 'ice' ? 0.92 : 0.74;
    const tone = (l, a = 1) => `oklch(${l} ${chroma} ${hue} / ${a})`;

    // Air
    const air = c.createRadialGradient(0, 0, r * 0.96, 0, 0, r + pad);
    air.addColorStop(0, tone(light, kind === 'target' ? 0.42 : 0.26));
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
    ground.addColorStop(1, tone(light - (kind === 'target' ? 0.2 : 0.46)));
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
    } else if (kind === 'target') {
      // Rings painted on a round world: each one sits a little nearer the light.
      for (const [size, fill] of [[0.8, RED], [0.56, WHITE], [0.33, RED]]) {
        const lift = (1 - size) * r * 0.1;
        disc(c, -lift, -lift, r * size, fill);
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
    night.addColorStop(1, `rgb(0 0 8 / ${{ world: 0.78, target: 0.42 }[kind] ?? 0.6})`);
    c.fillStyle = night;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();

    const made = { canvas, size };
    if (this.sprites.size > 80) this.clear(); // sizes tried while building pile up
    this.sprites.set(key, made);
    return made;
  }

  draw(body, k, t, clock) {
    const c = this.space.ctx;
    const { x, y } = bodyAt(body, t);
    const [px, py] = this.space.at(x, y);
    const r = body.r * this.space.scale;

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

    if (body.kind === 'blackhole') {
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

    if (body.target) {
      const f = (clock * 0.45) % 1;
      ring(c, px, py, r + 26 - f * 22, `rgb(255 105 97 / ${f * 0.75})`, 1.5); // closing in, not going out
    }
    const { canvas, size } = this.sprite(body, k);
    c.drawImage(canvas, px - size / 2, py - size / 2, size, size);
  }
}
