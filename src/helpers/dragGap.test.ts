import {
  createPatternGap,
  getDragGap,
  getItemGap,
  type IGapPattern,
  isPatternOffset,
} from "./dragGap";
import { getDragTiles, placeAlongDrag } from "./dragPlacement";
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

type TTile = [x: number, y: number];

function dragWithGap(
  pattern: IGapPattern,
  from: TTile,
  to: TTile,
  {
    isFree = () => true,
    oldTiles = [],
  }: {
    isFree?: (tile: IFarmTile) => boolean;
    oldTiles?: IFarmTile[];
  } = {},
) {
  const { placed, refused, skipped } = placeAlongDrag(
    getDragTiles({ x1: to[0], x2: from[0], y1: to[1], y2: from[1] }),
    { canPlace: isFree, gap: createPatternGap(pattern, oldTiles) },
  );
  const tilesOf = (tiles: readonly IFarmTile[]) =>
    tiles.map(({ x, y }): TTile => [x, y]);

  return {
    placed: tilesOf(placed),
    refused: tilesOf(refused),
    skipped: tilesOf(skipped),
  };
}

const sprinklerPattern = { across: 5, down: 1, shift: -2 };
const qualityPattern = { across: 3, down: 3, shift: 0 };
const scarecrowPattern = { across: 13, down: 13, shift: 0 };

const keepsBeside = (pattern: IGapPattern, old: IFarmTile, tile: IFarmTile) =>
  createPatternGap(pattern, [old]).keeps(tile, { at: () => undefined });

const newTile = { x: 0, y: 0 };

describe("createPatternGap", () => {
  it("puts a Sprinkler on the press tile and then on its diagonal pattern", () => {
    expect(dragWithGap(sprinklerPattern, [0, 0], [5, 2]).placed).toEqual([
      [0, 0],
      [5, 0],
      [3, 1],
      [1, 2],
    ]);
  });

  it.each<[string, IGapPattern]>([
    ["Sprinkler", sprinklerPattern],
    ["Quality Sprinkler", qualityPattern],
    ["Iridium Sprinkler", { across: 5, down: 5, shift: 0 }],
    ["Scarecrow", scarecrowPattern],
    ["Deluxe Scarecrow", { across: 25, down: 25, shift: 0 }],
    ["2 by 3 piece", { across: 2, down: 3, shift: 0 }],
  ])(
    "makes the whole %s pattern from the press tile on open ground, in each direction and in 1 row or 1 column",
    (_, pattern) => {
      const drags: [TTile, TTile][] = [
        [
          [0, 0],
          [40, 30],
        ],
        [
          [40, 30],
          [0, 0],
        ],
        [
          [0, 30],
          [40, 0],
        ],
        [
          [40, 0],
          [0, 30],
        ],
        [
          [5, 5],
          [5, 70],
        ],
        [
          [5, 70],
          [5, 5],
        ],
        [
          [5, 5],
          [70, 5],
        ],
        [
          [70, 5],
          [5, 5],
        ],
      ];

      drags.forEach(([from, to]) => {
        const tiles = getDragTiles({
          x1: to[0],
          x2: from[0],
          y1: to[1],
          y2: from[1],
        });
        const onPattern = tiles
          .filter(({ x, y }) =>
            isPatternOffset(pattern, x - from[0], y - from[1]),
          )
          .map(({ x, y }) => [x, y]);

        expect(dragWithGap(pattern, from, to).placed).toEqual(onPattern);
      });
    },
  );

  it("puts 1 thing down for a click", () => {
    expect(dragWithGap(qualityPattern, [4, 4], [4, 4]).placed).toEqual([
      [4, 4],
    ]);
  });

  it("shifts the pattern after a blocked tile: the next tile that keeps the gap starts it again", () => {
    expect(
      dragWithGap(qualityPattern, [0, 0], [8, 0], {
        isFree: ({ x }) => x !== 3,
      }),
    ).toEqual({
      placed: [
        [0, 0],
        [4, 0],
        [7, 0],
      ],
      refused: [[3, 0]],
      skipped: [
        [1, 0],
        [2, 0],
        [5, 0],
        [6, 0],
        [8, 0],
      ],
    });
  });

  it("lets a new thing go off the pattern of an old thing that is half as far away as 2 things of the pattern, and not nearer", () => {
    expect(keepsBeside(scarecrowPattern, { x: 6, y: 3 }, newTile)).toBe(true);
    expect(keepsBeside(scarecrowPattern, { x: 6, y: 2 }, newTile)).toBe(false);
  });
});

type TRangeKind = "crowRange" | "waterRange";

const rangeOffsetsOf = (
  equipmentId: string,
  skin: string,
  kind: TRangeKind,
) => {
  const range = getItemSkin(equipmentId, skin)?.[kind];

  return range === undefined ? [] : getRangeOffsets(range);
};

const coveredBy = (things: readonly TTile[], offsets: readonly TTileOffset[]) =>
  new Set(
    things.flatMap(([x, y]) =>
      offsets.map(([dx, dy]) => `${x + dx},${y + dy}`),
    ),
  );

const tilesIn = ([x1, y1]: TTile, [x2, y2]: TTile) =>
  getDragTiles({ x1: x2, x2: x1, y1: y2, y2: y1 }).map(({ x, y }): TTile => [
    x,
    y,
  ]);

describe("the gap from the old things of the plan", () => {
  it.each([
    ["Sprinkler", "√5 / 2", Math.sqrt(5) / 2, "sprinkler", "sprinkler"],
    ["Quality Sprinkler", "1.5", 1.5, "sprinkler", "quality_sprinkler"],
    ["Iridium Sprinkler", "2.5", 2.5, "sprinkler", "iridium_sprinkler"],
    ["Scarecrow", "6.5", 6.5, "scarecrow", "scarecrow"],
    ["Deluxe Scarecrow", "12.5", 12.5, "scarecrow", "deluxe_scarecrow"],
  ])(
    "keeps a new %s %s tiles or more from an old one of the same range, half as far as 2 things of its pattern are",
    (_, __, distance, equipmentId, skin) => {
      const pattern = patternOf(equipmentId, skin);

      expect(pattern).toBeDefined();

      if (pattern !== undefined) {
        const offsets = offsetsAround(pattern.across);
        const kept = offsets.filter(([dx, dy]) =>
          keepsBeside(pattern, { x: 0, y: 0 }, { x: dx, y: dy }),
        );

        expect(kept).toEqual(
          offsets.filter(([dx, dy]) => Math.hypot(dx, dy) >= distance),
        );
      }
    },
  );

  describe("in a Scarecrow drag", () => {
    const crowOffsets = rangeOffsetsOf("scarecrow", "scarecrow", "crowRange");
    const corner: TTile = [51, 51];
    const box = tilesIn([0, 0], corner);
    const onPattern = box.filter(([x, y]) =>
      isPatternOffset(scarecrowPattern, x, y),
    );
    const coveredAlone = coveredBy(
      dragWithGap(scarecrowPattern, [0, 0], corner).placed,
      crowOffsets,
    );
    const dragBeside = (old: TTile) => {
      const { placed } = dragWithGap(scarecrowPattern, [0, 0], corner, {
        oldTiles: [{ x: old[0], y: old[1] }],
      });
      const covered = coveredBy([...placed, old], crowOffsets);
      const has = (things: readonly TTile[], [x, y]: TTile) =>
        things.some((thing) => thing[0] === x && thing[1] === y);

      return {
        leftOut: onPattern.filter((tile) => !has(placed, tile)),
        placed,
        uncovered: box.filter(
          ([x, y]) =>
            coveredAlone.has(`${x},${y}`) && !covered.has(`${x},${y}`),
        ),
      };
    };

    it("keeps the pattern of the press tile, and leaves out only the Scarecrow that is closer than 6.5 tiles to an old one off the pattern", () => {
      const { leftOut, placed } = dragBeside([14, 3]);

      expect(
        placed.filter(([x, y]) => !isPatternOffset(scarecrowPattern, x, y)),
      ).toEqual([]);
      expect(leftOut).toEqual([[13, 0]]);
    });

    it("leaves no tile without cover when the old Scarecrow off the pattern is near the tile of the one that it keeps away", () => {
      expect(dragBeside([14, 3]).uncovered).toEqual([]);
    });

    // The old Scarecrow is not on the tiles of the Scarecrows that it keeps
    // away, so it can not cover all of their range.
    it("leaves tiles without cover only in the range of the Scarecrows that an old one off the pattern keeps away", () => {
      const { leftOut, uncovered } = dragBeside([16, 10]);
      const coveredByLeftOut = coveredBy(leftOut, crowOffsets);

      expect(leftOut).toEqual([[13, 13]]);
      expect(uncovered).not.toEqual([]);
      expect(
        uncovered.filter(([x, y]) => !coveredByLeftOut.has(`${x},${y}`)),
      ).toEqual([]);
    });

    it("leaves no tile without cover when the old Scarecrow is on the pattern of the press tile", () => {
      const { leftOut, uncovered } = dragBeside([13, 0]);

      expect(leftOut).toEqual([[13, 0]]);
      expect(uncovered).toEqual([]);
    });
  });

  describe("in a Quality Sprinkler drag of 1 row", () => {
    const waterOffsets = rangeOffsetsOf(
      "sprinkler",
      "quality_sprinkler",
      "waterRange",
    );
    const band = tilesIn([0, -1], [6, 1]);
    const dryTiles = (things: readonly TTile[]) => {
      const watered = coveredBy(things, waterOffsets);

      return band.filter(([x, y]) => !watered.has(`${x},${y}`));
    };

    it("waters each tile of the row band with no old Sprinkler", () => {
      const { placed } = dragWithGap(qualityPattern, [0, 0], [6, 0]);

      expect(placed).toEqual([
        [0, 0],
        [3, 0],
        [6, 0],
      ]);
      expect(dryTiles(placed)).toEqual([]);
    });

    it("puts the first Sprinkler on the press tile beside an old one, puts the next ones on the pattern of the press tile 1.5 tiles or more from the old one, and leaves no tile of the row band dry", () => {
      const { placed, skipped } = dragWithGap(qualityPattern, [0, 0], [6, 0], {
        oldTiles: [{ x: 1, y: 0 }],
      });

      expect(placed).toEqual([
        [0, 0],
        [3, 0],
        [6, 0],
      ]);
      expect(skipped).toEqual([
        [1, 0],
        [2, 0],
        [4, 0],
        [5, 0],
      ]);
      expect(dryTiles([...placed, [1, 0]])).toEqual([]);
    });

    it("keeps a tile of the pattern empty that is closer than 1.5 tiles to an old Sprinkler, and starts no new pattern after it", () => {
      const { placed, skipped } = dragWithGap(qualityPattern, [0, 0], [6, 0], {
        oldTiles: [{ x: 2, y: 1 }],
      });

      expect(placed).toEqual([
        [0, 0],
        [6, 0],
      ]);
      expect(skipped).toEqual([
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 0],
      ]);
    });
  });
});

const scarecrowOn = (
  x: number,
  skin: string,
  days: Partial<IInstalledEquipment> = {},
): IInstalledEquipment => ({
  dateInstalled: 0,
  equipmentId: "scarecrow",
  skin,
  type: "equipment",
  x,
  y: 0,
  ...days,
});

describe("getDragGap", () => {
  const newScarecrow = { ...scarecrowOn(30, "scarecrow"), dateInstalled: 5 };
  const keepsGapBeside = (old: IInstalledEquipment) =>
    getDragGap(newScarecrow, { 0: { [old.x]: [old] } })?.keeps(
      { x: old.x + 4, y: 0 },
      { at: () => undefined },
    );

  it("keeps the gap from an old Scarecrow or Rarecrow, which has the same range", () => {
    expect(keepsGapBeside(scarecrowOn(0, "scarecrow"))).toBe(false);
    expect(keepsGapBeside(scarecrowOn(0, "rarecrow_110"))).toBe(false);
  });

  it("keeps no gap from an old Deluxe Scarecrow, which has another range", () => {
    expect(keepsGapBeside(scarecrowOn(0, "deluxe_scarecrow"))).toBe(true);
  });

  it("keeps no gap from an old Scarecrow that is not there on the start day", () => {
    expect(
      keepsGapBeside(scarecrowOn(0, "scarecrow", { dateDestroyed: 5 })),
    ).toBe(true);
    expect(
      keepsGapBeside(scarecrowOn(0, "scarecrow", { dateInstalled: 6 })),
    ).toBe(true);
  });

  it("gives no gap for a thing that goes on each tile", () => {
    expect(
      getDragGap({ ...newScarecrow, equipmentId: "keg", skin: "keg" }, {}),
    ).toBeUndefined();
  });
});
