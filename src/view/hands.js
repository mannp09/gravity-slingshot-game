// Hands on the sky: drag to aim, hold to hurry, tap a world to ask about it.

import { kindOf } from '../core/physics.js';
import { WORLDS } from '../content/worlds.js';

const LEAST_DRAG = 12;

export class Hands {
  /** playing says if the game wants input at all. onPress runs on every touch or key. */
  constructor(canvas, sky, game, { playing, onPress }) {
    Object.assign(this, { canvas, sky, game, playing, onPress, drag: null, label: null });
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => e.pointerId === this.drag?.id && this.cancel());
    canvas.addEventListener('pointerleave', () => !this.drag && (this.label = null));
    document.addEventListener('keydown', (e) => this.key(e));
    document.addEventListener('keyup', (e) => e.key === ' ' && (this.game.hurry = false));
    window.addEventListener('blur', () => (this.game.hurry = false));
  }

  down(event) {
    if (!this.playing() || this.drag || !event.isPrimary || event.button > 0) return;
    this.onPress();
    if (this.game.mode === 'fly') this.game.hurry = true;
    if (this.game.mode !== 'aim') return;
    this.game.aiming = false;
    this.label = null;
    this.canvas.setPointerCapture(event.pointerId);
    this.drag = { x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, id: event.pointerId };
  }

  move(event) {
    if (!this.playing()) return;
    const d = this.drag;
    if (!d) {
      if (event.pointerType === 'mouse') this.ask(event.clientX, event.clientY);
      return;
    }
    if (d.id !== event.pointerId) return;
    d.x = event.clientX;
    d.y = event.clientY;
    const pull = Math.hypot(d.x - d.x0, d.y - d.y0);
    const { game, sky } = this;
    game.aiming = pull > LEAST_DRAG;
    if (!game.aiming) return;
    const full = Math.min(280, Math.min(sky.space.W, sky.space.H) * 0.45);
    game.shot = { angle: sky.space.direction(d.x0 - d.x, d.y0 - d.y), power: Math.min(1, (pull - LEAST_DRAG) / full) };
  }

  up(event) {
    this.game.hurry = false;
    if (this.drag?.id !== event.pointerId) return;
    const ready = this.game.aiming;
    this.cancel();
    if (ready) this.game.shoot();
    else this.ask(event.clientX, event.clientY, 14);
  }

  cancel() {
    this.drag = null;
    this.game.aiming = false;
  }

  /** Show what a world does. */
  ask(x, y, slack = 2) {
    const { game, sky } = this;
    const body = game.mode === 'aim' ? sky.worldAt(game.level, game.t, x, y, slack) : null;
    this.label = body === null ? null : { body, ...WORLDS[kindOf(game.level.bodies[body])] };
  }

  key(event) {
    if (!this.playing() || event.metaKey || event.ctrlKey || event.altKey) return;
    const { game } = this;
    if (event.key === 'Escape') return this.cancel();
    const go = event.key === ' ' || event.key === 'Enter';
    if (go && event.target.closest?.('button, a, input')) return;
    if (event.key === ' ' && game.mode === 'fly') {
      event.preventDefault();
      game.hurry = true;
      return;
    }
    if (game.mode !== 'aim' || this.drag || (go && event.repeat)) return;
    const fine = event.shiftKey ? 0.2 : 1;
    const moves = {
      ArrowLeft: () => game.turn(-0.035 * fine),
      ArrowRight: () => game.turn(0.035 * fine),
      ArrowUp: () => game.push(0.02 * fine),
      ArrowDown: () => game.push(-0.02 * fine),
      ' ': () => game.shoot(),
      Enter: () => game.shoot(),
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    this.label = null;
    this.onPress();
    moves[event.key]();
  }
}
