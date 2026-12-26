import { HOLES, MAX_STROKES, TOTAL_PAR } from './holes.js';
import { advance, bodyAt, launch, legalAngle, preview, restingPlace, STEP, tee } from './physics.js';
import { nameFor, Scorebook, toPar } from './score.js';
import { Sky } from './sky.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GUIDE = 330; // how far ahead the aiming dots reach, in world units

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const book = new Scorebook(storage());
const sky = new Sky($('sky'));
const sound = new Sound(book.sound);

const game = {
  mode: 'title', // title, aim, fly, rewind, done
  index: book.hole,
  hole: HOLES[book.hole],
  rest: null,
  strokes: 0,
  ball: null,
  shot: { angle: 0, power: 0.5 },
  aiming: false,
  drag: null,
  t: 0,
  clock: 0,
  debt: 0, // simulated time still owed
  pace: 1,
  trail: [],
  trails: [],
  sparks: [],
};

// ------------------------------------------------------------ the hole

function begin(index) {
  Object.assign(game, {
    mode: 'aim', made: false, index, hole: HOLES[index], rest: tee(HOLES[index]), strokes: 0, ball: null,
    drag: null, aiming: false, t: 0, debt: 0, pace: 1, trail: [], trails: [], sparks: [],
  });
  book.hole = index;
  book.save();
  faceHome();
  document.body.dataset.mode = 'play';
  delete document.body.dataset.result;
  $('hole-number').textContent = `Hole ${index + 1}`;
  $('hole-name').textContent = game.hole.name;
  $('par').textContent = game.hole.par;
  $('result').hidden = true;
  say(game.hole.hint);
  tally();
  $('sky').focus({ preventScroll: true });
}

/** Point the keyboard aim roughly at home. */
function faceHome() {
  const from = restingPlace(game.hole, game.rest);
  const target = bodyAt(game.hole.bodies.find((b) => b.home), game.rest.t);
  game.shot = { angle: legalAngle(game.rest, Math.atan2(target.y - from.y, target.x - from.x)), power: 0.5 };
}

function tally() {
  $('strokes').textContent = game.strokes;
}

function say(text) {
  $('hint').textContent = text;
}

function shoot() {
  if (game.mode !== 'aim') return;
  sound.wake();
  game.strokes++;
  game.ball = launch(game.hole, game.rest, game.shot);
  game.trail = [[game.ball.x, game.ball.y]];
  game.mode = 'fly';
  game.aiming = false;
  game.drag = null;
  game.debt = 0;
  game.pace = 1;
  sound.launch(game.shot.power);
  navigator.vibrate?.(8);
  tally();
}

function arrive(end) {
  game.trails.push(game.trail);
  const { x, y } = game.ball;
  if (end.kind === 'home') {
    burst(x, y, 46, ['#fff', '#ff453a', '#2997ff', '#ffd60a']);
    game.rest = { body: end.body, angle: end.angle, t: end.t };
    game.trail = [];
    sound.home();
    navigator.vibrate?.([12, 50, 24]);
    finish(true);
    return;
  }
  if (end.kind === 'landed') {
    burst(x, y, 12, ['#d2d2d7']);
    game.rest = { body: end.body, angle: end.angle, t: end.t };
    game.trail = [];
    sound.land();
    if (game.strokes >= MAX_STROKES) return finish(false);
    game.mode = 'aim';
    faceHome();
    say(end.body === 0 && game.strokes === 1 ? 'Back on the tee world. Try more power.' : 'Play on from here.');
    return;
  }
  burst(x, y, 20, [end.kind === 'burned' ? '#ff9f0a' : '#8e8e93']);
  sound.lost();
  say({ burned: 'Burned up. Hit again from the same spot.', swallowed: 'Swallowed. Hit again from the same spot.', lost: 'Lost in space. Hit again from the same spot.' }[end.kind]);
  if (game.strokes >= MAX_STROKES) return finish(false);
  game.mode = 'rewind'; // the moons run back to where they were
  game.trail = [];
}

function finish(made) {
  game.mode = 'done';
  game.made = made;
  const strokes = made ? game.strokes : MAX_STROKES;
  const better = book.record(game.index, strokes);
  const { diff, played } = book.sum();
  $('result-name').textContent = nameFor(strokes, game.hole.par, made);
  $('result-text').textContent = [
    `${strokes} ${strokes === 1 ? 'stroke' : 'strokes'}, par ${game.hole.par}.`,
    better ? 'A new best.' : '',
    `${toPar(diff)} after ${played} ${played === 1 ? 'hole' : 'holes'}.`,
  ].filter(Boolean).join(' ');
  $('next').textContent = book.done ? 'See Scorecard' : 'Next Hole';
  setTimeout(() => {
    if (game.mode !== 'done') return;
    $('result').hidden = false;
    document.body.dataset.result = made && strokes === 1 ? 'ace' : 'done';
    $('next').focus({ preventScroll: true });
  }, made && !calm ? 700 : 100);
}

function onward() {
  if (book.done) openCard();
  else begin(book.nextOpen(game.index));
}

function burst(x, y, count, colors) {
  if (calm) return;
  for (let k = 0; k < count; k++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 190;
    game.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, size: 1 + Math.random() * 2, color: colors[k % colors.length] });
  }
}

// ------------------------------------------------------------ time

function fly(dt) {
  const { hole, ball } = game;
  // Ease into slow motion on the way in to home.
  const target = hole.bodies.find((b) => b.home);
  const at = bodyAt(target, ball.t);
  const dx = at.x - ball.x;
  const dy = at.y - ball.y;
  const near = Math.hypot(dx, dy) < target.r + 130 && dx * (ball.vx - at.vx) + dy * (ball.vy - at.vy) > 0;
  game.pace += ((near && !calm ? 0.35 : 1) - game.pace) * Math.min(1, dt * 10);
  game.debt += dt * game.pace;
  let bounces = ball.bounces;
  while (game.debt >= STEP && !ball.end) {
    advance(hole, ball);
    game.debt -= STEP;
    if (ball.bounces > bounces) {
      bounces = ball.bounces;
      sound.bounce();
      burst(ball.x, ball.y, 6, ['#cfe4ff']);
    }
    const last = game.trail.at(-1);
    if (Math.hypot(ball.x - last[0], ball.y - last[1]) > 7) game.trail.push([ball.x, ball.y]);
  }
  game.t = ball.t;
  if (ball.end) {
    game.trail.push([ball.x, ball.y]);
    arrive(ball.end);
  }
}

let last;
function frame(now) {
  const dt = Math.min((now - (last ?? now)) / 1000, 0.05);
  last = now;
  if (!calm) game.clock += dt;

  if (game.mode === 'fly') fly(dt);
  else if (game.mode === 'rewind') {
    game.t += (game.rest.t - game.t) * Math.min(1, dt * 9);
    if (calm || Math.abs(game.t - game.rest.t) < 0.01) {
      game.t = game.rest.t;
      game.mode = 'aim';
    }
  }

  for (const s of game.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt * 1.5;
  }
  game.sparks = game.sparks.filter((s) => s.life > 0);
  if (game.mode === 'title') sky.title(game.clock, calm);
  else sky.draw(scene());
  requestAnimationFrame(frame);
}

function scene() {
  const { mode, hole, rest, trail, trails, sparks, clock, t } = game;
  const base = { hole, t, clock, trail, trails, sparks, flying: mode === 'fly' };
  if (mode === 'fly') return { ...base, ball: game.ball };
  const ball = restingPlace(hole, mode === 'rewind' ? { ...rest, t } : rest);
  const aim = mode === 'aim' && game.aiming ? { points: guide(), power: game.shot.power, drag: game.drag } : null;
  return { ...base, ball, aim, won: game.made ? trails.at(-1) : null };
}

/** Aiming dots, cut to a fixed distance so soft shots are not easier to read. */
function guide() {
  const from = restingPlace(game.hole, game.rest);
  let length = 0;
  let [x, y] = [from.x, from.y];
  const reach = game.index < 2 ? GUIDE * 1.6 : GUIDE;
  return preview(game.hole, game.rest, game.shot, 3).filter(([px, py]) => {
    length += Math.hypot(px - x, py - y);
    [x, y] = [px, py];
    return length < reach;
  });
}

// ------------------------------------------------------------ hands

const canvas = $('sky');
const fullDrag = () => Math.min(280, Math.min(sky.W, sky.H) * 0.45);

canvas.addEventListener('pointerdown', (event) => {
  if (game.mode !== 'aim' || game.drag || !event.isPrimary || event.button > 0) return;
  sound.wake();
  game.aiming = false;
  canvas.setPointerCapture(event.pointerId);
  game.drag = { x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, id: event.pointerId };
});

canvas.addEventListener('pointermove', (event) => {
  const d = game.drag;
  if (!d || d.id !== event.pointerId) return;
  d.x = event.clientX;
  d.y = event.clientY;
  const pull = Math.hypot(d.x - d.x0, d.y - d.y0);
  game.aiming = pull > 12;
  if (game.aiming) {
    game.shot = { angle: sky.direction(d.x0 - d.x, d.y0 - d.y), power: Math.min(1, (pull - 12) / fullDrag()) };
  }
});

canvas.addEventListener('pointerup', (event) => {
  if (game.drag?.id !== event.pointerId) return;
  const ready = game.aiming;
  game.drag = null;
  game.aiming = false;
  if (ready) shoot();
});

canvas.addEventListener('pointercancel', (event) => {
  if (event.pointerId === game.drag?.id) cancel();
});

function cancel() {
  game.drag = null;
  game.aiming = false;
}

document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || $('card').open) return;
  if (event.key === 'Escape') return cancel();
  if (event.key === 'r' && document.body.dataset.mode === 'play') return begin(game.index);
  if (game.mode !== 'aim' || game.drag) return;
  const hits = event.key === ' ' || event.key === 'Enter';
  if (hits && (event.repeat || event.target.closest('button, a'))) return;
  const fine = event.shiftKey ? 0.2 : 1;
  const moves = {
    ArrowLeft: () => (game.shot.angle = legalAngle(game.rest, game.shot.angle - 0.035 * fine)),
    ArrowRight: () => (game.shot.angle = legalAngle(game.rest, game.shot.angle + 0.035 * fine)),
    ArrowUp: () => (game.shot.power = Math.min(1, game.shot.power + 0.02 * fine)),
    ArrowDown: () => (game.shot.power = Math.max(0.02, game.shot.power - 0.02 * fine)),
    ' ': shoot,
    Enter: shoot,
  };
  if (!moves[event.key]) return;
  event.preventDefault();
  if (event.key.startsWith('Arrow')) game.aiming = true;
  moves[event.key]();
});

// ------------------------------------------------------------ scorecard

function openCard() {
  const cell = (tag, text, className) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const nines = [['Out', 0, 9], ['In', 9, 18]].map(([label, from, to]) => {
    const list = cell('ol', undefined, 'nine');
    list.start = from + 1;
    for (let k = from; k < to; k++) {
      const strokes = book.round[k];
      const diff = strokes === null ? null : strokes - HOLES[k].par;
      const item = cell('li');
      const button = cell('button', undefined, 'row');
      button.type = 'button';
      button.append(
        cell('span', k + 1, 'n'),
        cell('span', HOLES[k].name, 'name'),
        cell('span', `Par ${HOLES[k].par}`, 'p'),
        cell('span', strokes ?? '\u2013', `s ${diff === null ? 'open' : diff < 0 ? 'under' : diff > 0 ? 'over' : 'even'}`),
      );
      button.setAttribute('aria-label', `Play hole ${k + 1}, ${HOLES[k].name}, par ${HOLES[k].par}, ${strokes === null ? 'not played' : `${strokes} strokes`}`);
      button.addEventListener('click', () => {
        $('card').close();
        begin(k);
      });
      item.append(button);
      list.append(item);
    }
    const sum = book.sum(from, to);
    const foot = cell('p', undefined, 'sum');
    foot.append(cell('span', label), cell('b', sum.played ? sum.strokes : '\u2013'));
    const nine = cell('section');
    nine.append(list, foot);
    return nine;
  });
  $('nines').replaceChildren(...nines);

  const total = book.sum();
  $('card-title').textContent = book.done ? `${total.strokes} (${toPar(total.diff)})` : 'Scorecard';
  $('card-text').textContent = book.done
    ? `Your round is in. Par is ${TOTAL_PAR}.`
    : total.played ? `${total.strokes} strokes, ${toPar(total.diff)} after ${total.played} ${total.played === 1 ? 'hole' : 'holes'}.` : `Eighteen holes, par ${TOTAL_PAR}. Pick any hole to start.`;
  $('share').hidden = !book.done;
  $('share').textContent = 'Copy Score';
  $('card').showModal();
}

$('share').addEventListener('click', async () => {
  const { strokes, diff } = book.sum();
  const text = `I shot ${strokes} (${toPar(diff)}) at Lunar Links, eighteen holes of gravity golf.\nhttps://mannp09.github.io/lunar-links/`;
  try {
    await navigator.clipboard.writeText(text);
    $('share').textContent = 'Copied';
  } catch {
    $('share').textContent = 'Copy Blocked';
  }
});
$('new-round').addEventListener('click', () => {
  book.newRound();
  $('card').close();
  begin(0);
});
$('card-close').addEventListener('click', () => $('card').close());
$('card').addEventListener('close', () => {
  if (game.mode === 'aim' || game.mode === 'fly') canvas.focus({ preventScroll: true });
});
$('card').addEventListener('click', (event) => {
  if (event.target === $('card')) $('card').close(); // a click on the backdrop
});

// ------------------------------------------------------------ buttons

function showSound() {
  $('sound').setAttribute('aria-pressed', sound.on);
  $('sound').setAttribute('aria-label', sound.on ? 'Sound on' : 'Sound off');
}

// Pick up where the last visit stopped, or start a fresh round after a full one.
const opening = book.done ? 0 : book.round[book.hole] === null ? book.hole : book.nextOpen(book.hole);
$('start').textContent = book.sum().played && !book.done ? `Play Hole ${opening + 1}` : 'Tee Off';
$('start').addEventListener('click', () => {
  sound.wake();
  if (book.done) book.newRound();
  begin(opening);
});
$('title-card').addEventListener('click', openCard);
$('open-card').addEventListener('click', openCard);
$('again').addEventListener('click', () => begin(game.index));
$('retry').addEventListener('click', () => begin(game.index));
$('next').addEventListener('click', onward);
$('sound').addEventListener('click', () => {
  sound.on = !sound.on;
  book.sound = sound.on;
  book.save();
  sound.wake();
  showSound();
  canvas.focus({ preventScroll: true });
});
showSound();

new ResizeObserver(() => sky.resize()).observe(canvas);
sky.resize();
requestAnimationFrame(frame);
