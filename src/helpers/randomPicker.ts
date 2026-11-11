// slot is the saved number that a pick is for: the variant of a random floor
// or a part of a plant. count is how many values the number can have.
export type TRandomSlot = keyof IPlantPartIndexes | "variant";

export type TPickRandom = (
  x: number,
  y: number,
  slot: TRandomSlot,
  count: number,
) => number;

// A pick is kept for its slot and its count. So the top and the middle of a
// cactus get numbers of their own, a floor look that a tile got in hand does
// not go to a cactus on the tile, and a pick is never past its count.
export function createRandomPicker(random: () => number = Math.random) {
  const picks = new Map<string, number>();

  const pick: TPickRandom = (x, y, slot, count) => {
    const key = `${slot}:${count}:${x},${y}`;
    const picked = picks.get(key) ?? Math.floor(random() * count);

    picks.set(key, picked);

    return picked;
  };

  return {
    pick,
    reset: () => {
      picks.clear();
    },
  };
}
