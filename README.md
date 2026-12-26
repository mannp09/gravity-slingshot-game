# Gravity Slingshot Game

**Bend a comet with gravity and hit the target.** Every world pulls. Swing around planets, bounce off ice, stay clear of the suns, and see how much of the turning you can leave to gravity.

### [Play The Gravity Slingshot Game](https://mannp09.github.io/gravity-slingshot-game/)

![A comet's path curving around two black holes on its way to a red and white target](preview.png)

## What You Can Do

- **Drag back anywhere and let go.** The further you pull, the faster you launch. The dots show the first part of the flight. The rest is up to you.
- **Hit the target, then hit it with more curve.** The game measures how many degrees gravity turned your path. Every one of the eighteen levels has a curve goal.
- **Launch again from wherever you land.** Any solid world is a safe stop, and time stands still while you aim.
- **Build your own.** Add planets, suns, ice, black holes and violet stars, then drag them around. A search runs the whole time and draws a way to the target as soon as there is one. The level lives in the link, so you can send it to someone.
- **Ask for a way.** The light bulb finds a launch from where you are and draws it.

| World | What it does |
|---|---|
| Planets and moons | Pull the comet. Land on one and launch again. |
| Suns | Pull, and burn what they catch. |
| Ice | Bounces the comet until it slows down. |
| Black holes | Pull hard from far away and keep what they catch. |
| Violet stars | Push instead of pull. |

**Keyboard:** arrow keys to aim, Shift for fine moves, Space to launch and to speed up a flight, H for a way, R to start again. In the builder, N picks a world, arrow keys move it, plus and minus resize it.

## How It Works

- **Gravity with one shortcut.** Every body pulls by the inverse square of its distance, and flights are stepped 120 times a second with [velocity Verlet](https://en.wikipedia.org/wiki/Verlet_integration#Velocity_Verlet), which keeps energy steady along a long curve. Worlds pull on the comet but not on each other, so moons run on fixed circles.
- **Bend is measured, not judged.** At every step the angle between the old and new velocity is added up. Bounces are left out, so only gravity counts.
- **The same launch always flies the same way.** The physics has no clock and no randomness of its own, so a level can be tested like any other function.
- **Every level is proven.** [`scripts/solve.mjs`](scripts/solve.mjs) tries thousands of launches per level and only accepts ones whose neighbors work too. The tests replay its answers for all eighteen targets and all eighteen curve goals, and check that aiming up to 0.4° off still gets there. The builder and the light bulb use the same search, a few milliseconds per frame.
- **The grid is real information.** It bends toward everything that pulls and away from everything that pushes, by how strongly it does. On the title screen your pointer is a black hole.
- **Links are checked.** A shared level is a short text of letters and whole numbers. Anything out of bounds, overlapping or incomplete is refused.

| Folder | Job |
|---|---|
| [`src/core/`](src/core) | The rules, with no drawing: [`physics.js`](src/core/physics.js), [`game.js`](src/core/game.js), [`search.js`](src/core/search.js), [`build.js`](src/core/build.js), [`progress.js`](src/core/progress.js) |
| [`src/content/`](src/content) | The levels, and what each kind of world does |
| [`src/view/`](src/view) | Everything you see, touch and hear |
| [`src/main.js`](src/main.js) | Connects them |
| [`test/`](test) | Physics, levels, game rules and shared links |

Plain JavaScript modules and one canvas. No engine, no build step, no dependencies. Sounds are synthesized, and progress stays in your browser.

## Run It

```sh
git clone https://github.com/mannp09/gravity-slingshot-game.git
cd gravity-slingshot-game
npx serve .
npm test
npm run solve
```

## License

[MIT](LICENSE) © Mann Patel. The Manrope typeface is under the [SIL Open Font License](fonts/OFL.txt).
