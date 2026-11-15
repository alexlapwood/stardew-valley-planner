import { byTile, planBush } from "../__helpers__/bushes";
import { bushes as bushKinds } from "../data/game/bushes.json";
import {
  findBushOn,
  getBushFootprint,
  getBushSprite,
  getBushTiles,
  isBushFlipped,
  isBushHereToday,
  toPlanBush,
} from "./bushes";
import { getFarmItemDays } from "./farm";

const exportedFarms = import.meta.glob<IFarmMapFile>(
  "../../public/data/game/farms/*.json",
  { eager: true, import: "default" },
);

const medium = planBush("medium", { x: 10, y: 30 });
const small = planBush("small", { x: 20, y: 30 }, { destroyable: false });

describe("bush footprints", () => {
  it.each<[TBushSize, number]>([
    ["small", 1],
    ["medium", 2],
    ["large", 3],
    ["walnut", 2],
  ])("gives a %s bush 1 row of %i tiles from its first tile", (size, width) => {
    const bush = planBush(size, { x: 4, y: 9 });

    expect(getBushFootprint(bush)).toEqual({ height: 1, width, x: 4, y: 9 });
    expect(getBushTiles(bush)).toEqual(
      Array.from({ length: width }, (_, dx) => ({ x: 4 + dx, y: 9 })),
    );
  });

  it("finds the bush on each tile of its footprint, and not on the rows that its sprite covers", () => {
    const crops = byTile<TPlantedItem>([medium, small]);
    const findOn = (x: number, y: number) => findBushOn(crops, { x, y }, 5);

    expect(findOn(10, 30)).toBe(medium);
    expect(findOn(11, 30)).toBe(medium);
    expect(findOn(20, 30)).toBe(small);
    expect(
      [
        [12, 30],
        [10, 29],
        [10, 28],
        [10, 31],
        [9, 30],
      ].map(([x, y]) => findOn(x, y)),
    ).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it("finds no bush in the other things of a tile", () => {
    const parsnip: IPlantedCrop = {
      cropId: "parsnip",
      datePlanted: 0,
      type: "crop",
      x: 11,
      y: 30,
    };

    expect(findBushOn(byTile([parsnip]), { x: 11, y: 30 }, 5)).toBeUndefined();
  });
});

describe("bush days", () => {
  const cut = { ...medium, dateDestroyed: 12 };

  it("keeps a bush with no end on the farm from day 0 on every day", () => {
    expect(getFarmItemDays(medium)).toEqual({
      firstDay: 0,
      lastDay: undefined,
    });
    expect(isBushHereToday(medium, 400)).toBe(true);
  });

  it("takes an erased bush off the farm from the day of the erase", () => {
    expect(getFarmItemDays(cut)).toEqual({ firstDay: 0, lastDay: 11 });
    expect([11, 12, 13].map((date) => isBushHereToday(cut, date))).toEqual([
      true,
      false,
      false,
    ]);
    expect(findBushOn(byTile([cut]), { x: 11, y: 30 }, 11)).toBe(cut);
    expect(findBushOn(byTile([cut]), { x: 11, y: 30 }, 12)).toBeUndefined();
  });
});

describe("toPlanBush", () => {
  it("keeps the size, the tile, the destroyable flag and the noShadow flag of the map bush, from day 0", () => {
    const mapBush: IFarmBush = {
      destroyable: false,
      noShadow: true,
      size: "large",
      x: 3,
      y: 4,
    };

    expect(toPlanBush(mapBush)).toEqual({
      datePlanted: 0,
      destroyable: false,
      noShadow: true,
      size: "large",
      type: "bush",
      x: 3,
      y: 4,
    });
    expect(toPlanBush({ ...mapBush, noShadow: undefined }, 7)).toEqual({
      dateDestroyed: 7,
      datePlanted: 0,
      destroyable: false,
      size: "large",
      type: "bush",
      x: 3,
      y: 4,
    });
  });
});

describe("getBushSprite", () => {
  it.each(["spring", "summer", "fall", "winter"])(
    "draws a medium bush with its %s look, with no berries",
    (season) => {
      expect(getBushSprite(medium, season)).toEqual({
        offset: { x: 0, y: -32 },
        rect: bushKinds.medium.sprite.seasons?.[season],
      });
    },
  );

  it("draws a large bush in summer with its spring look, as the game does", () => {
    expect(getBushSprite({ ...medium, size: "large" }, "summer").rect).toEqual(
      bushKinds.large.sprite.seasons?.spring,
    );
  });

  it("draws a walnut bush with its one look in every season", () => {
    expect(getBushSprite({ ...medium, size: "walnut" }, "winter")).toEqual({
      offset: { x: 0, y: -16 },
      rect: bushKinds.walnut.sprite.sprite,
    });
  });
});

describe("isBushFlipped", () => {
  it("gives the same flip to a tile each time", () => {
    const tiles = Array.from({ length: 50 }, (_, index) => ({
      x: index % 10,
      y: Math.floor(index / 10),
    }));

    expect(tiles.map(isBushFlipped)).toEqual(tiles.map(isBushFlipped));
  });

  it("flips about half of the bushes of the exported farms", () => {
    const bushes = Object.values(exportedFarms).flatMap(
      ({ farm }) => farm.bushes,
    );
    const flipped = bushes.filter(isBushFlipped).length;

    expect(bushes.length).toBeGreaterThan(200);
    expect(flipped / bushes.length).toBeGreaterThan(0.35);
    expect(flipped / bushes.length).toBeLessThan(0.65);
  });
});
