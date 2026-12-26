// Runs a search a little at a time, so the page never stops moving.

import { search } from '../core/search.js';

const SLICE = 9; // milliseconds of each frame it may use

export class Finder {
  /** Start looking. done gets the answer, or null when there is no way. */
  ask(level, options, done) {
    this.job = { work: search(level, options), done };
    this.next = null;
  }

  /** Look once the current search is over. Only the latest question is kept. */
  askNext(level, options, done) {
    if (this.job) this.next = [level, options, done];
    else this.ask(level, options, done);
  }

  stop() {
    this.job = null;
    this.next = null;
  }

  /** Call once a frame. */
  tick() {
    const { job } = this;
    if (!job) return;
    const until = performance.now() + SLICE;
    do {
      const { done, value } = job.work.next();
      if (!done) continue;
      const { next } = this;
      this.job = null;
      this.next = null;
      job.done(value);
      if (next && !this.job) this.ask(...next);
      return;
    } while (performance.now() < until);
  }
}
