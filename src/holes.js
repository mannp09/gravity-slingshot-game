// The course. The first body of every hole is the tee, and exactly one body is
// home. Kinds: (none) solid ground, ice bounces, sun burns, hole swallows,
// pulsar pushes. Par is checked by scripts/solve.mjs.

const PI = Math.PI;
const world = (x, y, r, more = {}) => ({ x, y, r, ...more });
const home = (x, y, r = 34) => world(x, y, r, { home: true, pull: 1.6 });
const sun = (x, y, r) => world(x, y, r, { kind: 'sun' });
const ice = (x, y, r) => world(x, y, r, { kind: 'ice', pull: 0.5 });
const hole = (x, y, r, pull = 9) => world(x, y, r, { kind: 'hole', pull });
const pulsar = (x, y, r, pull) => world(x, y, r, { kind: 'pulsar', pull });
const around = (x, y, radius, period, phase, body) => ({ ...body, x: undefined, y: undefined, orbit: { x, y, radius, period, phase } });

export const HOLES = [
  {
    name: 'First Light', par: 2,
    hint: 'Drag back anywhere, then let go. Land on the moon with the flag.',
    bodies: [world(330, 560, 84, { hue: 'cobalt' }), home(1230, 420, 44)],
  },
  {
    name: 'The Bend', par: 2,
    hint: 'Gravity bends every shot. Aim to miss, and let the planet pull you around.',
    bodies: [world(260, 500, 70, { hue: 'sand' }), world(800, 520, 150, { hue: 'clay' }), home(1350, 480, 40)],
  },
  {
    name: 'Stepping Stone', par: 3,
    hint: 'You play from wherever you land. A safe stop is a good shot.',
    bodies: [world(240, 800, 78, { hue: 'moss' }), world(800, 240, 88, { hue: 'cobalt' }), sun(800, 640, 120), home(1370, 800, 38)],
  },
  {
    name: 'Moonrise', par: 3,
    hint: 'Moons only move while the ball is in the air. Lead the target.',
    bodies: [world(260, 720, 74, { hue: 'slate' }), world(1120, 460, 110, { hue: 'sand' }), around(1120, 460, 270, 9, 2.4, home(0, 0, 38))],
  },
  {
    name: 'The Narrows', par: 3,
    hint: 'Two pulls, side by side. Fast is straight, slow is curved.',
    bodies: [world(230, 500, 66, { hue: 'clay' }), world(780, 270, 140, { hue: 'cobalt' }), world(780, 740, 140, { hue: 'moss' }), home(1370, 500, 36)],
  },
  {
    name: 'Sunburn', par: 3,
    hint: 'Touch a sun and you go back to where you hit from.',
    bodies: [world(250, 250, 72, { hue: 'moss' }), sun(820, 480, 150), world(1200, 210, 58, { hue: 'slate' }), home(1330, 800, 36)],
  },
  {
    name: 'Thin Ice', par: 3,
    hint: 'Pale worlds are ice. The ball bounces until it runs out of speed.',
    bodies: [world(240, 740, 72, { hue: 'cobalt' }), sun(760, 700, 96), ice(780, 200, 110), home(1340, 700, 38)],
  },
  {
    name: 'Double Star', par: 3,
    hint: 'The space between two suns is safe, if you are quick.',
    bodies: [world(220, 500, 66, { hue: 'sand' }), sun(740, 260, 112), sun(860, 760, 112), home(1390, 400, 36)],
  },
  {
    name: 'Crossing Traffic', par: 3,
    hint: 'Three moons share one road. Watch where they go while you fly.',
    bodies: [
      world(230, 500, 70, { hue: 'slate' }),
      world(820, 500, 74, { hue: 'clay' }),
      around(820, 500, 250, 8, 0, world(0, 0, 40, { hue: 'cobalt' })),
      around(820, 500, 250, 8, (2 * PI) / 3, world(0, 0, 40, { hue: 'moss' })),
      around(820, 500, 250, 8, (4 * PI) / 3, world(0, 0, 40, { hue: 'sand' })),
      home(1390, 500, 38),
    ],
  },
  {
    name: 'Event Horizon', par: 3,
    hint: 'A black hole pulls hard from far away. Give it room.',
    bodies: [world(240, 760, 72, { hue: 'cobalt' }), hole(800, 500, 46), home(1330, 240, 38)],
  },
  {
    name: 'Moving Tee', par: 3,
    hint: 'Your tee is in orbit. Its speed goes into the shot.',
    bodies: [
      around(420, 500, 230, 10, -PI / 2, world(0, 0, 46, { hue: 'sand' })),
      world(420, 500, 96, { hue: 'clay' }),
      sun(980, 300, 100),
      home(1360, 560, 40),
    ],
    teeAngle: 0,
  },
  {
    name: 'Push Back', par: 3,
    hint: 'Violet stars push instead of pull.',
    bodies: [world(240, 500, 72, { hue: 'moss' }), pulsar(760, 240, 52, -2.4), pulsar(900, 760, 52, -2.4), home(1370, 420, 38)],
  },
  {
    name: 'Bank Shot', par: 3,
    hint: 'No straight way in. Use the ice.',
    bodies: [world(240, 300, 70, { hue: 'clay' }), sun(640, 420, 100), sun(980, 640, 100), ice(1120, 180, 96), home(1340, 780, 40)],
  },
  {
    name: 'Eclipse', par: 3,
    hint: 'Home hides behind the sun, then comes out to meet you.',
    bodies: [world(240, 500, 70, { hue: 'cobalt' }), sun(1020, 500, 120), around(1020, 500, 290, 11, 0.4, home(0, 0, 40))],
  },
  {
    name: 'The Slalom', par: 4,
    hint: 'Pull, push, pull.',
    bodies: [
      world(200, 500, 62, { hue: 'sand' }),
      world(600, 300, 96, { hue: 'cobalt' }),
      pulsar(900, 720, 46, -2),
      world(1160, 300, 80, { hue: 'clay' }),
      home(1420, 620, 36),
    ],
  },
  {
    name: 'Two Abysses', par: 4,
    hint: 'There is a quiet line between them.',
    bodies: [world(210, 500, 66, { hue: 'moss' }), hole(740, 230, 40, 8), hole(900, 780, 40, 8), world(820, 505, 40, { hue: 'slate' }), home(1400, 500, 36)],
  },
  {
    name: 'Ring Of Ice', par: 4,
    hint: 'Find a gap, or make one off the wall.',
    bodies: [
      world(210, 800, 66, { hue: 'cobalt' }),
      home(1080, 460, 40),
      ...[0, 1, 2, 3, 4].map((k) => {
        const a = -PI / 2 + (k * 2 * PI) / 5;
        return ice(Math.round(1080 + Math.cos(a) * 250), Math.round(460 + Math.sin(a) * 250), 58);
      }),
    ],
  },
  {
    name: 'Long Way Home', par: 4,
    hint: 'Everything you have met, once more.',
    bodies: [
      world(190, 780, 64, { hue: 'clay' }),
      sun(520, 420, 86),
      hole(900, 640, 38, 8),
      pulsar(900, 170, 44, -2.4),
      ice(1240, 820, 70),
      around(1290, 380, 170, 8, 1, home(0, 0, 36)),
      world(1290, 380, 64, { hue: 'sand' }),
    ],
  },
];

export const TOTAL_PAR = HOLES.reduce((n, h) => n + h.par, 0);
export const MAX_STROKES = 10;
