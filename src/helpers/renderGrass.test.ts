import { sameItemImages } from "../__helpers__/itemImages";
import { makeTestFarmMapFile, testFarmMap } from "../__mocks__/testFarmMap";
import { byTile, thing } from "../__mocks__/testHolders";
import { grass } from "../data/game/grass.json";
import { seasonNames } from "./date";
import { decodeFarmMap } from "./farmMap";
import { getGrassBlades, type IGrassTile } from "./grassLook";
import { getGrassRun, getPlanGrassTiles } from "./renderGrass";
import { getItemDraws } from "./renderItems";
import { type ISortedRun, sortDraws } from "./renderSorted";

const image = document.createElement("img");

const thingImage = document.createElement("img");

const noSchedule = () => ({ matureDate: undefined, stageDates: [] });

function makeContext() {
  return {
    drawImage: vi.fn(),
    restore: vi.fn(),
    save: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
  };
}

function asContext(context: ReturnType<typeof makeContext>) {
  return context as unknown as CanvasRenderingContext2D;
}

const lawn = (type: TGrassType, count: number, y = 10): IGrassTile[] =>
  Array.from({ length: count }, (_, x) => ({ grass: type, x, y }));

const grassAt = (x: number, y: number): IGrassTile => ({
  grass: "grass",
  x,
  y,
});

// A map with 1 tile on its Front layer: the layer skips the cells before the
// tile and after it.
function mapWithFrontAt({ x, y }: IFarmTile) {
  const file = makeTestFarmMapFile();
  const { height, width } = file.farm;
  const cell = y * width + x;

  file.farm.layers = [
    {
      group: "Front",
      id: "Front",
      tiles: [-cell, 1, -(width * height - cell - 1)],
    },
  ];

  return decodeFarmMap("front", file);
}

const grassTypes: readonly TGrassType[] = ["grass", "blue_grass"];

function findTile(isWanted: (tile: IGrassTile) => boolean) {
  const tile = lawn("grass", 40, 3).find(isWanted);

  if (tile === undefined) {
    throw new Error("No tile of the lawn has these blades");
  }

  return tile;
}

function drawAll({ depths, drawRange }: ISortedRun) {
  drawRange(0, depths.length);
}

// The order in which the blades of the tile and the thing draw.
function drawnWith(farmItem: IInstalledEquipment, tile: IGrassTile) {
  const context = makeContext();

  sortDraws(
    getItemDraws(
      asContext(context),
      sameItemImages(thingImage),
      byTile([farmItem]),
      0,
      noSchedule,
    ),
    getGrassRun(asContext(context), image, [tile], "spring", testFarmMap),
  ).forEach(({ draw }) => {
    draw();
  });

  return context.drawImage.mock.calls.map(([source]) =>
    source === image ? "blade" : "thing",
  );
}

const bladeTopsOf = (tile: IGrassTile, hasFront: boolean) =>
  getGrassBlades(tile, "spring", hasFront)
    .map(({ y }) => Math.round(tile.y * 16 + y))
    .toSorted((a, b) => a - b);

describe("getGrassBlades", () => {
  it.each(
    seasonNames.flatMap((season) =>
      grassTypes.map((type): [string, TGrassType] => [season, type]),
    ),
  )(
    "gives 4 blades in the slots of the game in %s, each a frame of that season of %s",
    (season, type) => {
      const blades = lawn(type, 20).flatMap((tile) =>
        getGrassBlades(tile, season, false),
      );
      const frames = grass.types[type].seasons[season] ?? [];

      expect(blades).toHaveLength(80);
      expect(frames).toHaveLength(3);
      expect(blades.every(({ rect }) => frames.includes(rect))).toBe(true);
    },
  );

  it.each(grassTypes)(
    "draws the frost look of %s in winter, which no other season has",
    (type) => {
      const tile = { grass: type, x: 4, y: 4 };
      const winter = getGrassBlades(tile, "winter", false);
      const { fall, spring, summer } = grass.types[type].seasons;
      const otherFrames = new Set(
        [spring, summer, fall].flatMap((frames) =>
          (frames ?? []).map((frame) => frame.join()),
        ),
      );

      expect(winter).toHaveLength(4);
      expect(winter.filter(({ rect }) => otherFrames.has(rect.join()))).toEqual(
        [],
      );
    },
  );

  it("puts each blade in its slot, moved by an offset of the game across and down, with its depth moved down as much", () => {
    const [min, max] = grass.blades.offset;

    lawn("grass", 30).forEach((tile) => {
      getGrassBlades(tile, "spring", false).forEach((blade, index) => {
        const slot = grass.blades.slots[index];
        const dx = blade.x - slot.x;
        const dy = blade.y - slot.y;

        expect([dx >= min && dx <= max, dy >= min && dy <= max]).toEqual([
          true,
          true,
        ]);
        expect(blade.sortY - slot.sortY).toBe(dy);
      });
    });
  });

  it("picks the look of each blade from a hash of its tile: the same on each draw, and not the same on all tiles", () => {
    const tiles = lawn("grass", 40);
    const firstBlades = tiles.map(
      (tile) => getGrassBlades(tile, "summer", false)[0],
    );

    expect(getGrassBlades(grassAt(7, 3), "summer", false)).toEqual(
      getGrassBlades(grassAt(7, 3), "summer", false),
    );
    expect(new Set(firstBlades.map(({ rect }) => rect)).size).toBe(3);
    expect(new Set(firstBlades.map(({ flipped }) => flipped)).size).toBe(2);
    expect(new Set(firstBlades.map(({ x }) => x)).size).toBe(5);
    expect(new Set(firstBlades.map(({ y }) => y)).size).toBe(5);
  });

  it("moves the blades up where the map has a Front tile, with their depth", () => {
    const tile = grassAt(5, 3);
    const open = getGrassBlades(tile, "fall", false);
    const front = getGrassBlades(tile, "fall", true);

    expect(front).toEqual(
      open.map((blade) => ({
        ...blade,
        sortY: blade.sortY + grass.blades.frontShift,
        y: blade.y + grass.blades.frontShift,
      })),
    );
  });
});

describe("getGrassRun", () => {
  it("draws each blade at its place on whole pixels, and a flipped blade in place", () => {
    const tile = grassAt(5, 3);
    const context = makeContext();
    const blades = getGrassBlades(tile, "spring", false);

    drawAll(
      getGrassRun(asContext(context), image, [tile], "spring", testFarmMap),
    );

    const flats = blades.filter(({ flipped }) => !flipped);
    const flips = blades.filter(({ flipped }) => flipped);
    const placeOf = ({ x, y }: { x: number; y: number }) => [
      Math.round(tile.x * 16 + x),
      Math.round(tile.y * 16 + y),
    ];

    expect(context.drawImage.mock.calls).toEqual(
      expect.arrayContaining(
        flats.map((blade) => [image, ...blade.rect, ...placeOf(blade), 15, 20]),
      ),
    );
    expect(context.translate.mock.calls).toEqual(
      expect.arrayContaining(
        flips.map((blade) => {
          const [left, top] = placeOf(blade);

          return [left + 15, top];
        }),
      ),
    );
    expect(context.drawImage).toHaveBeenCalledTimes(4);
    expect(context.scale).toHaveBeenCalledTimes(flips.length);
  });

  // SV › Grass.draw: the depth of a blade is the world pixel y of its point,
  // less 4, ÷ 10000, with the world pixel x of its point ÷ 10^7.
  it("sorts the blades by the depth of the game, with the step of the place of each blade across", () => {
    const lawnRow = lawn("grass", 30, 10);
    const run = getGrassRun(
      asContext(makeContext()),
      image,
      lawnRow,
      "summer",
      testFarmMap,
    );
    const gameDepths = lawnRow
      .flatMap((tile) =>
        getGrassBlades(tile, "summer", false).map(({ sortY, x }) => {
          const pointY = tile.y * 64 + (sortY - 9) * 4 + 40;
          const pointX = tile.x * 64 + x * 4 + 30;

          return (pointY - 4 + pointX / 1000) / 4;
        }),
      )
      .toSorted((a, b) => a - b);

    expect(run.depths).toHaveLength(120);
    run.depths.forEach((depth, index) => {
      expect(depth).toBeCloseTo(gameDepths[index], 9);
    });
  });

  it("draws both low blades over a chair on their tile, also a low blade with the least offset, and the top blades under it", () => {
    const tile = findTile((candidate) =>
      getGrassBlades(candidate, "spring", false)
        .slice(2)
        .some(({ sortY }) => sortY <= 16),
    );

    expect(drawnWith(thing("birch_chair", tile, 0), tile)).toEqual([
      "blade",
      "blade",
      "thing",
      "blade",
      "blade",
    ]);
  });

  it("draws a top blade with the most offset over a Keg on its tile, and the other top blade under it", () => {
    const tile = findTile(
      (candidate) =>
        candidate.x >= 2 &&
        getGrassBlades(candidate, "spring", false)
          .slice(0, 2)
          .filter(({ sortY }) => sortY === 11).length === 1,
    );

    expect(drawnWith(thing("keg", tile, 0), tile)).toEqual([
      "blade",
      "thing",
      "blade",
      "blade",
      "blade",
    ]);
  });

  it("draws the blades of a tile under the things of the next row", () => {
    const tile = grassAt(4, 3);

    expect(drawnWith(thing("birch_chair", { x: 4, y: 4 }, 0), tile)).toEqual([
      "blade",
      "blade",
      "blade",
      "blade",
      "thing",
    ]);
  });

  it("moves the blades up only on a tile with a tile on the Front layer of the map", () => {
    const map = mapWithFrontAt({ x: 5, y: 3 });
    const drawnTops = (tile: IGrassTile) => {
      const context = makeContext();

      drawAll(getGrassRun(asContext(context), image, [tile], "spring", map));

      // A flipped blade draws at 0, 0 after a translate to its place.
      return [
        ...context.drawImage.mock.calls
          .filter((call) => call[5] !== 0)
          .map((call) => Number(call[6])),
        ...context.translate.mock.calls.map((call) => Number(call[1])),
      ].toSorted((a, b) => a - b);
    };

    expect(drawnTops(grassAt(5, 3))).toEqual(bladeTopsOf(grassAt(5, 3), true));
    expect(drawnTops(grassAt(6, 3))).toEqual(bladeTopsOf(grassAt(6, 3), false));
  });
});

describe("getPlanGrassTiles", () => {
  it("gives the grass of each starter on the ground on the date, with its type, and not a starter on a table", () => {
    const equipment = byTile([
      thing("grass_starter", { x: 1, y: 1 }, 0),
      thing("blue_grass_starter", { x: 2, y: 1 }, 0, { dateDestroyed: 3 }),
      thing("oak_table", { x: 4, y: 1 }, 0),
      thing("grass_starter", { x: 4, y: 1 }, 0, { slot: "held" }),
      thing("chest", { x: 6, y: 1 }, 0),
      thing("grass_starter", { x: 7, y: 1 }, 9),
    ]);

    expect(getPlanGrassTiles(equipment, 2)).toEqual([
      { grass: "grass", x: 1, y: 1 },
      { grass: "blue_grass", x: 2, y: 1 },
    ]);
    expect(getPlanGrassTiles(equipment, 5)).toEqual([
      { grass: "grass", x: 1, y: 1 },
    ]);
  });
});
