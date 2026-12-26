// What every kind of world is called, and what it does to a comet.

export const WORLDS = {
  world: { name: 'Planet', does: 'Pulls. Land on it and launch again.' },
  target: { name: 'Target', does: 'Hit it to win.' },
  ice: { name: 'Ice', does: 'Bounces the comet until it slows down.' },
  sun: { name: 'Sun', does: 'Pulls, and burns what it catches.' },
  blackhole: { name: 'Black Hole', does: 'Pulls hard from far away. Keeps what it catches.' },
  pulsar: { name: 'Violet Star', does: 'Pushes instead of pulls.' },
};

export const kindOf = (body) => (body.target ? 'target' : body.kind ?? 'world');
