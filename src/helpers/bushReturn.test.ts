import { byTile } from "../__helpers__/bushes";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { toPlanBush } from "./bushes";
import {
  checkBushesToPutBack,
  findMissingBushes,
  getBushGhosts,
  hasCuttableBushes,
  putBackBushes,
} from "./bushReturn";
import { describeEarlyEnds } from "./earlyEndReasons";
import { getHandItems, type IItemPreview, previewItems } from "./itemPreview";
import { getItemMarks } from "./renderSelection";
import { findEarlyEnd, type IPlanThings } from "./shownDays";
import { getTooltipText } from "./tooltip";

const exportedFarms = import.meta.glob<IFarmMapFile>(
  "../../public/data/game/farms/*.json",
  { eager: true, import: "default" },
);

const mapBushOf = (
  size: TBushSize,
  x: number,
  destroyable = true,
  y = 40,
): IFarmBush => ({ destroyable, size, x, y });

// The kept bush is in the plan with no end, the ended bush is in the plan
// until an erase on day 10, and an erase on day 0 took the small bush out of
// the plan. The game cannot cut the fixed bush.
const keptMapBush = mapBushOf("medium", 10);
const endedMapBush = mapBushOf("medium", 20);
const takenMapBush = mapBushOf("small", 30);
const fixedMapBush = mapBushOf("small", 50, false);

const farmMap: IFarmMap = {
  ...testFarmMap,
  bushes: [keptMapBush, endedMapBush, takenMapBush, fixedMapBush],
};

const keptBush = toPlanBush(keptMapBush);
const endedBush = toPlanBush(endedMapBush, 10);
const bushItem: ISelectedItem = { id: "bush", type: "bush" };

// The ended bush covers 20, 40 and 21, 40.
const endedBushTile = { x: 21, y: 40 };

function parsnip(
  datePlanted: number,
  { x, y } = endedBushTile,
  dateDestroyed?: number,
): IPlantedCrop {
  return {
    cropId: "parsnip",
    datePlanted,
    ...(dateDestroyed === undefined ? {} : { dateDestroyed }),
    type: "crop",
    x,
    y,
  };
}

const onDay0 = (equipmentId: string, skin: string): IInstalledEquipment => ({
  dateInstalled: 0,
  equipmentId,
  skin,
  type: "equipment",
  ...endedBushTile,
});

function planWith(
  more: readonly TPlantedItem[] = [],
  currentBuildings: IPlannedBuilding[] = [],
): IPlanThings {
  return {
    currentBuildings,
    currentCrops: byTile<TPlantedItem>([keptBush, endedBush, ...more]),
    currentEquipment: {},
    farmMap,
  };
}

const ghostsOn = (plan: IPlanThings, date: number) =>
  getBushGhosts(plan, date).map(({ bush, isRed }) => ({
    isRed,
    x: bush.x,
  }));

const isRedOn = (
  plan: IPlanThings,
  date: number,
  { x }: Pick<IFarmTile, "x"> = endedBushTile,
) =>
  getBushGhosts(plan, date).find(({ bush }) => bush.x <= x && x <= bush.x + 1)
    ?.isRed;

// A drag starts on x2 and ends on x1.
const rowOf = (x1: number, x2: number) => ({ x1, x2, y1: 40, y2: 40 });

const cursorOn = (x: number, y = 40) => ({ x1: x, x2: x, y1: y, y2: y });

const tilesOn = (...xs: number[]) => xs.map((x) => ({ x, y: 40 }));

// A barn at 20, 36 has the tile below its door at 21, 40.
const barnOn = (datePlaced: number): IPlannedBuilding => ({
  buildingId: "barn",
  datePlaced,
  x: 20,
  y: 36,
});

describe("hasCuttableBushes", () => {
  it("gives the Bush row only to the farms whose map has a bush that the game can cut", () => {
    const farmIds = Object.entries(exportedFarms)
      .filter(([, { farm }]) => hasCuttableBushes(farm))
      .map(([path]) => /([^/]+)\.json$/u.exec(path)?.[1] ?? path);

    expect(farmIds.toSorted((a, b) => a.localeCompare(b))).toEqual([
      "beach",
      "forest",
      "hilltop",
      "riverland",
    ]);
  });

  it("gives no Bush row when the map has only bushes that the game cannot cut, or has not loaded", () => {
    expect(hasCuttableBushes({ bushes: [fixedMapBush] })).toBe(false);
    expect(hasCuttableBushes(undefined)).toBe(false);
    expect(hasCuttableBushes(farmMap)).toBe(true);
  });
});

describe("findMissingBushes", () => {
  it("is each bush that the game can cut and that is not on the farm on the date", () => {
    expect(findMissingBushes(planWith(), 9)).toEqual([takenMapBush]);
    expect(findMissingBushes(planWith(), 10)).toEqual([
      endedMapBush,
      takenMapBush,
    ]);
  });

  it("never has a bush that the game cannot cut, also when it is not in the plan", () => {
    expect(findMissingBushes(planWith(), 400)).not.toContainEqual(fixedMapBush);
  });

  it("has a bush from the day that a later thing on its tiles ends it, as an old plan can have", () => {
    const plan = planWith([parsnip(12, { x: 11, y: 40 })]);

    expect(findMissingBushes(plan, 11)).not.toContainEqual(keptMapBush);
    expect(findMissingBushes(plan, 12)).toContainEqual(keptMapBush);
  });

  it("matches a bush of the plan to its bush of the farm map by its tile and its size", () => {
    const plan: IPlanThings = {
      ...planWith(),
      currentCrops: byTile<TPlantedItem>([
        { ...keptBush, size: "small" },
        endedBush,
      ]),
    };

    expect(findMissingBushes(plan, 0)).toContainEqual(keptMapBush);
  });
});

describe("getBushGhosts", () => {
  it("gives a new bush from day 0 with no end for each missing bush, also for a bush that an erase ended", () => {
    const ghosts = getBushGhosts(planWith(), 15);

    expect(ghosts.map(({ bush }) => bush)).toEqual([
      toPlanBush(endedMapBush),
      toPlanBush(takenMapBush),
    ]);
    expect(ghosts[0].bush).not.toBe(endedBush);
    expect(ghosts[0].bush.dateDestroyed).toBeUndefined();
  });

  it("is not red when nothing is on the tiles, and the ended bush that it takes the place of is not in its way", () => {
    expect(ghostsOn(planWith(), 15)).toEqual([
      { isRed: false, x: 20 },
      { isRed: false, x: 30 },
    ]);
  });

  it("is red when a thing is on its tiles on day 0", () => {
    const plan = planWith([parsnip(0, { x: 30, y: 40 })]);

    expect(isRedOn(plan, 5, { x: 30 })).toBe(true);
    expect(isRedOn(plan, 0, { x: 30 })).toBe(true);
  });

  it("is red when a thing is on its tiles on the day shown", () => {
    expect(isRedOn(planWith([parsnip(15)]), 15)).toBe(true);
  });

  it("is red when a thing is on its tiles on a day between day 0 and the day shown, also when it is gone on the day shown", () => {
    expect(isRedOn(planWith([parsnip(12, endedBushTile, 13)]), 15)).toBe(true);
  });

  it("is not red when a thing comes on its tiles only after the day shown, and the bush ends on that day (⏳)", () => {
    const plan = planWith([parsnip(20)]);
    const ghost = getBushGhosts(plan, 15).find(({ bush }) => bush.x === 20);

    expect(ghost?.isRed).toBe(false);
    expect(
      ghost === undefined ? undefined : findEarlyEnd(plan, ghost.bush),
    ).toMatchObject({ cause: { day: 20 }, tiles: [endedBushTile] });
  });

  it("is red when a building needs a tile of the bush below its door on the day shown or before, and ends early for a later one", () => {
    expect(isRedOn(planWith([], [barnOn(12)]), 15)).toBe(true);
    expect(isRedOn(planWith([], [barnOn(0)]), 15)).toBe(true);
    expect(isRedOn(planWith([], [barnOn(20)]), 15)).toBe(false);
  });

  // The barn at 20, 37 covers x 20-26 and y 37-40.
  it.each<[string, Partial<IPlanThings>]>([
    [
      "a floor",
      { currentEquipment: byTile([onDay0("flooring", "wood_floor")]) },
    ],
    [
      "grass",
      { currentEquipment: byTile([onDay0("grass_starter", "grass_starter")]) },
    ],
    ["a rug", { currentEquipment: byTile([onDay0("wrapper", "wrapper")]) }],
    [
      "a building",
      {
        currentBuildings: [{ buildingId: "barn", datePlaced: 0, x: 20, y: 37 }],
      },
    ],
  ])(
    "is red for %s on its tiles on day 0, which is in the way of the bush as of a new thing on its start day, and is not red on a farm with no thing there",
    (_, more) => {
      expect(isRedOn({ ...planWith(), ...more }, 15)).toBe(true);
      expect(isRedOn(planWith(), 15)).toBe(false);
    },
  );
});

describe("checkBushesToPutBack", () => {
  it.each([20, 21])(
    "snaps a click on %i, 40 to the missing bush of that footprint",
    (x) => {
      expect(checkBushesToPutBack(planWith(), cursorOn(x), 15)).toEqual({
        gapTiles: [],
        placed: [toPlanBush(endedMapBush)],
        refused: [],
        refusedTiles: [],
      });
    },
  );

  it.each([
    ["a tile with no bush", 25, 40],
    ["a bush that is still on the farm", 11, 40],
    ["a bush that the game cannot cut", 50, 40],
    ["a tile above a missing bush", 20, 39],
  ])(
    "refuses a click on %s with the red box of a medium bush at the cursor",
    (_, x, y) => {
      expect(checkBushesToPutBack(planWith(), cursorOn(x, y), 15)).toEqual({
        gapTiles: [],
        placed: [],
        refused: [toPlanBush(mapBushOf("medium", x, true, y))],
        refusedTiles: [
          { x, y },
          { x: x + 1, y },
        ],
      });
    },
  );

  it("refuses a click on a red ghost with the red tiles of its footprint", () => {
    expect(
      checkBushesToPutBack(planWith([parsnip(12)]), cursorOn(20), 15),
    ).toEqual({
      gapTiles: [],
      placed: [],
      refused: [toPlanBush(endedMapBush)],
      refusedTiles: tilesOn(20, 21),
    });
  });

  it("keeps the tile of a ghost out of the red box beside it", () => {
    expect(
      checkBushesToPutBack(planWith(), cursorOn(29), 15).refusedTiles,
    ).toEqual(tilesOn(29));
  });

  it("puts back each ghost in the box and skips the red ones, with gap tiles between them, as a tree drag", () => {
    expect(
      checkBushesToPutBack(planWith([parsnip(12)]), rowOf(19, 30), 15),
    ).toEqual({
      gapTiles: tilesOn(29, 28, 27, 26, 25, 24, 23, 22, 19),
      placed: [toPlanBush(takenMapBush)],
      refused: [toPlanBush(endedMapBush)],
      refusedTiles: tilesOn(20, 21),
    });
  });

  it("refuses only the box at the start of a drag that starts off the missing bushes", () => {
    expect(checkBushesToPutBack(planWith(), rowOf(31, 25), 15)).toEqual({
      gapTiles: tilesOn(27, 28, 29, 31),
      placed: [toPlanBush(takenMapBush)],
      refused: [toPlanBush(mapBushOf("medium", 25))],
      refusedTiles: tilesOn(25, 26),
    });
  });
});

describe("putBackBushes", () => {
  it("adds a bush that an erase took out on day 0, and keeps the other rows as they are", () => {
    const other = parsnip(3, { x: 5, y: 7 });
    const crops = byTile<TPlantedItem>([keptBush, other]);
    const bush = toPlanBush(takenMapBush);
    const putBack = putBackBushes(crops, [bush]);

    expect(putBack[40]?.[30]).toEqual([bush]);
    expect(putBack[40]?.[10]).toEqual([keptBush]);
    expect(putBack[7]).toBe(crops[7]);
    expect(crops[40]?.[30]).toBeUndefined();
  });

  it("puts a new bush with no end in the place of a bush that an erase ended, and keeps the later things of the tile", () => {
    const later = parsnip(30, { x: 20, y: 40 });
    const crops = byTile<TPlantedItem>([endedBush, later]);
    const bush = toPlanBush(endedMapBush);
    const tileItems = putBackBushes(crops, [bush])[40]?.[20];

    expect(tileItems).toEqual([bush, later]);
    expect(tileItems?.[0]).toBe(bush);
    expect(tileItems?.[0]).not.toBe(endedBush);
    expect(bush.dateDestroyed).toBeUndefined();
    expect(crops[40]?.[20]).toEqual([endedBush, later]);
  });
});

const previewOn = (plan: IPlanThings, x1: number, x2: number) =>
  previewItems({
    currentItems: plan,
    date: 15,
    farmMap,
    region: rowOf(x1, x2),
    selectedItem: bushItem,
  });

const marksOf = (preview: IItemPreview | undefined) =>
  getItemMarks(preview).map(
    ({ colour, depth, tile }) =>
      `${colour}${depth === "top" ? " top" : ""} ${tile.x},${tile.y}`,
  );

describe("the preview of the Bush row", () => {
  it("puts the missing bush under the cursor in hand, on the green tiles of its footprint", () => {
    const preview = previewOn(planWith(), 21, 21);

    expect(getHandItems(preview).crops).toEqual({
      40: { 20: [toPlanBush(endedMapBush)] },
    });
    expect(marksOf(preview)).toEqual(["green 20,40", "green 21,40"]);
  });

  it.each([
    ["a tile with no bush", planWith(), 25, 25],
    ["a bush that is still on the farm", planWith(), 11, 11],
    ["a red ghost", planWith([parsnip(12)]), 21, 20],
  ])(
    "refuses a click on %s as other things in hand: nothing in hand, and the red tiles of its box over all the map",
    (_, plan, x, boxX) => {
      const preview = previewOn(plan, x, x);

      expect(preview?.placed).toEqual([]);
      expect(getHandItems(preview)).toEqual({ crops: {}, equipment: {} });
      expect(marksOf(preview)).toEqual([
        `red top ${boxX},40`,
        `red top ${boxX + 1},40`,
      ]);
    },
  );

  it("has green tiles under the bushes that go back, red tiles on the red ghosts, and grey gap tiles in a drag", () => {
    const preview = previewOn(planWith([parsnip(12)]), 19, 30);

    expect(marksOf(preview).toSorted()).toEqual(
      [
        "green 30,40",
        "red top 20,40",
        "red top 21,40",
        ...[19, 22, 23, 24, 25, 26, 27, 28, 29].map((x) => `grey ${x},40`),
      ].toSorted(),
    );
  });

  it("has amber tiles where a later thing ends the bush (⏳)", () => {
    expect(marksOf(previewOn(planWith([parsnip(20)]), 20, 20))).toEqual([
      "green 20,40",
      "amber top 21,40",
    ]);
  });

  it("names the end of a bush that a later thing ends", () => {
    const preview = previewOn(planWith([parsnip(20)]), 20, 20);
    const lines = describeEarlyEnds(
      preview?.placed ?? [],
      preview?.earlyEnds ?? [],
      15,
    ).map((line) => getTooltipText([line]));

    expect(lines).toEqual(["🌿 Ends on Sp 21", "🌱 A Parsnip is here"]);
  });

  it('counts the "bushes" of a drag that end early', () => {
    const preview = previewOn(planWith([parsnip(20)]), 5, 35);
    const [countLine] = describeEarlyEnds(
      preview?.placed ?? [],
      preview?.earlyEnds ?? [],
      15,
    ).map((line) => getTooltipText([line]));

    expect(countLine).toBe("⏳ 1 of 2 bushes ends early");
  });
});

const treeOn = (
  treeId: string,
  x: number,
  y: number,
  datePlanted = 3,
): IPlantedTree => ({ datePlanted, treeId, type: "tree", x, y });

const previewWith = (more: readonly TPlantedItem[], x1: number, x2: number) =>
  previewItems({
    currentItems: planWith(more),
    date: 15,
    farmMap,
    region: rowOf(x1, x2),
    selectedItem: bushItem,
  });

describe("the preview of the Bush row beside a fruit tree", () => {
  // The apple is beside 21, 40 of the ended bush, and the cherry beside 30, 40
  // of the small bush. The far apple is 2 tiles from 21, 40.
  const apple = treeOn("apple", 22, 41);
  const cherry = treeOn("cherry", 31, 39);
  const farApple = treeOn("apple", 23, 40);

  it("gives the tiles of the bush that goes back beside the tree as the blocker tiles of the tree, and the tree as blocked", () => {
    const preview = previewWith([apple, farApple], 20, 20);

    expect(preview?.blockerTiles).toEqual(tilesOn(21));
    expect(preview?.blocked).toEqual([apple]);
  });

  it("gives the blocker tiles of each tree beside a bush of a drag", () => {
    const preview = previewWith([apple, cherry, farApple], 19, 30);

    expect(preview?.blockerTiles).toEqual(tilesOn(30, 21));
    expect(preview?.blocked).toEqual([cherry, apple]);
  });

  it("has an amber tile on the tree over all the map, as a tree in hand that a thing stops has", () => {
    const marks = getItemMarks(previewWith([apple], 20, 20));

    expect(marks).toContainEqual({
      colour: "amber",
      depth: "top",
      tile: { x: 22, y: 41 },
    });
  });

  it("gives no blocker tiles for a wild tree or a tea bush beside the bush, which a bush does not stop", () => {
    const preview = previewWith(
      [treeOn("oak_tree", 22, 41), treeOn("tea_bush", 22, 39)],
      20,
      20,
    );

    expect(preview?.blockerTiles).toEqual([]);
    expect(preview?.blocked).toEqual([]);
  });

  it("gives no blocker tiles for a tree that is not on the farm on the day shown", () => {
    const preview = previewWith([treeOn("apple", 22, 41, 20)], 20, 20);

    expect(preview?.blockerTiles).toEqual([]);
    expect(preview?.blocked).toEqual([]);
  });
});
