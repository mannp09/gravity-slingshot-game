// Levels people make: what is allowed, and how one fits in a link.

import { kindOf } from '../content/worlds.js';
import { COMET, FIELD } from './physics.js';

/** What can be placed, with sizes in world units. */
export const PARTS = {
  world: { code: 'w', r: 80, least: 40, most: 170, make: {} },
  ice: { code: 'i', r: 74, least: 40, most: 130, make: { kind: 'ice', pull: 0.5 } },
  sun: { code: 's', r: 90, least: 50, most: 160, make: { kind: 'sun' } },
  blackhole: { code: 'b', r: 42, least: 34, most: 56, make: { kind: 'blackhole', pull: 9 } },
  pulsar: { code: 'v', r: 48, least: 36, most: 64, make: { kind: 'pulsar', pull: -2.4 } },
  target: { code: 't', r: 40, least: 30, most: 60, make: { target: true, pull: 1.6 } },
};
export const MOST_BODIES = 10;
const HUES = ['cobalt', 'clay', 'sand', 'moss', 'slate'];
const GAP = COMET * 2 + 4; // always leave room for the comet

export function makeBody(part, x, y, r = PARTS[part].r, hue = 0) {
  const { least, most, make } = PARTS[part];
  const size = Math.round(Math.min(most, Math.max(least, r)));
  const keep = (v, limit) => Math.round(Math.min(limit - size, Math.max(size, v)));
  const body = { x: keep(x, FIELD.width), y: keep(y, FIELD.height), r: size, ...make };
  return part === 'world' ? { ...body, hue: HUES[hue % HUES.length] } : body;
}

const touching = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + GAP;

/** Does body k fit where it is? */
export const fits = (bodies, k) => bodies.every((other, n) => n === k || !touching(other, bodies[k]));

/** Move or resize body k, sliding around whatever is in the way. Returns the new list, or null. */
export function place(bodies, k, { x = bodies[k].x, y = bodies[k].y, r = bodies[k].r }) {
  const part = kindOf(bodies[k]);
  const hue = Math.max(0, HUES.indexOf(bodies[k].hue));
  let next = makeBody(part, x, y, r, hue);
  for (let round = 0; round < 6; round++) {
    const hit = bodies.find((other, n) => n !== k && touching(other, next));
    if (!hit) return bodies.map((b, n) => (n === k ? next : b));
    const dx = next.x - hit.x || 1;
    const dy = next.y - hit.y;
    const d = Math.hypot(dx, dy);
    const reach = hit.r + next.r + GAP + 1;
    next = makeBody(part, hit.x + (dx / d) * reach, hit.y + (dy / d) * reach, next.r, hue);
  }
  return null;
}

/** Add a part in the first clear spot, starting from the middle. */
export function add(bodies, part) {
  if (bodies.length >= MOST_BODIES) return null;
  const hue = bodies.length;
  for (let ring = 0; ring < 9; ring++) {
    for (let step = 0; step < (ring ? 12 : 1); step++) {
      const a = (step / 12) * Math.PI * 2 - Math.PI / 2;
      const body = makeBody(part, FIELD.width / 2 + Math.cos(a) * ring * 85, FIELD.height / 2 + Math.sin(a) * ring * 60, undefined, hue);
      const list = [...bodies, body];
      if (fits(list, list.length - 1)) return list;
    }
  }
  return null;
}

/** The first body is where you launch from, so it stays. So does the target. */
export const removable = (bodies, k) => k > 0 && !bodies[k].target;

export const toLevel = (bodies) => ({ name: 'Your Level', hint: 'Hit the target.', bodies });

export const STARTER = [makeBody('world', 260, 640, 78, 0), makeBody('world', 800, 480, 120, 1), makeBody('target', 1340, 380)];

/** A short text for the address bar: one letter, then x, y and size. */
export const write = (bodies) => bodies.map((b) => `${PARTS[kindOf(b)].code}${b.x}.${b.y}.${b.r}`).join('_');

/** Read it back. Anything out of bounds, overlapping or incomplete gives null. */
export function read(text) {
  const byCode = Object.fromEntries(Object.entries(PARTS).map(([part, { code }]) => [code, part]));
  const pieces = String(text ?? '').split('_');
  if (pieces.length < 2 || pieces.length > MOST_BODIES) return null;
  const bodies = [];
  for (const piece of pieces) {
    const match = /^([a-z])(\d{1,4})\.(\d{1,4})\.(\d{1,3})$/.exec(piece);
    const part = match && byCode[match[1]];
    if (!part) return null;
    const [x, y, r] = match.slice(2).map(Number);
    const body = makeBody(part, x, y, r, bodies.length);
    if (body.x !== x || body.y !== y || body.r !== r) return null;
    bodies.push(body);
  }
  const targets = bodies.filter((b) => b.target).length;
  if (kindOf(bodies[0]) !== 'world' || targets !== 1 || !bodies.every((_, k) => fits(bodies, k))) return null;
  return bodies;
}
