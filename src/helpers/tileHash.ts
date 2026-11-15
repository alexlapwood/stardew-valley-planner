function mix(value: number) {
  const hash = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  const mixed = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);

  return mixed ^ (mixed >>> 16);
}

// The game flips some things at random when it makes them, and the plan has
// no save to read the flip from. A hash of the tile stands in for it, so that
// a thing never flips from one draw to the next. Each kind of thing has its
// own seed, so that 2 kinds on the same tiles do not flip the same way.
export function isFlippedAt({ x, y }: IFarmTile, seed: number) {
  return (mix(mix(x + seed) ^ y) & 1) === 1;
}

// A pick from 0 to count - 1 that stands in for a random roll of the game, as
// isFlippedAt does. The seed is mixed first, so that 2 seeds side by side do
// not give the picks of 2 tiles side by side.
export function pickAt({ x, y }: IFarmTile, seed: number, count: number) {
  const unit = (mix(mix(mix(seed) + x) ^ y) >>> 0) / 2 ** 32;

  return Math.floor(unit * count);
}
