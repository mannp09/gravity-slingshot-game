// The page of levels, each with a small map of itself.

import { LEVELS } from '../content/levels.js';
import { kindOf } from '../content/worlds.js';
import { bodyAt, FIELD } from '../core/physics.js';
import { disc, ring } from './canvas.js';
import { $, make } from './dom.js';

const COLORS = { target: '#ff453a', ice: '#cfe4ff', sun: '#ffb347', blackhole: '#000', pulsar: '#a97bff' };
const GROUND = { cobalt: '#5b86e5', clay: '#c9694c', sand: '#bfa05a', moss: '#5fa57c', slate: '#7d7fa6' };

function map(level) {
  const canvas = make('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const c = canvas.getContext('2d');
  const s = canvas.width / FIELD.width;
  for (const body of level.bodies) {
    if (body.orbit) ring(c, body.orbit.x * s, body.orbit.y * s, body.orbit.radius * s, 'rgb(255 255 255 / 0.22)', 1);
    const { x, y } = bodyAt(body, 0);
    const kind = kindOf(body);
    const r = Math.max(5, body.r * s);
    disc(c, x * s, y * s, r, COLORS[kind] ?? GROUND[body.hue]);
    if (kind === 'blackhole') ring(c, x * s, y * s, r, '#ffe9cf', 2);
    if (kind === 'target') disc(c, x * s, y * s, r * 0.45, '#fff');
  }
  return canvas;
}

export class Picker {
  constructor(progress, { onPick, onBuild }) {
    Object.assign(this, { progress, onPick, box: $('levels') });
    $('levels-close').addEventListener('click', () => this.box.close());
    this.box.addEventListener('click', (e) => e.target === this.box && this.box.close()); // the backdrop
    $('build-own').addEventListener('click', () => {
      this.box.close();
      onBuild();
    });
    $('erase').addEventListener('click', () => this.erase());
  }

  get open() {
    return this.box.open;
  }

  show() {
    this.fill();
    this.box.showModal();
  }

  fill() {
    const { progress } = this;
    $('level-grid').replaceChildren(...LEVELS.map((level, k) => {
      const best = progress.best[k];
      const reached = best && best.bend >= level.goal;
      const button = make('button', `level${reached ? ' reached' : best ? ' hit' : ''}`);
      button.type = 'button';
      button.append(map(level), make('b', '', `${k + 1}. ${level.name}`), make('span', '', best ? `${best.bend}\u00b0 of ${level.goal}\u00b0` : `Goal ${level.goal}\u00b0`));
      button.setAttribute('aria-label', `Level ${k + 1}, ${level.name}. ${best ? `Best bend ${best.bend} degrees, goal ${level.goal}.` : `Not hit yet. Goal ${level.goal} degrees.`}`);
      button.addEventListener('click', () => {
        this.box.close();
        this.onPick(k);
      });
      const item = make('li');
      item.append(button);
      return item;
    }));
    const goals = LEVELS.filter((level, k) => progress.best[k]?.bend >= level.goal).length;
    $('levels-text').textContent = progress.hits
      ? `${progress.hits} of ${LEVELS.length} hit, ${goals} curve ${goals === 1 ? 'goal' : 'goals'} reached.`
      : 'Hit the target. Then hit it with more curve.';
    $('erase').hidden = !progress.hits;
    $('erase').textContent = 'Start Over';
  }

  /** The first press asks, the second one erases. */
  erase() {
    if ($('erase').textContent === 'Start Over') {
      $('erase').textContent = 'Erase All Progress';
      return;
    }
    this.progress.clear();
    this.fill();
    $('level-grid').querySelector('button').focus();
  }
}
