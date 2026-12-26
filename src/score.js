// Golf words, golf math, and remembering a round between visits.

import { HOLES, MAX_STROKES } from './holes.js';

const KEY = 'lunar-links';

export function nameFor(strokes, par, finished = true) {
  if (!finished) return 'Picked Up';
  if (strokes === 1) return 'Hole In One';
  const diff = strokes - par;
  return { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double Bogey', 3: 'Triple Bogey' }[diff] ?? `${diff} Over`;
}

/** Strokes against par as golfers write it. */
export const toPar = (diff) => (diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `\u2212${-diff}`);

const valid = (list) =>
  Array.from({ length: HOLES.length }, (_, k) => {
    const v = list?.[k];
    return Number.isInteger(v) && v >= 1 && v <= MAX_STROKES ? v : null;
  });

export class Scorebook {
  constructor(storage) {
    this.storage = storage;
    let saved = {};
    try {
      saved = JSON.parse(storage?.getItem(KEY)) ?? {};
    } catch {
      // A blocked or broken store just means starting fresh.
    }
    this.round = valid(saved.round);
    this.best = valid(saved.best);
    this.hole = Number.isInteger(saved.hole) && saved.hole >= 0 && saved.hole < HOLES.length ? saved.hole : 0;
    this.sound = saved.sound !== false;
  }

  save() {
    try {
      const { round, best, hole, sound } = this;
      this.storage?.setItem(KEY, JSON.stringify({ round, best, hole, sound }));
    } catch {
      // Private windows can refuse storage. The round still plays.
    }
  }

  /** Record a finished hole. Returns true if it beats an earlier best. */
  record(hole, strokes) {
    const before = this.best[hole];
    this.round[hole] = strokes;
    if (before === null || strokes < before) this.best[hole] = strokes;
    this.save();
    return before !== null && strokes < before;
  }

  newRound() {
    this.round = valid([]);
    this.hole = 0;
    this.save();
  }

  /** Totals for holes [from, to), counting only the ones played. */
  sum(from = 0, to = HOLES.length, list = this.round) {
    let strokes = 0;
    let par = 0;
    let played = 0;
    for (let k = from; k < to; k++) {
      if (list[k] === null) continue;
      strokes += list[k];
      par += HOLES[k].par;
      played++;
    }
    return { strokes, par, played, diff: strokes - par };
  }

  get done() {
    return this.round.every((v) => v !== null);
  }

  /** The next hole without a score, looking forward from here and wrapping. */
  nextOpen(from) {
    for (let k = 1; k <= HOLES.length; k++) {
      const hole = (from + k) % HOLES.length;
      if (this.round[hole] === null) return hole;
    }
    return null;
  }
}
