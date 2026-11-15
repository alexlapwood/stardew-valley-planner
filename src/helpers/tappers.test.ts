import { sameItemImages } from "../__helpers__/itemImages";
import { wildTree } from "../__helpers__/trees";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { byTile, cursorOn, drag, thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import { newFarmData, noFarmStart } from "../state/plan";
import { describeEarlyEnds } from "./earlyEndReasons";
import { canHold, getSlotFor, isHeldOnlyItem, isTapper } from "./holders";
import type { ICurrentItems } from "./itemPlacement";
import { previewItems } from "./itemPreview";
import { planRegionErase } from "./regionErase";
import { previewErase } from "./renderErase";
import { getItemDraws } from "./renderItems";
import { getItemMarks } from "./renderSelection";
import { sortDraws } from "./renderSorted";
import {
  findEarlyEnd,
  getShownDays,
  getShownPlan,
  type IPlanThings,
} from "./shownDays";
import { getTreeSchedule } from "./treeGrowth";
import { checkTreesToPlant } from "./treePlacement";
import { isWildTreeFlipped } from "./wildTreeLook";

const treeTile = { x: 10, y: 20 };
const fall = 56;
const winter = 84;

function treeOn(
  treeId: string,
  datePlanted: number,
  more: Partial<IPlantedTree> = {},
): IPlantedTree {
  return { datePlanted, treeId, type: "tree", ...treeTile, ...more };
}

const oakOn = (date: number, more: Partial<IPlantedTree> = {}) =>
  treeOn("oak_tree", date, more);
const tapperOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("tapper", treeTile, date, { slot: "tapper", ...more });

function planOf(
  plantedTrees: readonly IPlantedTree[],
  equipment: readonly IInstalledEquipment[] = [],
): IPlanThings {
  return {
    currentBuildings: [],
    currentCrops: byTile(plantedTrees),
    currentEquipment: byTile(equipment),
    farmMap: testFarmMap,
  };
}

function tapperDrag(plan: ICurrentItems, date: number, equipmentId = "tapper") {
  return drag(equipmentId, cursorOn(treeTile), date, plan);
}

function endLines(thingInHand: IInstalledEquipment, plan: IPlanThings) {
  const earlyEnd = findEarlyEnd(plan, thingInHand);
  const earlyEnds = earlyEnd === undefined ? [] : [earlyEnd];

  return describeEarlyEnds([thingInHand], earlyEnds, thingInHand.dateInstalled);
}

describe("the tappers of the game data", () => {
  it("are 2 items that go only on a tree, but are not held-only, and the heavy tapper halves the days", () => {
    const tapperFlags = ["tapper", "heavy_tapper", "keg"].map((equipmentId) => [
      isTapper(thing(equipmentId, treeTile, 0)),
      isHeldOnlyItem(equipmentId),
    ]);

    expect(tapperFlags).toEqual([
      [true, false],
      [true, false],
      [false, false],
    ]);
    expect(items.heavy_tapper.skins.heavy_tapper?.tapper).toEqual({
      daysMultiplier: 0.5,
    });
  });

  it.each([
    ["an oak", "oak_tree", true],
    ["a mushroom tree", "mushroom_tree", true],
    ["the fern Green Rain Tree", "green_rain_tree_fern", true],
    [
      "the bushy Green Rain Tree, which has no tapper products",
      "green_rain_tree_bushy",
      false,
    ],
    ["a fruit tree", "apple", false],
    ["a tea bush", "tea_bush", false],
  ])("tells if %s takes a tapper", (_, treeId, expected) => {
    const tapper = thing("tapper", treeTile, 0);

    expect(canHold(treeOn(treeId, 0), tapper)).toBe(expected);
  });

  it("puts a tapper in the tapper slot of a tree, and nothing else in a tree", () => {
    const heavyTapper = thing("heavy_tapper", treeTile, 0);

    expect(getSlotFor(oakOn(0), heavyTapper)).toBe("tapper");
    expect(getSlotFor(oakOn(0), thing("wine", treeTile, 0))).toBeUndefined();
  });
});

describe("a tapper put on a tree", () => {
  it.each(["tapper", "heavy_tapper"])(
    "puts a %s on a full-grown wild tree, in the tapper slot, kept on the tree tile",
    (equipmentId) => {
      const oak = oakOn(0);
      const check = tapperDrag(planOf([oak]), 5, equipmentId);

      expect(check.installableEquipment).toEqual([
        thing(equipmentId, treeTile, 5, { slot: "tapper" }),
      ]);
      expect(check.freeTiles).toEqual([treeTile]);
      expect([...check.holders.values()]).toEqual([oak]);
    },
  );

  it.each<[string, ICurrentItems, number]>([
    ["an empty tile", planOf([]), 5],
    [
      "a small tree, which a full-grown tree beside it keeps small",
      planOf([oakOn(3), treeOn("maple_tree", 0, { x: 11 })]),
      5,
    ],
    [
      "a stump: a mushroom tree in winter",
      planOf([treeOn("mushroom_tree", 0)]),
      winter + 5,
    ],
    ["a fruit tree", planOf([treeOn("apple", 0)]), 5],
    [
      "a tree with no tapper products",
      planOf([treeOn("green_rain_tree_bushy", 0)]),
      5,
    ],
    [
      "a tree that has a tapper on the day (🚫)",
      planOf([oakOn(0)], [tapperOn(3)]),
      5,
    ],
    ["a tree that comes later (🚫)", planOf([oakOn(8)]), 5],
  ])("refuses a tapper on %s, with a red tile", (_, plan, date) => {
    const check = tapperDrag(plan, date);

    expect(check.installableEquipment).toEqual([]);
    expect(check.freeTiles).toEqual([]);
    expect(check.blockedTiles).toEqual([treeTile]);
  });

  it("puts a tapper before a later tapper on the tree, which ends it on its start day (⏳)", () => {
    const plan = planOf([oakOn(0)], [tapperOn(7)]);
    const [tapper] = tapperDrag(plan, 3).installableEquipment;

    expect(tapper).toEqual(tapperOn(3));
    expect(findEarlyEnd(plan, tapper)?.cause).toMatchObject({
      day: 7,
      reason: "tile",
    });
    expect(endLines(tapper, plan)).toEqual([
      { icon: "📦", text: "Ends on Sp 8" },
      { icon: "📦", text: "A Tapper is here" },
    ]);
  });

  it("puts a tapper on a tree of the farm map of a new plan, also beside another tree of the map, as on a planted tree", () => {
    const { buildings, crops, equipment } = newFarmData("forest", noFarmStart, {
      bushes: [],
      grass: [],
      trees: [
        { treeId: "oak_tree", ...treeTile },
        { treeId: "maple_tree", x: treeTile.x + 1, y: treeTile.y },
      ],
    });
    const check = tapperDrag(
      {
        currentBuildings: buildings,
        currentCrops: crops,
        currentEquipment: equipment,
      },
      5,
    );

    expect(check.installableEquipment).toEqual([tapperOn(5)]);
    expect([...check.holders.values()]).toEqual([
      oakOn(0, { startsGrown: true }),
    ]);
  });

  it("puts a tapper on a mushroom tree in fall, and keeps it on the stump in winter", () => {
    const mushroom = treeOn("mushroom_tree", 0);
    const tapper = tapperOn(fall + 5);
    const check = tapperDrag(planOf([mushroom]), fall + 5);

    expect(check.installableEquipment).toEqual([tapper]);
    expect(getShownDays(planOf([mushroom], [tapper]), tapper)).toEqual({
      firstDay: fall + 5,
      lastDay: undefined,
    });
  });
});

describe("a tapper on a tree that a full-grown tree beside it keeps small", () => {
  const neighbour = treeOn("maple_tree", 0, { dateDestroyed: 10, x: 11 });
  const plan = planOf([oakOn(3), neighbour]);

  it("refuses the tapper while the tree is small, and puts it on the tree from the day that the tree grows, when the other tree goes", () => {
    expect(getTreeSchedule(plan, oakOn(3)).matureDate).toBe(10);
    expect(tapperDrag(plan, 9).installableEquipment).toEqual([]);
    expect(tapperDrag(plan, 10).installableEquipment).toEqual([tapperOn(10)]);
  });
});

describe("a tapper on a tree that a tree put down later on an earlier day keeps small", () => {
  const oak = oakOn(10);
  const tapper = tapperOn(12);
  const before = planOf([oak], [tapper]);

  function plantMaple(date: number, more: Partial<IPlantedTree> = {}) {
    const { plantableTrees } = checkTreesToPlant(
      [treeOn("maple_tree", date, { x: 11 })],
      before,
      testFarmMap,
    );
    const plantedTrees = plantableTrees.map((maple) => ({ ...maple, ...more }));

    return { ...before, currentCrops: byTile([oak, ...plantedTrees]) };
  }

  it("puts the tree down, keeps the tree of the tapper small, and ends the tapper on its start day, so it never shows", () => {
    const plan = plantMaple(5);

    expect(getTreeSchedule(plan, oak).matureDate).toBeUndefined();
    expect(getShownDays(plan, tapper)).toEqual({ firstDay: 12, lastDay: 11 });
    expect(getShownPlan(plan).currentEquipment[20][10]).toEqual([
      { ...tapper, dateDestroyed: 12 },
    ]);
  });

  it("erases the small tree, and not the tapper that ended", () => {
    const plan = plantMaple(5);
    const erase = planRegionErase(plan, testFarmMap, cursorOn(treeTile), 15);

    expect(erase.erasedItems).toEqual([oak]);
  });

  it("refuses a new tapper on the small tree", () => {
    const check = tapperDrag(plantMaple(5), 20);

    expect(check.installableEquipment).toEqual([]);
    expect(check.blockedTiles).toEqual([treeTile]);
  });

  it("keeps the tapper ended when the other tree goes and the tree grows, and puts a new tapper on the tree then", () => {
    const plan = plantMaple(5, { dateDestroyed: 15 });

    expect(getTreeSchedule(plan, oak).matureDate).toBe(15);
    expect(getShownDays(plan, tapper).lastDay).toBe(11);
    expect(tapperDrag(plan, 20).installableEquipment).toEqual([tapperOn(20)]);
  });

  it("keeps the tapper when the new tree is on a later day, because the full-grown tree keeps the new tree small", () => {
    const plan = plantMaple(11);

    expect(getTreeSchedule(plan, oak).matureDate).toBe(10);
    expect(getShownDays(plan, tapper)).toEqual({ firstDay: 12 });
  });
});

describe("a tapper on a tree that goes", () => {
  it("ends on the day of the erase of its tree, with a ⏳ line that its tree goes", () => {
    const erasedOak = oakOn(0, { dateDestroyed: 10 });
    const plan = planOf([erasedOak]);
    const [tapper] = tapperDrag(plan, 5).installableEquipment;

    expect(findEarlyEnd(plan, tapper)?.cause).toMatchObject({
      day: 10,
      reason: "holder",
    });
    expect(getShownDays(planOf([erasedOak], [tapper]), tapper)).toEqual({
      firstDay: 5,
      lastDay: 9,
    });
    expect(endLines(tapper, plan)).toEqual([
      { icon: "📦", text: "Ends on Sp 11" },
      { icon: "🌳", text: "Its tree goes" },
    ]);
  });

  it("gives the tree tile an amber mark when the tree goes later, and a green mark under the tapper when it stays", () => {
    const marksOn = (plan: ICurrentItems) =>
      getItemMarks(
        previewItems({
          currentItems: plan,
          date: 5,
          farmMap: testFarmMap,
          region: cursorOn(treeTile),
          selectedItem: { id: "tapper", type: "equipment" },
        }),
      );

    expect(marksOn(planOf([oakOn(0, { dateDestroyed: 9 })]))).toEqual([
      { colour: "amber", depth: "top", tile: treeTile },
    ]);
    const grownMarks = marksOn(planOf([oakOn(0)]));
    const [grownDepth] = grownMarks.map(({ depth }) =>
      typeof depth === "object" ? depth.depth : undefined,
    );

    expect(grownDepth).toBeCloseTo(21 * 16 + 0.5 + 10 / 400);
    expect(grownMarks).toEqual([
      {
        colour: "green",
        depth: { depth: grownDepth, layer: "held" },
        place: "under",
        tile: treeTile,
      },
    ]);
  });

  it("ends on the day that a later thing ends its tree (⏳)", () => {
    const floor = thing("flooring", treeTile, 12);
    const tapper = tapperOn(5);
    const plan = planOf([oakOn(0)], [floor]);

    expect(findEarlyEnd(plan, tapper)?.cause).toMatchObject({
      day: 12,
      reason: "holder",
    });
    expect(getShownDays(planOf([oakOn(0)], [floor, tapper]), tapper)).toEqual({
      firstDay: 5,
      lastDay: 11,
    });
  });

  it("never shows with no tree on its start day", () => {
    const tapper = tapperOn(5);
    const plan = planOf([oakOn(0, { dateDestroyed: 4 })], [tapper]);

    expect(getShownDays(plan, tapper).lastDay).toBe(3);
  });
});

function eraseAt(plan: ICurrentItems, date: number) {
  const erase = planRegionErase(plan, testFarmMap, cursorOn(treeTile), date);

  return {
    plan: {
      ...plan,
      currentCrops: erase.crops,
      currentEquipment: erase.equipment,
    },
    taken: erase.erasedItems,
  };
}

const toMicro = (depth: number) => Number(depth.toFixed(6));

const depthsOf = (sorted: readonly { depth: number; layer: string }[]) =>
  sorted.map(({ depth, layer }) => [layer, toMicro(depth)]);

describe("an erase on a tree with a tapper", () => {
  it("takes the tapper first, and the tree with the next erase", () => {
    const first = eraseAt(planOf([oakOn(0)], [tapperOn(3)]), 6);
    const second = eraseAt(first.plan, 6);

    expect(first.taken).toEqual([tapperOn(3)]);
    expect(first.plan.currentCrops[20][10]).toEqual([oakOn(0)]);
    expect(first.plan.currentEquipment[20][10]).toEqual([
      { ...tapperOn(3), dateDestroyed: 6 },
    ]);
    expect(second.taken).toEqual([oakOn(0)]);
  });

  it("shows only the tapper as going, with a red tree tile", () => {
    const preview = previewErase(
      planOf([oakOn(0)], [tapperOn(3)]),
      testFarmMap,
      6,
      cursorOn(treeTile),
      { id: "pick-axe", type: "tool" },
    );

    expect(preview?.goneItems).toEqual([tapperOn(3)]);
    expect(preview?.goneTiles).toEqual([treeTile]);
    expect(preview?.emptyTiles).toEqual([]);
  });
});

describe("drawing a tapper on a tree", () => {
  const sprite = items.tapper.skins.tapper?.sprite ?? [];
  const image = {} as CanvasImageSource;
  const images = sameItemImages(image);

  function drawsOf(
    plantedTrees: readonly IPlantedTree[],
    equipment: readonly IInstalledEquipment[],
    date: number,
  ) {
    const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
    const context = {
      drawImage,
      restore: vi.fn(),
      save: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const plan = planOf(plantedTrees, equipment);
    const farmItems = byTile<TFarmItem>([...plantedTrees, ...equipment]);
    const sorted = sortDraws(
      getItemDraws(context, images, farmItems, date, (plantedTree) =>
        getTreeSchedule(plan, plantedTree),
      ),
    );

    sorted.forEach(({ draw }) => {
      draw();
    });

    return { calls: drawImage.mock.calls.map((call) => call.slice(1)), sorted };
  }

  // SV › Tree.draw sorts the top of a tree 2 pixels of the world past the
  // bottom of its tile, less x ÷ 10^6, and Object.draw a tapper there, plus
  // x ÷ 10^6.
  it("draws the tapper with the bottom of its sprite on the bottom of the tree tile, after the tree, and does not flip it with the tree", () => {
    const rowTiles = Array.from({ length: 64 }, (_, x) => ({ x, y: 20 }));
    const tile = rowTiles.find(isWildTreeFlipped) ?? treeTile;
    const { calls, sorted } = drawsOf([oakOn(0, tile)], [tapperOn(3, tile)], 5);

    expect(isWildTreeFlipped(tile)).toBe(true);
    expect(depthsOf(sorted)).toEqual([
      ["item", toMicro(21 * 16 + 0.5 - tile.x / 400)],
      ["held", toMicro(21 * 16 + 0.5 + tile.x / 400)],
    ]);
    expect(calls.at(-1)).toEqual([...sprite, tile.x * 16, 304, 16, 32]);
  });

  // The oak keeps the 2 pines beside it small, and a small tree sorts at the
  // bottom of its tile.
  it("sorts the tapper over the trees of its row, and under the trees of the rows below", () => {
    const right = treeOn("pine_tree", 0, { x: 11 });
    const below = treeOn("pine_tree", 0, { y: 21 });
    const { sorted } = drawsOf([oakOn(0), right, below], [tapperOn(3)], 5);

    expect(depthsOf(sorted)).toEqual([
      ["item", 21 * 16],
      ["item", 336.475],
      ["held", 336.525],
      ["item", 22 * 16],
    ]);
  });

  it("draws a tapper on the stump of a mushroom tree in winter in the same place, over the stump", () => {
    const stump = wildTree("mushroom_tree").sprites.seasons.winter?.stump;
    const { calls } = drawsOf(
      [treeOn("mushroom_tree", 0)],
      [tapperOn(fall + 5)],
      winter + 5,
    );

    expect(calls.map((call) => call.slice(0, 4))).toEqual([stump, sprite]);
    expect(calls.at(-1)).toEqual([...sprite, 160, 304, 16, 32]);
  });

  it("draws no tapper on a tree that a tree of an earlier day keeps small, as the plan shows it", () => {
    const maple = treeOn("maple_tree", 5, { plantOrder: 0, x: 11 });
    const shown = getShownPlan(planOf([oakOn(10), maple], [tapperOn(12)]));
    const { sorted } = drawsOf(
      [oakOn(10), maple],
      shown.currentEquipment[20][10],
      15,
    );

    expect(sorted.map(({ layer }) => layer)).toEqual(["item", "item"]);
  });

  it("draws no tapper on a day with no tree", () => {
    const { sorted } = drawsOf(
      [oakOn(0, { dateDestroyed: 4 })],
      [tapperOn(3)],
      5,
    );

    expect(sorted).toEqual([]);
  });
});
