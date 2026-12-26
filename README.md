# Lunar Links

**Eighteen holes of golf, played through gravity.** Every world pulls on the ball. Bend your shot around planets, bounce it off ice, stay clear of the suns, and land on the moon with the flag.

### [Play Lunar Links](https://mannp09.github.io/lunar-links/)

![A golf ball about to be hit past a black hole that bends the grid of space](preview.png)

## How To Play

- **Drag back anywhere and let go.** The further you pull, the harder you hit. The dots show the first part of the flight. The rest is up to you.
- **You play from wherever you land.** Any solid world is a safe stop.
- **Time stands still while you aim.** Moons only move while the ball is in the air.
- **Keyboard:** arrow keys to aim and set power, Shift for fine moves, Space to hit, R to restart the hole.

| World | What it does |
|---|---|
| Planets and moons | Pull the ball. Land on one and play on. |
| Suns | Burn the ball. Hit again from the same spot. |
| Ice | Bounces the ball until it slows down. |
| Black holes | Pull hard from far away and keep what they catch. |
| Violet stars | Push instead of pull. |

The grid behind the course is real information. It bends toward everything that pulls and away from everything that pushes, by how strongly it does.

## Under The Hood

- **Real gravity.** Every body pulls by the inverse square of its distance. Flights are stepped 120 times a second with velocity Verlet, which keeps energy steady along a long curve.
- **The same shot always flies the same way.** The physics has no clock and no randomness of its own, so a hole can be tested like any other function.
- **Every hole is proven.** [`scripts/solve.mjs`](scripts/solve.mjs) plays the course by search and only accepts shots whose neighbors work too. The tests replay its answers on all eighteen holes.
- **One course, two shapes.** On a phone held upright the course turns a quarter, so the tee is at the bottom and home is at the top.

| File | Job |
|---|---|
| [`src/physics.js`](src/physics.js) | The whole simulation, with no drawing |
| [`src/holes.js`](src/holes.js) | The course |
| [`src/sky.js`](src/sky.js) | Everything you see |
| [`src/score.js`](src/score.js) | Golf words, golf math and the saved round |
| [`src/main.js`](src/main.js) | Turns, input and buttons |

Plain JavaScript modules and one canvas. No engine, no build step, no dependencies. Sounds are synthesized, and scores stay in your browser.

## Run It

```sh
git clone https://github.com/mannp09/lunar-links.git
cd lunar-links
npx serve .
npm test
npm run solve
```

**Design your own hole:** add an entry to [`src/holes.js`](src/holes.js) and run `npm run solve` to find out if it can be finished.

## License

[MIT](LICENSE) © Mann Patel. The Manrope typeface is under the [SIL Open Font License](fonts/OFL.txt).
