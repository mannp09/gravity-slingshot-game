// The whole simulation. No drawing, no clock, no randomness: the same shot from
// the same place always flies the same way, in the browser and in the tests.
//
// Units are world units and seconds. The course is 1600 x 1000.

export const FIELD = { width: 1600, height: 1000, margin: 260 };
export const BALL = 10;
export const STEP = 1 / 120;
export const MAX_SPEED = 720;
export const MIN_SPEED = 90;
export const MAX_FLIGHT = 12;

const SURFACE_PULL = 900; // acceleration at the surface of an ordinary world
const TILT = (86 * Math.PI) / 180; // how far from straight up a shot may lean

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

/** Where the ball sits when it rests on a body. */
export function restingPlace(hole, rest) {
  const body = hole.bodies[rest.body];
  const at = bodyAt(body, rest.t);
  const reach = body.r + BALL;
  return { ...at, x: at.x + Math.cos(rest.angle) * reach, y: at.y + Math.sin(rest.angle) * reach };
}

export const tee = (hole) => ({ body: 0, angle: hole.teeAngle ?? 0, t: 0 });

/** Keep a shot from being fired into the ground. */
export function legalAngle(rest, angle) {
  let lean = angle - rest.angle;
  lean = Math.atan2(Math.sin(lean), Math.cos(lean));
  return rest.angle + Math.min(TILT, Math.max(-TILT, lean));
}

/** Put a ball in flight. power runs from 0 to 1. */
export function launch(hole, rest, { angle, power }) {
  const from = restingPlace(hole, rest);
  const [ax, ay] = pullOn(hole, from.x, from.y, rest.t);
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
    end: null,
  };
}

function pullOn(hole, x, y, t) {
  let ax = 0;
  let ay = 0;
  for (const body of hole.bodies) {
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
 * Advance a ball by one step. When the flight is over, ball.end becomes
 *   { kind: 'home' | 'landed', body, angle, t }   the ball has come to rest
 *   { kind: 'burned' | 'swallowed' | 'lost' }     back to where it was hit from
 */
export function advance(hole, ball) {
  if (ball.end) return ball;
  // Velocity Verlet: second order, and it conserves energy well over a flight.
  ball.vx += (ball.ax * STEP) / 2;
  ball.vy += (ball.ay * STEP) / 2;
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
  ball.t += STEP;
  ball.flown += STEP;
  [ball.ax, ball.ay] = pullOn(hole, ball.x, ball.y, ball.t);
  ball.vx += (ball.ax * STEP) / 2;
  ball.vy += (ball.ay * STEP) / 2;

  for (let k = 0; k < hole.bodies.length; k++) {
    const body = hole.bodies[k];
    const at = bodyAt(body, ball.t);
    const dx = ball.x - at.x;
    const dy = ball.y - at.y;
    const d = Math.hypot(dx, dy);
    const reach = body.r + BALL;
    if (d >= reach) continue;
    if (body.kind === 'sun') return finish(ball, { kind: 'burned', body: k });
    if (body.kind === 'hole') {
      // A black hole only takes the ball once it is well inside.
      if (d < body.r) return finish(ball, { kind: 'swallowed', body: k });
      continue;
    }
    const nx = dx / d;
    const ny = dy / d;
    const rvx = ball.vx - at.vx;
    const rvy = ball.vy - at.vy;
    const into = rvx * nx + rvy * ny;
    if (into >= 0) continue; // already on its way out
    const slow = -into < 70;
    if (body.kind === 'ice' && !slow) {
      const out = -into * 0.82;
      const tx = rvx - into * nx;
      const ty = rvy - into * ny;
      ball.vx = at.vx + tx * 0.98 + nx * out;
      ball.vy = at.vy + ty * 0.98 + ny * out;
      ball.x = at.x + nx * reach;
      ball.y = at.y + ny * reach;
      [ball.ax, ball.ay] = pullOn(hole, ball.x, ball.y, ball.t);
      ball.bounces++;
      continue;
    }
    return finish(ball, { kind: body.home ? 'home' : 'landed', body: k, angle: Math.atan2(dy, dx), t: ball.t });
  }

  const m = FIELD.margin;
  const out = ball.x < -m || ball.y < -m || ball.x > FIELD.width + m || ball.y > FIELD.height + m;
  if (out || ball.flown > MAX_FLIGHT) finish(ball, { kind: 'lost' });
  return ball;
}

function finish(ball, end) {
  ball.end = end;
  return ball;
}

/** Fly a shot to its end and return how it ended. */
export function fly(hole, rest, shot) {
  const ball = launch(hole, rest, shot);
  while (!ball.end) advance(hole, ball);
  return ball.end;
}

/** The first few moments of a shot, for the aiming guide. */
export function preview(hole, rest, shot, seconds) {
  const ball = launch(hole, rest, shot);
  const points = [];
  const steps = Math.round(seconds / STEP);
  for (let k = 0; k < steps && !ball.end; k++) {
    advance(hole, ball);
    if (k % 6 === 5) points.push([ball.x, ball.y]);
  }
  return points;
}
