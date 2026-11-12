import { type IGapPattern, isPatternOffset } from "./gapPattern";
import { getItemGap } from "./itemGap";
import { getItemSkin, getRangeOffsets } from "./items";

const patternOf = (equipmentId: string, skin: string, turn?: number) =>
  getItemGap({ equipmentId, skin, turn })?.pattern;

const rangeOf = (skin: string) =>
  getItemGap({ equipmentId: "scarecrow", skin })?.rangeKey;

const modulo = (value: number, divisor: number) =>
  ((value % divisor) + divisor) % divisor;

const offsetsAround = (reach: number) =>
  Array.from({ length: reach * 2 + 1 }, (_, row) =>
    Array.from({ length: reach * 2 + 1 }, (__, column) => [
      column - reach,
      row - reach,
    ]),
  ).flat();

describe("getItemGap", () => {
  it("puts a Sprinkler on the tiles where x + 2y is the same, mod 5", () => {
    const pattern = patternOf("sprinkler", "sprinkler");

    offsetsAround(12).forEach(([dx, dy]) => {
      expect(pattern && isPatternOffset(pattern, dx, dy)).toBe(
        modulo(dx + 2 * dy, 5) === 0,
      );
    });
  });

  it("puts a Quality Sprinkler on every 3rd tile and an Iridium Sprinkler on every 5th tile, across and down", () => {
    expect(patternOf("sprinkler", "quality_sprinkler")).toEqual({
      across: 3,
      down: 3,
      shift: 0,
    });
    expect(patternOf("sprinkler", "iridium_sprinkler")).toEqual({
      across: 5,
      down: 5,
      shift: 0,
    });
  });

  it.each([
    ["Scarecrow", "scarecrow", 13],
    ["Rarecrow", "rarecrow_110", 13],
    ["Deluxe Scarecrow", "deluxe_scarecrow", 25],
  ])(
    "gives the %s a square pattern with a step of %i, with rows in line",
    (_, skin, step) => {
      expect(patternOf("scarecrow", skin)).toEqual({
        across: step,
        down: step,
        shift: 0,
      });
    },
  );

  it("gives the box of a piece of furniture in its turn", () => {
    expect(patternOf("oak_table", "oak_table")).toEqual({
      across: 2,
      down: 2,
      shift: 0,
    });
    expect(patternOf("oak_bench", "oak_bench", 1)).toEqual({
      across: 1,
      down: 2,
      shift: 0,
    });
  });

  it.each([
    ["a rug", "wrapper", "wrapper"],
    ["a chair", "oak_chair", "oak_chair"],
    ["a Bee House", "bee_house", "bee_house"],
    ["a Keg", "keg", "keg"],
    ["a floor", "flooring", "wood_floor"],
  ])("gives no gap to %s, which goes on each tile", (_, equipmentId, skin) => {
    expect(getItemGap({ equipmentId, skin })).toBeUndefined();
  });

  it("gives the Scarecrow and the Rarecrow the same range, and the Deluxe Scarecrow another", () => {
    expect(rangeOf("rarecrow_110")).toBe(rangeOf("scarecrow"));
    expect(rangeOf("deluxe_scarecrow")).not.toBe(rangeOf("scarecrow"));
  });
});

// The tiles of a big area where no thing of the pattern reaches, with the
// range formula of the planner (getRangeOffsets).
function findUncoveredTiles(
  pattern: IGapPattern,
  offsets: readonly TTileOffset[],
  size: number,
) {
  const { across, down, shift } = pattern;
  const reach = Math.max(...offsets.flat().map(Math.abs));
  const covered = new Set<string>();
  const lastRow = Math.ceil((size + reach) / down);

  for (let row = -Math.ceil(reach / down); row <= lastRow; row += 1) {
    const rowStart = row * shift;

    for (
      let step = Math.floor((-reach - rowStart) / across);
      step * across + rowStart <= size + reach;
      step += 1
    ) {
      offsets.forEach(([dx, dy]) => {
        covered.add(`${step * across + rowStart + dx},${row * down + dy}`);
      });
    }
  }

  return offsetsAround(size)
    .filter(([x, y]) => x >= 0 && y >= 0)
    .filter(([x, y]) => !covered.has(`${x},${y}`));
}

describe("the scarecrow patterns", () => {
  it.each(["scarecrow", "deluxe_scarecrow"])(
    "leave no tile of a big area out of the range of a %s",
    (skin) => {
      const pattern = patternOf("scarecrow", skin);
      const range = getItemSkin("scarecrow", skin)?.crowRange;

      expect(pattern).toBeDefined();
      expect(range).toBeDefined();

      if (pattern !== undefined && range !== undefined) {
        expect(
          findUncoveredTiles(pattern, getRangeOffsets(range), 150),
        ).toEqual([]);
      }
    },
  );

  it.each(["scarecrow", "deluxe_scarecrow"])(
    "leave a tile out of the range of a %s with a square step 1 tile longer",
    (skin) => {
      const pattern = patternOf("scarecrow", skin);
      const range = getItemSkin("scarecrow", skin)?.crowRange;

      expect(pattern).toBeDefined();
      expect(range).toBeDefined();

      if (pattern !== undefined && range !== undefined) {
        const step = pattern.across + 1;

        expect(
          findUncoveredTiles(
            { across: step, down: step, shift: 0 },
            getRangeOffsets(range),
            150,
          ),
        ).not.toEqual([]);
      }
    },
  );
});
