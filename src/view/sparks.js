// Bits of light when something lands, bounces or burns.

export class Sparks {
  constructor(calm) {
    this.calm = calm;
    this.list = [];
  }

  burst(x, y, count, colors) {
    if (this.calm) return;
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 190;
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, size: 1 + Math.random() * 2, color: colors[k % colors.length] });
    }
  }

  tick(dt) {
    for (const s of this.list) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt * 1.5;
    }
    this.list = this.list.filter((s) => s.life > 0);
  }

  clear() {
    this.list = [];
  }
}
