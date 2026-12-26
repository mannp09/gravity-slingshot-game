import { LEVELS } from './content/levels.js';
import { Game } from './core/game.js';
import { nameFor, Progress } from './core/progress.js';
import { trace } from './core/search.js';
import { Builder } from './view/builder.js';
import { $ } from './view/dom.js';
import { Finder } from './view/finder.js';
import { Hands } from './view/hands.js';
import { Picker } from './view/picker.js';
import { Sky } from './view/sky.js';
import { Sound } from './view/sound.js';
import { Sparks } from './view/sparks.js';
import { Title } from './view/title.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('sky');

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const progress = new Progress(storage(), LEVELS.length);
const sound = new Sound(progress.sound);
const sparks = new Sparks(calm);
const sky = new Sky(canvas);
const title = new Title(sky, sparks, calm);
const finder = new Finder();
let screen = 'title'; // title, play or build
let ways = []; // the hint, when asked for
let clock = 0;

// ---------------------------------------------------------------- the game

const game = new Game({
  launch(power) {
    ways = [];
    sound.launch(power);
    navigator.vibrate?.(8);
    $('launches').textContent = game.launches;
    say('Hold to speed up.');
  },
  bounce({ x, y }) {
    sound.bounce();
    sparks.burst(x, y, 6, ['#cfe4ff']);
  },
  land(end, { x, y }) {
    sound.land();
    sparks.burst(x, y, 12, ['#d2d2d7']);
    say(end.body === 0 && game.launches === 1 ? 'Back where you started. Try more power.' : 'Launch again from here.');
  },
  lose({ kind }, { x, y }) {
    sound.lost();
    sparks.burst(x, y, 20, [kind === 'burned' ? '#ff9f0a' : '#8e8e93']);
    const what = { burned: 'Burned up', swallowed: 'Swallowed', lost: 'Lost in space' }[kind];
    say(`${what}. Launch again from the same spot.`);
  },
  hit({ bend, launches, comet }) {
    sound.hit();
    navigator.vibrate?.([12, 50, 24]);
    sparks.burst(comet.x, comet.y, 46, ['#fff', '#ff453a', '#2997ff', '#ffd60a']);
    showResult(bend, launches);
  },
}, { calm });

function show(next) {
  screen = next;
  document.body.dataset.mode = next;
  delete document.body.dataset.result;
  $('result').hidden = true;
  finder.stop();
  sparks.clear();
  ways = [];
  layout();
}

function play(level, index = null) {
  show('play');
  game.begin(level, index);
  if (index !== null) {
    progress.level = index;
    progress.save();
  }
  $('level-number').textContent = index === null ? 'Built Level' : `Level ${index + 1}`;
  $('level-name').textContent = level.name;
  $('goal').textContent = level.goal ? ` of ${level.goal}\u00b0` : '';
  $('launches').textContent = 0;
  say(level.hint);
  canvas.focus({ preventScroll: true });
}

const pick = (index) => play(LEVELS[index], index);
const again = () => play(game.level, game.index);

function say(text) {
  $('hint').textContent = text;
}

function showResult(bend, launches) {
  const { level, index } = game;
  const better = index !== null && progress.record(index, bend, launches);
  $('result-name').textContent = nameFor(bend);
  $('result-text').textContent = [
    `Gravity turned your path ${bend} ${bend === 1 ? 'degree' : 'degrees'}.`,
    !level.goal ? '' : bend >= level.goal ? 'Curve goal reached.' : `The curve goal is ${level.goal}.`,
    better ? 'A new best.' : '',
  ].filter(Boolean).join(' ');
  $('next').textContent = index === null ? 'Change It' : progress.done ? 'All Levels' : 'Next Level';
  setTimeout(() => {
    if (game.mode !== 'done' || screen !== 'play') return;
    $('result').hidden = false;
    document.body.dataset.result = 'yes';
    $('next').focus({ preventScroll: true });
  }, calm ? 100 : 700);
}

function onward() {
  if (game.index === null) build();
  else if (progress.done) picker.show();
  else pick(progress.nextOpen(game.index));
}

function showHint() {
  if (game.mode !== 'aim') return;
  const { level, rest } = game;
  say('Looking for a way.');
  finder.ask(level, { from: rest, depth: 2 }, (found) => {
    ways = found ? trace(level, found.shots.slice(0, 1), rest) : [];
    if (!found) say('No good way from here. Start this level again.');
    else say(found.launches === 1 ? 'Follow the line.' : 'Land there first, then launch again.');
  });
  canvas.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- building

const builder = new Builder(canvas, sky, finder, {
  active: () => screen === 'build',
  onChange(text) {
    if (screen !== 'build') return;
    history.replaceState(null, '', `#level=${text}`);
    progress.draft = text;
    progress.save();
  },
  onPlay: (level) => play(level),
});

function build() {
  show('build');
  builder.load(builder.bodies);
  canvas.focus({ preventScroll: true });
}

const shared = () => builder.open(/^#level=([\w.]{1,200})$/.exec(location.hash)?.[1]);

// ---------------------------------------------------------------- the page

const picker = new Picker(progress, { onPick: pick, onBuild: build });
const hands = new Hands(canvas, sky, game, {
  playing: () => screen === 'play' && !picker.open,
  onPress: () => sound.wake(),
});

/** Leave room for whatever controls are on screen. */
function layout() {
  if (screen === 'title') sky.resize({ top: 24, bottom: 24 });
  else sky.resize({ top: 76, bottom: document.querySelector(`footer.${screen}ing`).offsetHeight + 8 });
  title.reset();
}

function leaveLevel() {
  history.replaceState(null, '', location.pathname);
}

canvas.addEventListener('pointermove', (e) => screen === 'title' && title.pull(e.clientX, e.clientY));
canvas.addEventListener('pointerdown', (e) => screen === 'title' && title.pull(e.clientX, e.clientY));
canvas.addEventListener('pointerleave', () => screen === 'title' && title.pull());

document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || screen !== 'play' || picker.open) return;
  if (event.key === 'r') again();
  if (event.key === 'h') showHint();
});

// Pick up where the last visit stopped.
const opening = () => (progress.best[progress.level] ? progress.nextOpen(progress.level) ?? 0 : progress.level);
let linked = shared();
if (!linked) builder.open(progress.draft);
function nameStart() {
  $('start').textContent = linked ? 'Play This Level' : progress.hits && !progress.done ? `Play Level ${opening() + 1}` : 'Play';
}
nameStart();
function home() {
  linked = false;
  leaveLevel();
  nameStart();
  game.mode = 'title';
  show('title');
}
for (const button of document.querySelectorAll('.home')) button.addEventListener('click', home);
$('start').addEventListener('click', () => {
  sound.wake();
  if (linked) play(builder.level);
  else pick(opening());
});
$('title-build').addEventListener('click', build);
$('title-levels').addEventListener('click', () => picker.show());
$('open-levels').addEventListener('click', () => picker.show());
$('build-levels').addEventListener('click', () => {
  leaveLevel();
  picker.show();
});
$('again').addEventListener('click', again);
$('retry').addEventListener('click', again);
$('help').addEventListener('click', showHint);
$('next').addEventListener('click', onward);
$('levels').addEventListener('close', () => screen !== 'title' && canvas.focus({ preventScroll: true }));
window.addEventListener('hashchange', () => shared() && play(builder.level));

function showSound() {
  $('sound').setAttribute('aria-pressed', sound.on);
  $('sound').title = sound.on ? 'Sound on' : 'Sound off';
  $('sound').setAttribute('aria-label', $('sound').title);
}
$('sound').addEventListener('click', () => {
  sound.on = !sound.on;
  progress.sound = sound.on;
  progress.save();
  sound.wake();
  showSound();
  canvas.focus({ preventScroll: true });
});
showSound();

// ---------------------------------------------------------------- time

function scene() {
  if (screen === 'build') return builder.scene();
  const { mode, level, t, trail, trails, won, aiming, shot } = game;
  return {
    level, t, trail, trails, won, ways,
    comet: game.place(),
    flying: mode === 'fly',
    aim: mode === 'aim' && aiming ? { points: game.guide(), power: shot.power, drag: hands.drag } : null,
    label: hands.label,
  };
}

let last;
function frame(now) {
  const dt = Math.min((now - (last ?? now)) / 1000, 0.05);
  last = now;
  if (!calm) clock += dt;
  finder.tick();
  sparks.tick(dt);
  if (screen === 'title') {
    title.tick(dt);
    title.draw(clock);
  } else {
    if (screen === 'play') {
      game.update(dt);
      $('bend').textContent = `${game.bend}\u00b0`;
    }
    sky.draw({ ...scene(), clock, sparks: sparks.list });
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(canvas);
layout();
requestAnimationFrame(frame);
