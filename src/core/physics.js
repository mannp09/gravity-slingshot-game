// The whole simulation. No drawing, no clock, no randomness: the same shot from
// the same place always flies the same way, in the browser and in the tests.
//
// Units are world units and seconds. The field is 1600 x 1000.

export const FIELD = { width: 1600, height: 1000, margin: 260 };
export const COMET = 10;
export const STEP = 1 / 120;
export const MAX_SPEED = 720;
export const MIN_SPEED = 90;
export const MAX_FLIGHT = 12;

const SURFACE_PULL = 900; // acceleration at the surface of an ordinary world
const TILT = (86 * Math.PI) / 180; // how far from straight up a shot may lean

/** What a body is: 'world', 'target', 'ice', 'sun', 'blackhole' or 'pulsar'. */
export const kindOf = (body) => (body.target ? 'target' : body.kind ?? 'world');

/** Where a body is, and how fast it moves, at time t. */
export function bodyAt(body, t) {
  const o = body.orbit;
  if (!o) return { x: body.x, y: body.y, vx: 0, vy: 0 };
  const w = (2 * Math.PI) / o.period;
  const a = o.phase + w * t;
  return {
    x: o.x + Math.cos(a) * o.radius,
    y: o.y + Math.sin(a) * o.radius,
    vx: -Math.sin(a) * o.radius * w,
    vy: Math.cos(a) * o.radius * w,
  };
}

/** Pull times distance squared. Bigger worlds pull harder. */
export const strength = (body) => SURFACE_PULL * body.r * body.r * (body.pull ?? 1);

/** Where the comet sits when it rests on a body. */
export function restingPlace(level, rest) {
  const body = level.bodies[rest.body];
  const at = bodyAt(body, rest.t);
  const reach = body.r + COMET;
  return { ...at, x: at.x + Math.cos(rest.angle) * reach, y: at.y + Math.sin(rest.angle) * reach };
}

/** The first launch of a level: from its first world, at time zero. */
export const start = (level) => ({ body: 0, angle: level.startAngle ?? 0, t: 0 });

/** Keep a launch from being aimed into the ground. */
export function legalAngle(rest, angle) {
  let lean = angle - rest.angle;
  lean = Math.atan2(Math.sin(lean), Math.cos(lean));
  return rest.angle + Math.min(TILT, Math.max(-TILT, lean));
}

/** Put the comet in flight. power runs from 0 to 1. */
export function launch(level, rest, { angle, power }) {
  const from = restingPlace(level, rest);
  const [ax, ay] = pullOn(level, from.x, from.y, rest.t);
  const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.min(1, Math.max(0, power));
  const a = legalAngle(rest, angle);
  return {
    x: from.x,
    y: from.y,
    vx: from.vx + Math.cos(a) * speed,
    vy: from.vy + Math.sin(a) * speed,
    ax,
    ay,
    t: rest.t,
    flown: 0,
    bounces: 0,
    bend: 0, // how far gravity has turned the path, in radians
    end: null,
  };
}

function pullOn(level, x, y, t) {
  let ax = 0;
  let ay = 0;
  for (const body of level.bodies) {
    const at = bodyAt(body, t);
    const dx = at.x - x;
    const dy = at.y - y;
    const d2 = Math.max(dx * dx + dy * dy, 100);
    const k = strength(body) / (d2 * Math.sqrt(d2));
    ax += dx * k;
    ay += dy * k;
  }
  return [ax, ay];
}

/**
 * Advance the comet by one step. When the flight is over, comet.end becomes
 *   { kind: 'hit' | 'landed', body, angle, t }    the comet has come to rest
 *   { kind: 'burned' | 'swallowed' | 'lost' }     back to where it was launched
 */
export function advance(level, comet) {
  if (comet.end) return comet;
  const { vx, vy } = comet;
  // Velocity Verlet: second order, and it conserves energy well over a flight.
  comet.vx += (comet.ax * STEP) / 2;
  comet.vy += (comet.ay * STEP) / 2;
  comet.x += comet.vx * STEP;
  comet.y += comet.vy * STEP;
  comet.t += STEP;
  comet.flown += STEP;
  [comet.ax, comet.ay] = pullOn(level, comet.x, comet.y, comet.t);
  comet.vx += (comet.ax * STEP) / 2;
  comet.vy += (comet.ay * STEP) / 2;
  comet.bend += Math.abs(Math.atan2(vx * comet.vy - vy * comet.vx, vx * comet.vx + vy * comet.vy));

  for (let k = 0; k < level.bodies.length; k++) {
    const body = level.bodies[k];
    const at = bodyAt(body, comet.t);
    const dx = comet.x - at.x;
    const dy = comet.y - at.y;
    const d = Math.hypot(dx, dy);
    const reach = body.r + COMET;
    if (d >= reach) continue;
    if (body.kind === 'sun') return finish(comet, { kind: 'burned', body: k });
    if (body.kind === 'blackhole') {
      // A black hole only takes the comet once it is well inside.
      if (d < body.r) return finish(comet, { kind: 'swallowed', body: k });
      continue;
    }
    const nx = dx / d;
    const ny = dy / d;
    const rvx = comet.vx - at.vx;
    const rvy = comet.vy - at.vy;
    const into = rvx * nx + rvy * ny;
    if (into >= 0) continue; // already on its way out
    const slow = -into < 70;
    if (body.kind === 'ice' && !slow) {
      const out = -into * 0.82;
      const tx = rvx - into * nx;
      const ty = rvy - into * ny;
      comet.vx = at.vx + tx * 0.98 + nx * out;
      comet.vy = at.vy + ty * 0.98 + ny * out;
      comet.x = at.x + nx * reach;
      comet.y = at.y + ny * reach;
      [comet.ax, comet.ay] = pullOn(level, comet.x, comet.y, comet.t);
      comet.bounces++;
      continue;
    }
    return finish(comet, { kind: body.target ? 'hit' : 'landed', body: k, angle: Math.atan2(dy, dx), t: comet.t });
  }

  const m = FIELD.margin;
  const out = comet.x < -m || comet.y < -m || comet.x > FIELD.width + m || comet.y > FIELD.height + m;
  if (out || comet.flown > MAX_FLIGHT) finish(comet, { kind: 'lost' });
  return comet;
}

function finish(comet, end) {
  comet.end = end;
  return comet;
}

/** Fly a shot to its end and return how it ended. */
export function fly(level, rest, shot) {
  const comet = launch(level, rest, shot);
  while (!comet.end) advance(level, comet);
  return { ...comet.end, bend: comet.bend };
}

/** The first few moments of a shot, for the aiming guide. */
export function preview(level, rest, shot, seconds) {
  const comet = launch(level, rest, shot);
  const points = [];
  const steps = Math.round(seconds / STEP);
  for (let k = 0; k < steps && !comet.end; k++) {
    advance(level, comet);
    if (k % 6 === 5) points.push([comet.x, comet.y]);
  }
  return points;
}
