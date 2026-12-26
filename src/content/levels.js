// The levels. The first body of every level is where you launch from, and
// exactly one body is the target. Kinds: (none) solid ground, ice bounces, sun
// burns, blackhole swallows, pulsar pushes. goal is how many degrees of curve to
// aim for once the target is hit. scripts/solve.mjs proves each one.

const PI = Math.PI;
const world = (x, y, r, more = {}) => ({ x, y, r, ...more });
const target = (x, y, r = 34) => world(x, y, r, { target: true, pull: 1.6 });
const sun = (x, y, r) => world(x, y, r, { kind: 'sun' });
const ice = (x, y, r) => world(x, y, r, { kind: 'ice', pull: 0.5 });
const blackHole = (x, y, r, pull = 9) => world(x, y, r, { kind: 'blackhole', pull });
const pulsar = (x, y, r, pull) => world(x, y, r, { kind: 'pulsar', pull });
const around = (x, y, radius, period, phase, body) => ({ ...body, x: undefined, y: undefined, orbit: { x, y, radius, period, phase } });

export const LEVELS = [
  {
    name: 'First Light',
    goal: 25,
    hint: 'Drag back anywhere, then let go. Hit the target.',
    bodies: [world(330, 560, 84, { hue: 'cobalt' }), target(1230, 420, 44)],
  },
  {
    name: 'The Bend',
    goal: 120,
    hint: 'Gravity bends every shot. Aim to miss, and let the planet pull you around.',
    bodies: [world(260, 500, 70, { hue: 'sand' }), world(800, 520, 150, { hue: 'clay' }), target(1350, 480, 40)],
  },
  {
    name: 'Stepping Stone',
    goal: 100,
    hint: 'You launch again from wherever you land. A safe stop can be a good move.',
    bodies: [world(240, 800, 78, { hue: 'moss' }), world(800, 240, 88, { hue: 'cobalt' }), sun(800, 640, 120), target(1370, 800, 38)],
  },
  {
    name: 'Moonrise',
    goal: 30,
    hint: 'Moons only move while the comet is in the air. Lead the target.',
    bodies: [world(260, 720, 74, { hue: 'slate' }), world(1120, 460, 110, { hue: 'sand' }), around(1120, 460, 270, 9, 2.4, target(0, 0, 38))],
  },
  {
    name: 'The Narrows',
    goal: 160,
    hint: 'Two pulls, side by side. Fast is straight, slow is curved.',
    bodies: [world(230, 500, 66, { hue: 'clay' }), world(780, 270, 140, { hue: 'cobalt' }), world(780, 740, 140, { hue: 'moss' }), target(1370, 500, 36)],
  },
  {
    name: 'Sunburn',
    goal: 125,
    hint: 'Touch a sun and you go back to where you launched.',
    bodies: [world(250, 250, 72, { hue: 'moss' }), sun(820, 480, 150), world(1200, 210, 58, { hue: 'slate' }), target(1330, 800, 36)],
  },
  {
    name: 'Thin Ice',
    goal: 95,
    hint: 'Pale worlds are ice. The comet bounces until it runs out of speed.',
    bodies: [world(240, 740, 72, { hue: 'cobalt' }), sun(760, 700, 96), ice(780, 200, 110), target(1340, 700, 38)],
  },
  {
    name: 'Double Star',
    goal: 105,
    hint: 'The space between two suns is safe, if you are quick.',
    bodies: [world(220, 500, 66, { hue: 'sand' }), sun(740, 260, 112), sun(860, 760, 112), target(1390, 400, 36)],
  },
  {
    name: 'Crossing Traffic',
    goal: 130,
    hint: 'Three moons share one road. Watch where they go while you fly.',
    bodies: [
      world(230, 500, 70, { hue: 'slate' }),
      world(820, 500, 74, { hue: 'clay' }),
      around(820, 500, 250, 8, 0, world(0, 0, 40, { hue: 'cobalt' })),
      around(820, 500, 250, 8, (2 * PI) / 3, world(0, 0, 40, { hue: 'moss' })),
      around(820, 500, 250, 8, (4 * PI) / 3, world(0, 0, 40, { hue: 'sand' })),
      target(1390, 500, 38),
    ],
  },
  {
    name: 'Event Horizon',
    goal: 85,
    hint: 'A black hole pulls hard from far away. Give it room.',
    bodies: [world(240, 760, 72, { hue: 'cobalt' }), blackHole(800, 500, 46), target(1330, 240, 38)],
  },
  {
    name: 'Moving Start',
    goal: 110,
    hint: 'Your world is in orbit. Its speed goes into the launch.',
    bodies: [
      around(420, 500, 230, 10, -PI / 2, world(0, 0, 46, { hue: 'sand' })),
      world(420, 500, 96, { hue: 'clay' }),
      sun(980, 300, 100),
      target(1360, 560, 40),
    ],
    startAngle: 0,
  },
  {
    name: 'Push Back',
    goal: 35,
    hint: 'Violet stars push instead of pull.',
    bodies: [world(240, 500, 72, { hue: 'moss' }), pulsar(760, 240, 52, -2.4), pulsar(900, 760, 52, -2.4), target(1370, 420, 38)],
  },
  {
    name: 'Bank Shot',
    goal: 150,
    hint: 'No straight way in. Use the ice.',
    bodies: [world(240, 300, 70, { hue: 'clay' }), sun(640, 420, 100), sun(980, 640, 100), ice(1120, 180, 96), target(1340, 780, 40)],
  },
  {
    name: 'Eclipse',
    goal: 55,
    hint: 'The target hides behind the sun, then comes out to meet you.',
    bodies: [world(240, 500, 70, { hue: 'cobalt' }), sun(1020, 500, 120), around(1020, 500, 290, 11, 0.4, target(0, 0, 40))],
  },
  {
    name: 'The Slalom',
    goal: 25,
    hint: 'Pull, push, pull.',
    bodies: [
      world(200, 500, 62, { hue: 'sand' }),
      world(600, 300, 96, { hue: 'cobalt' }),
      pulsar(900, 720, 46, -2),
      world(1160, 300, 80, { hue: 'clay' }),
      target(1420, 620, 36),
    ],
  },
  {
    name: 'Two Abysses',
    goal: 380,
    hint: 'There is a quiet line between them.',
    bodies: [world(210, 500, 66, { hue: 'moss' }), blackHole(740, 230, 40, 8), blackHole(900, 780, 40, 8), world(820, 505, 40, { hue: 'slate' }), target(1400, 500, 36)],
  },
  {
    name: 'Ring Of Ice',
    goal: 30,
    hint: 'Find a gap, or make one off the wall.',
    bodies: [
      world(210, 800, 66, { hue: 'cobalt' }),
      target(1080, 460, 40),
      ...[0, 1, 2, 3, 4].map((k) => {
        const a = -PI / 2 + (k * 2 * PI) / 5;
        return ice(Math.round(1080 + Math.cos(a) * 250), Math.round(460 + Math.sin(a) * 250), 58);
      }),
    ],
  },
  {
    name: 'Long Way Round',
    goal: 75,
    hint: 'Everything you have met, once more.',
    bodies: [
      world(190, 780, 64, { hue: 'clay' }),
      sun(520, 420, 86),
      blackHole(900, 640, 38, 8),
      pulsar(900, 170, 44, -2.4),
      ice(1240, 820, 70),
      around(1290, 380, 170, 8, 1, target(0, 0, 36)),
      world(1290, 380, 64, { hue: 'sand' }),
    ],
  },
];
