// Remembers what has been hit between visits, and names a good curve.

const KEY = 'lunar-links-levels';

export const degrees = (radians) => Math.round((radians * 180) / Math.PI);

/** A name for how much gravity did. */
export function nameFor(bend) {
  const names = [[20, 'Straight Shot'], [60, 'Gentle Curve'], [120, 'Good Bend'], [200, 'Slingshot'], [360, 'Swing Around']];
  return names.find(([below]) => bend < below)?.[1] ?? 'Full Orbit';
}

const whole = (v, least, most) => Number.isInteger(v) && v >= least && v <= most;
const valid = (list, count) =>
  Array.from({ length: count }, (_, k) => {
    const v = list?.[k];
    return whole(v?.bend, 0, 9999) && whole(v?.launches, 1, 9999) ? { bend: v.bend, launches: v.launches } : null;
  });

export class Progress {
  /** count is how many levels there are. */
  constructor(storage, count) {
    this.storage = storage;
    this.count = count;
    let saved = {};
    try {
      saved = JSON.parse(storage?.getItem(KEY)) ?? {};
    } catch {
      // A blocked or broken store just means starting fresh.
    }
    this.best = valid(saved.best, count);
    this.level = whole(saved.level, 0, count - 1) ? saved.level : 0;
    this.sound = saved.sound !== false;
    this.draft = typeof saved.draft === 'string' ? saved.draft : ''; // the level being built, checked when it is read
  }

  save() {
    try {
      const { best, level, sound, draft } = this;
      this.storage?.setItem(KEY, JSON.stringify({ best, level, sound, draft }));
    } catch {
      // Private windows can refuse storage. The game still plays.
    }
  }

  /** Keep the biggest bend and the fewest launches. True if the bend is a new best. */
  record(level, bend, launches) {
    const before = this.best[level];
    this.best[level] = { bend: Math.max(bend, before?.bend ?? 0), launches: Math.min(launches, before?.launches ?? Infinity) };
    this.save();
    return before !== null && bend > before.bend;
  }

  clear() {
    this.best = valid([], this.count);
    this.level = 0;
    this.save();
  }

  get hits() {
    return this.best.filter(Boolean).length;
  }

  get bend() {
    return this.best.reduce((n, b) => n + (b?.bend ?? 0), 0);
  }

  get done() {
    return this.hits === this.count;
  }

  /** The next level not hit yet, looking forward from here and wrapping. */
  nextOpen(from) {
    for (let k = 1; k <= this.count; k++) {
      const level = (from + k) % this.count;
      if (!this.best[level]) return level;
    }
    return null;
  }
}
