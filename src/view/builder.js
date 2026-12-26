// Build a level by moving worlds around. A search runs the whole time and draws
// a way to the target as soon as there is one.

import { kindOf } from '../core/physics.js';
import { WORLDS } from '../content/worlds.js';
import { add, MOST_BODIES, PARTS, place, read, removable, STARTER, toLevel, write } from '../core/build.js';
import { trace } from '../core/search.js';
import { $, copy, make } from './dom.js';

const QUICK = { angles: 80, powers: 10, depth: 1 }; // while something moves
const FULL = { angles: 120, depth: 2 };

export class Builder {
  constructor(canvas, sky, finder, { active, onChange, onPlay }) {
    Object.assign(this, { canvas, sky, finder, active, onChange, chosen: null, drag: null, ways: [] });
    this.bodies = STARTER;
    this.level = toLevel(this.bodies);

    $('parts').append(...Object.keys(PARTS).filter((part) => part !== 'target').map((part) => {
      const button = make('button', 'part');
      button.type = 'button';
      button.append(make('i', part), make('span', '', WORLDS[part].name));
      button.setAttribute('aria-label', `Add ${WORLDS[part].name}. ${WORLDS[part].does}`);
      button.addEventListener('click', () => this.add(part));
      return button;
    }));
    $('size').addEventListener('input', () => this.change({ r: Number($('size').value) }, QUICK));
    $('size').addEventListener('change', () => this.look(FULL));
    $('remove').addEventListener('click', () => this.remove());
    $('chosen-done').addEventListener('click', () => this.choose(null));
    $('build-reset').addEventListener('click', () => this.load(STARTER));
    $('build-copy').addEventListener('click', () => copy($('build-copy'), location.href));
    $('build-play').addEventListener('click', () => onPlay(this.level));

    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const kind of ['pointerup', 'pointercancel']) canvas.addEventListener(kind, (e) => this.up(e));
    document.addEventListener('keydown', (e) => this.key(e));
  }

  /** Take a text from a link or from last time. False if it is not a level. */
  open(text) {
    const bodies = read(text);
    if (bodies) this.load(bodies);
    return Boolean(bodies);
  }

  load(bodies) {
    this.choose(null);
    this.set(bodies, FULL);
  }

  set(bodies, options) {
    this.bodies = bodies;
    this.level = toLevel(bodies);
    this.look(options);
    this.onChange(write(bodies));
    for (const button of $('parts').children) button.disabled = bodies.length >= MOST_BODIES;
  }

  /** Search for a way, and show it. */
  look(options) {
    if (!this.active()) return;
    const { level } = this;
    const quick = options === QUICK;
    if (!quick) $('build-status').textContent = 'Looking For A Way';
    this.finder[quick ? 'askNext' : 'ask'](level, options, (found) => {
      this.ways = found ? trace(level, found.shots) : [];
      if (quick) return;
      $('build-status').textContent = found ? `${['One Launch', 'Two Launches'][found.launches - 1]} Can Hit It` : 'No Way Found Yet';
    });
  }

  add(part) {
    const bodies = add(this.bodies, part);
    if (!bodies) {
      $('build-status').textContent = 'No Room Left';
      return;
    }
    this.set(bodies, FULL);
    this.choose(bodies.length - 1);
  }

  remove() {
    if (this.chosen === null || !removable(this.bodies, this.chosen)) return;
    const bodies = this.bodies.filter((_, k) => k !== this.chosen);
    this.choose(null);
    this.set(bodies, FULL);
  }

  change(to, options) {
    const bodies = place(this.bodies, this.chosen, to);
    if (bodies) this.set(bodies, options);
  }

  choose(k) {
    this.chosen = k;
    $('parts').hidden = k !== null;
    $('chosen').hidden = k === null;
    if (k === null) return;
    const body = this.bodies[k];
    const part = kindOf(body);
    $('chosen-name').textContent = k === 0 ? 'Launch Planet' : WORLDS[part].name;
    $('chosen-text').textContent = k === 0 ? 'Every comet starts here.' : WORLDS[part].does;
    Object.assign($('size'), { min: PARTS[part].least, max: PARTS[part].most, value: body.r });
    $('remove').hidden = !removable(this.bodies, k);
  }

  down(event) {
    if (!this.active() || this.drag || !event.isPrimary || event.button > 0) return;
    const k = this.sky.worldAt(this.level, 0, event.clientX, event.clientY, 16);
    this.choose(k);
    if (k === null) return;
    const [x, y] = this.sky.space.from(event.clientX, event.clientY);
    this.canvas.setPointerCapture(event.pointerId);
    this.drag = { id: event.pointerId, dx: this.bodies[k].x - x, dy: this.bodies[k].y - y };
  }

  move(event) {
    if (!this.active()) return;
    if (!this.drag) {
      this.canvas.classList.toggle('grab', this.sky.worldAt(this.level, 0, event.clientX, event.clientY) !== null);
      return;
    }
    if (event.pointerId !== this.drag.id) return;
    const [x, y] = this.sky.space.from(event.clientX, event.clientY);
    this.change({ x: x + this.drag.dx, y: y + this.drag.dy }, QUICK);
  }

  up(event) {
    if (event.pointerId !== this.drag?.id) return;
    this.drag = null;
    this.look(FULL);
  }

  key(event) {
    if (!this.active() || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('button, a, input')) return;
    if (event.key === 'Escape') return this.choose(null);
    if (event.key === 'n') return this.choose(((this.chosen ?? -1) + 1) % this.bodies.length);
    if (this.chosen === null) return;
    const { x, y, r } = this.bodies[this.chosen];
    const step = event.shiftKey ? 4 : 20;
    // Arrows go the way they point on screen, which is turned on a tall one.
    const go = (dx, dy) => {
      const angle = this.sky.space.direction(dx, dy);
      this.change({ x: x + Math.cos(angle) * step, y: y + Math.sin(angle) * step }, FULL);
    };
    const moves = {
      ArrowLeft: () => go(-1, 0),
      ArrowRight: () => go(1, 0),
      ArrowUp: () => go(0, -1),
      ArrowDown: () => go(0, 1),
      '+': () => this.change({ r: r + 4 }, FULL),
      '=': () => this.change({ r: r + 4 }, FULL),
      '-': () => this.change({ r: r - 4 }, FULL),
      Delete: () => this.remove(),
      Backspace: () => this.remove(),
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    moves[event.key]();
    if (this.chosen !== null) $('size').value = this.bodies[this.chosen].r;
  }

  scene() {
    return { level: this.level, t: 0, ways: this.ways, chosen: this.chosen };
  }
}
