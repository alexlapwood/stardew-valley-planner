export const ruleAlphabet =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";

export const requiredRuleFlags: readonly TTileRuleFlag[] = [
  "blocked",
  "buildable",
  "crabPot",
  "floorable",
  "noFurniture",
  "noSprinklers",
  "tillable",
  "water",
  "wildTreeSeed",
];

export const optionalRuleFlags: readonly (keyof IFarmRuleFlags)[] = [
  "treeGrowthBlocked",
];

const ruleValues = new Map<string, number>(
  Array.from(ruleAlphabet, (character, value) => [character, value]),
);

const bitsPerRulePlane = 6;

// The flags are in a Uint32Array and go through 32-bit bitwise operations, so
// only 5 planes of 6 bits fit.
const maxRulePlanes = 5;

export function decodeRuleRows(
  rows: readonly string[],
  width: number,
  height: number,
) {
  if (rows.length !== height) {
    throw new Error(`The rules have ${rows.length} rows, not ${height}.`);
  }

  const flags = new Uint8Array(width * height);

  rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`Rules row ${y} has ${row.length} tiles, not ${width}.`);
    }

    Array.from(row).forEach((character, x) => {
      const value = ruleValues.get(character);

      if (value === undefined) {
        throw new Error(
          `The rules have a bad value "${character}" at ${x}, ${y}.`,
        );
      }

      flags[y * width + x] = value;
    });
  });

  return flags;
}

export function decodeRulePlanes(
  planes: readonly (readonly string[])[],
  width: number,
  height: number,
) {
  if (planes.length === 0 || planes.length > maxRulePlanes) {
    throw new Error(
      `The rules have ${planes.length} planes, not 1 to ${maxRulePlanes}.`,
    );
  }

  const flags = new Uint32Array(width * height);

  planes.forEach((rows, plane) => {
    decodeRuleRows(rows, width, height).forEach((value, cell) => {
      flags[cell] |= value << (plane * bitsPerRulePlane);
    });
  });

  return flags;
}
