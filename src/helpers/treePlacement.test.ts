import { planBush } from "../__helpers__/bushes";
import {
  makeTestFarmMapFile,
  testFarmMap,
  testRuleFlags,
} from "../__mocks__/testFarmMap";
import {
  type IFarmData,
  readFarmData,
  toSavedFarmData,
} from "../state/farmData";
import { type IPlan, readStoredPlan, toStoredPlan } from "../state/plan";
import { decodeFarmMap } from "./farmMap";
import { planRegionErase } from "./regionErase";
import { getShownDays } from "./shownDays";
import { getTreeSchedule } from "./treeGrowth";
import {
  checkTreesToPlant,
  previewTreesToPlant,
  treesForRegion,
} from "./treePlacement";

function tree(
  datePlanted: number,
  overrides: Partial<IPlantedTree> = {},
): IPlantedTree {
  return {
    datePlanted,
    treeId: "apple",
    type: "tree",
    x: 0,
    y: 0,
    ...overrides,
  };
}

function parsnip(datePlanted: number, dateDestroyed?: number): IPlantedCrop {
  return {
    cropId: "parsnip",
    dateDestroyed,
    datePlanted,
    type: "crop",
    x: 0,
    y: 0,
  };
}

function scarecrow(
  dateInstalled: number,
  dateDestroyed?: number,
): IInstalledEquipment {
  return {
    dateDestroyed,
    dateInstalled,
    equipmentId: "scarecrow",
    skin: "scarecrow",
    type: "equipment",
    x: 0,
    y: 0,
  };
}

function canPlantTree(
  treeToPlant: IPlantedTree,
  plantedItems: TPlantedItem[] = [],
  equipment: IInstalledEquipment[] = [],
) {
  const { plantableTrees } = checkTreesToPlant(
    [treeToPlant],
    {
      currentCrops: { 0: { 0: plantedItems } },
      currentEquipment: { 0: { 0: equipment } },
    },
    testFarmMap,
  );

  return plantableTrees.length === 1;
}

// The last day that the tree shows once it is in the plan with the things on
// its tile.
function lastDayWith(
  plantedTree: IPlantedTree,
  plantedItems: TPlantedItem[] = [],
  equipment: IInstalledEquipment[] = [],
) {
  return getShownDays(
    {
      currentCrops: { 0: { 0: [plantedTree, ...plantedItems] } },
      currentEquipment: { 0: { 0: equipment } },
      farmMap: testFarmMap,
    },
    plantedTree,
  ).lastDay;
}

describe("treesForRegion", () => {
  it("makes a tree for each tile of the region, row by row from the tile where the drag started", () => {
    expect(
      treesForRegion("tea_bush", { x1: 1, x2: 0, y1: 3, y2: 4 }, 9),
    ).toEqual([
      { datePlanted: 9, treeId: "tea_bush", type: "tree", x: 0, y: 4 },
      { datePlanted: 9, treeId: "tea_bush", type: "tree", x: 1, y: 4 },
      { datePlanted: 9, treeId: "tea_bush", type: "tree", x: 0, y: 3 },
      { datePlanted: 9, treeId: "tea_bush", type: "tree", x: 1, y: 3 },
    ]);
  });
});

function tilesOf(plantedTrees: readonly IPlantedTree[]) {
  return plantedTrees.map(({ x, y }) => [x, y]);
}

function plantDrag(
  treeId: string,
  from: [number, number],
  to: [number, number],
  currentCrops: IFarmCrops = {},
  date = 0,
) {
  const region = { x1: to[0], x2: from[0], y1: to[1], y2: from[1] };

  return checkTreesToPlant(
    treesForRegion(treeId, region, date),
    { currentCrops, currentEquipment: {} },
    testFarmMap,
  );
}

function mapWithTile(rule: string, sapling: string) {
  const file = makeTestFarmMapFile(3, 1);
  file.farm.rules.planes = [[`z${rule}z`]];
  file.farm.saplingRows = [`1${sapling}1`];

  return decodeFarmMap("tile", file);
}

function canPlantOn(map: IFarmMap, treeId: string) {
  return (
    checkTreesToPlant(
      [tree(0, { treeId, x: 1 })],
      { currentCrops: {}, currentEquipment: {} },
      map,
    ).plantableTrees.length === 1
  );
}

describe("the sapling tiles", () => {
  // z: tillable + buildable + floorable, w: floorable, 1: tillable,
  // N: tillable + blocked + floorable
  it.each([
    ["a sapling tile that takes a floor", "z", "1", true],
    ["a sapling tile that takes only a floor", "w", "1", true],
    ["a blocked sapling tile that takes a floor", "N", "1", false],
    ["a sapling tile that does not take a floor", "1", "1", false],
    ["a floor tile that is not a sapling tile", "z", "0", false],
  ])("on %s, plants a sapling: %s", (_, rule, sapling, can) => {
    const map = mapWithTile(rule, sapling);

    expect([canPlantOn(map, "apple"), canPlantOn(map, "tea_bush")]).toEqual([
      can,
      can,
    ]);
  });

  it.each([
    ["the greenhouse", 25, 10],
    ["the farmhouse porch", 60, 15],
    ["the pet bowl", 54, 8],
    ["the shipping bin", 72, 14],
    ["the mailbox", 68, 16],
  ])("does not plant on %s, where a floor can go", (_, x, y) => {
    expect(canPlantTree(tree(0, { treeId: "tea_bush", x, y }))).toBe(false);
  });

  it.each(["apple", "tea_bush"])(
    "shows a %s sapling on the blocked mailbox tile as red in the preview, and does not plant it",
    (treeId) => {
      const mailbox = tree(0, { treeId, x: 68, y: 16 });
      const besideMailbox = tree(0, { treeId, x: 73, y: 14 });
      const items = { currentCrops: {}, currentEquipment: {} };
      const { blockedTrees, freeTrees, unplantableTrees } = previewTreesToPlant(
        [mailbox, besideMailbox],
        items,
        testFarmMap,
      );

      expect(tilesOf(unplantableTrees)).toEqual([[68, 16]]);
      expect(tilesOf([...freeTrees, ...blockedTrees])).toEqual([[73, 14]]);
      expect(
        tilesOf(
          checkTreesToPlant([mailbox, besideMailbox], items, testFarmMap)
            .plantableTrees,
        ),
      ).toEqual([[73, 14]]);
    },
  );

  it("plants beside the greenhouse, where the game cannot till", () => {
    expect(canPlantTree(tree(0, { x: 24, y: 10 }))).toBe(true);
  });

  it("does not plant on tilled soil while a crop grows there", () => {
    const teaBush = tree(2, { treeId: "tea_bush" });

    expect(canPlantTree(teaBush, [parsnip(0)])).toBe(false);
  });
});

// The Wrapper is a rug.
const wrapper = (dateInstalled: number): IInstalledEquipment => ({
  ...scarecrow(dateInstalled),
  equipmentId: "wrapper",
  skin: "wrapper",
});

describe("a sapling and a rug", () => {
  it.each([
    ["apple", 0],
    ["apple", 20],
    ["tea_bush", 0],
    ["tea_bush", 20],
  ])(
    "plants a %s sapling with a rug from day %i on its tile, and the rug does not end it (🧱)",
    (treeId, rugDate) => {
      const sapling = tree(10, { treeId });

      expect(canPlantTree(sapling, [], [wrapper(rugDate)])).toBe(true);
      expect(lastDayWith(sapling, [], [wrapper(rugDate)])).toBeUndefined();
    },
  );
});

function canPlantNear(treeToPlant: IPlantedTree, otherTree: IPlantedTree) {
  return (
    checkTreesToPlant(
      [treeToPlant],
      {
        currentCrops: { [otherTree.y]: { [otherTree.x]: [otherTree] } },
        currentEquipment: {},
      },
      testFarmMap,
    ).plantableTrees.length === 1
  );
}

describe("the fruit tree spacing", () => {
  const center = { x: 10, y: 10 };

  it.each([
    [12, 12],
    [8, 8],
    [12, 9],
    [10, 8],
  ])("does not plant a fruit tree near a fruit tree at %i, %i", (x, y) => {
    const cherry = tree(0, { treeId: "cherry", x, y });

    expect(canPlantNear(tree(0, center), cherry)).toBe(false);
  });

  it.each([
    [13, 10],
    [10, 7],
    [13, 13],
  ])("plants a fruit tree 3 tiles from a fruit tree at %i, %i", (x, y) => {
    expect(canPlantNear(tree(0, center), tree(0, { x, y }))).toBe(true);
  });

  it("plants a fruit tree near a fruit tree that is planted later, which ends it on its planting day, and not the later tree near the earlier one (U6)", () => {
    const earlierTree = tree(0, center);
    const laterTree = tree(50, { x: 11, y: 11 });

    expect(canPlantNear(earlierTree, laterTree)).toBe(true);
    expect(canPlantNear(laterTree, earlierTree)).toBe(false);
    expect(
      getShownDays(
        {
          currentCrops: { 10: { 10: [earlierTree] }, 11: { 11: [laterTree] } },
          currentEquipment: {},
          farmMap: testFarmMap,
        },
        earlierTree,
      ),
    ).toEqual({ firstDay: 0, lastDay: 49 });
  });

  it("plants a fruit tree near a fruit tree from the day that tree is destroyed", () => {
    const destroyedTree = tree(0, { dateDestroyed: 30, x: 11, y: 11 });

    expect(canPlantNear(tree(29, center), destroyedTree)).toBe(false);
    expect(canPlantNear(tree(30, center), destroyedTree)).toBe(true);
  });

  it("plants a fruit tree beside a tea bush, and a tea bush beside a fruit tree", () => {
    const appleBeside = tree(0, { x: 11, y: 10 });
    const teaBushBeside = tree(0, { treeId: "tea_bush", x: 11, y: 10 });
    const teaBush = tree(0, { ...center, treeId: "tea_bush" });

    expect(canPlantNear(tree(0, center), teaBushBeside)).toBe(true);
    expect(canPlantNear(teaBush, appleBeside)).toBe(true);
  });

  it("keeps 2 empty tiles between the fruit trees of a drag", () => {
    expect(tilesOf(plantDrag("apple", [0, 0], [6, 3]).plantableTrees)).toEqual([
      [0, 0],
      [3, 0],
      [6, 0],
      [0, 3],
      [3, 3],
      [6, 3],
    ]);
  });

  it("starts the spacing at the tile where the drag started", () => {
    expect(tilesOf(plantDrag("apple", [7, 4], [0, 0]).plantableTrees)).toEqual([
      [7, 4],
      [4, 4],
      [1, 4],
      [7, 1],
      [4, 1],
      [1, 1],
    ]);
  });

  it("keeps the spacing to the trees of the plan and of the same drag", () => {
    const cherry = tree(0, { treeId: "cherry", x: 2, y: 0 });
    const { plantableTrees } = plantDrag("apple", [0, 0], [6, 0], {
      0: { 2: [cherry] },
    });

    expect(tilesOf(plantableTrees)).toEqual([[5, 0]]);
  });

  it("skips the tiles that the spacing leaves out, and does not refuse them", () => {
    const { skippedTrees, unplantableTrees } = plantDrag(
      "apple",
      [0, 0],
      [3, 0],
    );

    expect(tilesOf(skippedTrees)).toEqual([
      [1, 0],
      [2, 0],
    ]);
    expect(unplantableTrees).toEqual([]);
  });

  it("refuses the first tree of a drag when a tree of the plan is too close, because the spacing is a rule of the game, and skips the others", () => {
    const cherry = tree(0, { treeId: "cherry", x: 2, y: 0 });
    const { skippedTrees, unplantableTrees } = plantDrag(
      "apple",
      [0, 0],
      [6, 0],
      { 0: { 2: [cherry] } },
    );

    expect(tilesOf(unplantableTrees)).toEqual([[0, 0]]);
    expect(tilesOf(skippedTrees)).toEqual([
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [6, 0],
    ]);
  });

  it("plants a tea bush on each free tile of a drag", () => {
    const { plantableTrees } = plantDrag("tea_bush", [0, 0], [2, 1]);

    expect(plantableTrees).toHaveLength(6);
  });
});

function preview(
  treeToPlant: IPlantedTree,
  plantedItems: TPlantedItem[] = [],
  equipment: IInstalledEquipment[] = [],
) {
  const currentCrops: IFarmCrops = {};
  const currentEquipment: IFarmEquipment = {};

  plantedItems.forEach((item) => {
    currentCrops[item.y] = { ...currentCrops[item.y], [item.x]: [item] };
  });
  equipment.forEach((item) => {
    currentEquipment[item.y] = {
      ...currentEquipment[item.y],
      [item.x]: [item],
    };
  });

  const { blockedTrees, blockerTiles, freeTrees, unplantableTrees } =
    previewTreesToPlant(
      [treeToPlant],
      { currentCrops, currentEquipment },
      testFarmMap,
    );

  return {
    amber: tilesOf(blockedTrees),
    blockers: blockerTiles.map(({ x, y }) => [x, y]),
    green: tilesOf(freeTrees),
    red: tilesOf(unplantableTrees),
  };
}

const at = (x: number, y: number) => tree(0, { x, y });

const parsnipOn = (x: number, y: number) => ({ ...parsnip(0), x, y });

const scarecrowOn = (x: number, y: number) => ({ ...scarecrow(0), x, y });

describe("previewTreesToPlant", () => {
  it("shows a tree with nothing beside it as green", () => {
    expect(preview(at(10, 10))).toEqual({
      amber: [],
      blockers: [],
      green: [[10, 10]],
      red: [],
    });
  });

  it("shows a tree that cannot go down as red, with no blockers", () => {
    expect(preview(at(10, 10), [parsnipOn(10, 10), parsnipOn(11, 10)])).toEqual(
      { amber: [], blockers: [], green: [], red: [[10, 10]] },
    );
  });

  it("shows a fruit tree with blockers beside it on the planting day as amber, and gives the tile of each blocker", () => {
    expect(
      preview(
        at(10, 10),
        [parsnipOn(11, 11)],
        [scarecrowOn(9, 9), scarecrowOn(12, 10)],
      ),
    ).toEqual({
      amber: [[10, 10]],
      blockers: [
        [9, 9],
        [11, 11],
      ],
      green: [],
      red: [],
    });
  });

  it("gives the fixed building tiles beside a fruit tree as blockers", () => {
    expect(preview(at(24, 10))).toEqual({
      amber: [[24, 10]],
      blockers: [
        [25, 10],
        [25, 11],
      ],
      green: [],
      red: [],
    });
  });

  it("shows a fruit tree as green when its blockers are gone by the planting day", () => {
    expect(preview(tree(10, { x: 10, y: 10 }), [parsnipOn(11, 11)])).toEqual({
      amber: [],
      blockers: [],
      green: [[10, 10]],
      red: [],
    });
  });

  it("shows a tea bush with things beside it as green", () => {
    const teaBush = tree(0, { treeId: "tea_bush", x: 10, y: 10 });

    expect(preview(teaBush, [parsnipOn(11, 11)])).toEqual({
      amber: [],
      blockers: [],
      green: [[10, 10]],
      red: [],
    });
  });
});

const teaBushAt = (x: number) => tree(0, { treeId: "tea_bush", x });

describe("checkTreesToPlant", () => {
  it("plants on each free tile and not on the taken one", () => {
    const { plantableTrees, unplantableTrees } = checkTreesToPlant(
      [teaBushAt(0), teaBushAt(1), teaBushAt(2)],
      {
        currentCrops: { 0: { 1: [{ ...parsnip(0), x: 1 }] } },
        currentEquipment: {},
      },
      testFarmMap,
    );

    expect(plantableTrees).toEqual([teaBushAt(0), teaBushAt(2)]);
    expect(unplantableTrees).toEqual([teaBushAt(1)]);
  });

  it("does not plant where a crop grows on the planting day", () => {
    expect(canPlantTree(tree(3), [parsnip(0)])).toBe(false);
  });

  it("plants where a crop died before the planting day", () => {
    expect(canPlantTree(tree(4), [parsnip(0)])).toBe(true);
  });

  it("plants where a crop is planted on a later day, which ends the tree on that day (U1)", () => {
    const sapling = tree(0);
    const laterCrop = parsnip(112);

    expect(canPlantTree(sapling, [laterCrop])).toBe(true);
    expect(lastDayWith(sapling, [laterCrop])).toBe(111);
  });

  it("plants where a crop was destroyed on the day it was planted", () => {
    expect(canPlantTree(tree(0), [parsnip(5, 5)])).toBe(true);
  });

  it("does not plant where another tree grows, and plants before a later tree, which ends it (U1)", () => {
    const sapling = tree(0);
    const laterTree = tree(30);

    expect(canPlantTree(tree(30), [tree(0)])).toBe(false);
    expect(canPlantTree(sapling, [laterTree])).toBe(true);
    expect(lastDayWith(sapling, [laterTree])).toBe(29);
  });

  it("plants from the day another tree is destroyed", () => {
    const destroyedTree = tree(0, { dateDestroyed: 30, treeId: "tea_bush" });

    expect(canPlantTree(tree(29), [destroyedTree])).toBe(false);
    expect(canPlantTree(tree(30), [destroyedTree])).toBe(true);
  });

  it("does not plant where equipment is on the tile on the planting day, and plants before later equipment, which ends the tree (U1)", () => {
    const sapling = tree(5);
    const laterScarecrow = scarecrow(40);

    expect(canPlantTree(tree(5), [], [scarecrow(0)])).toBe(false);
    expect(canPlantTree(tree(5), [], [scarecrow(0, 6)])).toBe(false);
    expect(canPlantTree(sapling, [], [laterScarecrow])).toBe(true);
    expect(lastDayWith(sapling, [], [laterScarecrow])).toBe(39);
  });

  it("plants from the day the equipment is removed", () => {
    expect(canPlantTree(tree(5), [], [scarecrow(0, 5)])).toBe(true);
  });

  it("does not plant on a floor", () => {
    const floor: IInstalledEquipment = {
      ...scarecrow(0),
      equipmentId: "flooring",
      skin: "wood_floor",
    };

    expect(canPlantTree(tree(5), [], [floor])).toBe(false);
  });
});

function canPlantWith(
  treeToPlant: IPlantedTree,
  currentBuildings: IPlannedBuilding[],
) {
  return (
    checkTreesToPlant(
      [treeToPlant],
      { currentBuildings, currentCrops: {}, currentEquipment: {} },
      testFarmMap,
    ).plantableTrees.length === 1
  );
}

describe("trees on a planned building tile", () => {
  const barn: IPlannedBuilding = {
    buildingId: "barn",
    dateDestroyed: 30,
    datePlaced: 10,
    x: 0,
    y: 0,
  };

  it("plants a tree on the footprint before the building, which ends it on the order day (U6), and not while the building is there", () => {
    const sapling = tree(0);

    expect(canPlantWith(sapling, [barn])).toBe(true);
    expect(canPlantWith(tree(12), [barn])).toBe(false);
    expect(
      getShownDays(
        {
          currentBuildings: [barn],
          currentCrops: { 0: { 0: [sapling] } },
          currentEquipment: {},
          farmMap: testFarmMap,
        },
        sapling,
      ),
    ).toEqual({ firstDay: 0, lastDay: 9 });
  });

  it("plants a tree on the footprint after the building is demolished", () => {
    expect(canPlantWith(tree(30), [barn])).toBe(true);
  });

  it("does not plant a tree on a building tile that the player can walk on", () => {
    const stable: IPlannedBuilding = {
      buildingId: "stable",
      datePlaced: 10,
      x: 9,
      y: 9,
    };

    expect(canPlantWith(tree(20, { x: 10, y: 10 }), [stable])).toBe(false);
    expect(canPlantWith(tree(20, { x: 13, y: 10 }), [stable])).toBe(true);
  });
});

// The barn at 10, 30 has the tile below its door at 11, 34.
const belowDoor = (datePlanted: number, treeId: string) =>
  tree(datePlanted, { treeId, x: 11, y: 34 });

describe("trees below the door of a planned building", () => {
  const barn: IPlannedBuilding = {
    buildingId: "barn",
    datePlaced: 10,
    x: 10,
    y: 30,
  };

  it.each(["apple", "tea_bush"])(
    "plants a %s there before the order day, and the building ends it on that day, because the player cannot walk through it (L1)",
    (treeId) => {
      const sapling = belowDoor(5, treeId);

      expect(canPlantWith(sapling, [barn])).toBe(true);
      expect(
        getShownDays(
          {
            currentBuildings: [barn],
            currentCrops: { 34: { 11: [sapling] } },
            currentEquipment: {},
            farmMap: testFarmMap,
          },
          sapling,
        ),
      ).toEqual({ firstDay: 5, lastDay: 9 });
    },
  );

  it.each(["apple", "tea_bush"])(
    "does not plant a %s there on the order day",
    (treeId) => {
      expect(canPlantWith(belowDoor(10, treeId), [barn])).toBe(false);
    },
  );

  it("plants a tea bush there after the order day, because the game checks the tile only on that day (U5)", () => {
    expect(canPlantWith(belowDoor(12, "tea_bush"), [barn])).toBe(true);
  });
});

const oak = (datePlanted: number, overrides: Partial<IPlantedTree> = {}) =>
  tree(datePlanted, { treeId: "oak_tree", ...overrides });

// plane 1 "4" is the wildTreeSeed flag, and "0" is no flag.
function mapWithWildTile(rule: string, wildRule: string, sapling: string) {
  const file = makeTestFarmMapFile(3, 1);
  file.farm.rules.planes = [[`z${rule}z`], [`4${wildRule}4`]];
  file.farm.saplingRows = [`1${sapling}1`];

  return decodeFarmMap("tile", file);
}

const canPlantOnBush = (datePlanted: number, bush: IPlantedBush) =>
  checkTreesToPlant(
    [oak(datePlanted, { x: 5, y: 5 })],
    { currentCrops: { 5: { 5: [bush] } }, currentEquipment: {} },
    testFarmMap,
  ).plantableTrees.length === 1;

describe("the wild tree tiles", () => {
  // z: tillable + buildable + floorable, N: tillable + blocked + floorable
  it.each([
    ["a wild tree seed tile", "z", "4", "1", true],
    [
      "a wild tree seed tile that takes no floor and no sapling",
      "0",
      "4",
      "0",
      true,
    ],
    ["a sapling tile that is not a wild tree seed tile", "z", "0", "1", false],
    ["a blocked wild tree seed tile", "N", "4", "1", false],
  ])("on %s, plants a wild tree: %s", (_, rule, wildRule, sapling, can) => {
    const map = mapWithWildTile(rule, wildRule, sapling);

    expect(
      ["oak_tree", "mushroom_tree", "green_rain_tree_fern"].map((treeId) =>
        canPlantOn(map, treeId),
      ),
    ).toEqual([can, can, can]);
  });

  it.each([
    ["the greenhouse", 25, 10],
    ["the farmhouse porch", 60, 15],
    ["the shipping bin", 72, 14],
    ["the mailbox", 68, 16],
  ])("does not plant on %s", (_, x, y) => {
    expect(canPlantTree(oak(0, { x, y }))).toBe(false);
  });

  it("plants beside the greenhouse", () => {
    expect(canPlantTree(oak(0, { x: 24, y: 10 }))).toBe(true);
  });

  it("does not plant on a planned building, and plants on its tiles after it is gone", () => {
    const barn: IPlannedBuilding = {
      buildingId: "barn",
      dateDestroyed: 30,
      datePlaced: 10,
      x: 0,
      y: 0,
    };

    expect(canPlantWith(oak(12), [barn])).toBe(false);
    expect(canPlantWith(oak(30), [barn])).toBe(true);
  });

  it("does not plant on a bush of the farm map until an erase ends the bush", () => {
    const bush = planBush("small", { x: 5, y: 5 });

    expect(canPlantOnBush(5, bush)).toBe(false);
    expect(canPlantOnBush(10, { ...bush, dateDestroyed: 10 })).toBe(true);
  });

  it("does not plant where a crop grows, and plants on the soil once the crop is gone", () => {
    expect(canPlantTree(oak(3), [parsnip(0)])).toBe(false);
    expect(canPlantTree(oak(4), [parsnip(0)])).toBe(true);
  });

  it("does not plant on a floor or on an item, and plants on a rug", () => {
    const floor = {
      ...scarecrow(0),
      equipmentId: "flooring",
      skin: "wood_floor",
    };

    expect(canPlantTree(oak(5), [], [floor])).toBe(false);
    expect(canPlantTree(oak(5), [], [scarecrow(0)])).toBe(false);
    expect(canPlantTree(oak(5), [], [wrapper(0)])).toBe(true);
  });

  it("does not plant on another tree", () => {
    expect(canPlantTree(oak(5), [tree(0, { treeId: "maple_tree" })])).toBe(
      false,
    );
  });

  it("plants a wild tree beside a wild tree of the plan", () => {
    expect(
      canPlantNear(oak(5, { x: 10, y: 10 }), oak(0, { x: 11, y: 10 })),
    ).toBe(true);
  });
});

function cropsOf(plantedTrees: readonly IPlantedTree[]) {
  const currentCrops: IFarmCrops = {};

  plantedTrees.forEach((plantedTree) => {
    currentCrops[plantedTree.y] = {
      ...currentCrops[plantedTree.y],
      [plantedTree.x]: [plantedTree],
    };
  });

  return currentCrops;
}

// The first day that each tree is full-grown once the trees are in the plan.
function grownDaysOf(
  plantedTrees: readonly IPlantedTree[],
  planTrees: readonly IPlantedTree[] = [],
) {
  const plan = {
    currentCrops: cropsOf([...planTrees, ...plantedTrees]),
    currentEquipment: {},
    farmMap: testFarmMap,
  };

  return plantedTrees.map(
    (plantedTree) => getTreeSchedule(plan, plantedTree).matureDate,
  );
}

const mapOak = (x: number, y: number) => oak(0, { startsGrown: true, x, y });

describe("a drag of wild trees", () => {
  it.each<[string, [number, number], [number, number], number[][]]>([
    [
      "down and to the right",
      [10, 10],
      [12, 13],
      [
        [10, 10],
        [12, 10],
        [10, 12],
        [12, 12],
      ],
    ],
    [
      "up and to the left",
      [12, 13],
      [10, 10],
      [
        [12, 13],
        [10, 13],
        [12, 11],
        [10, 11],
      ],
    ],
    [
      "down and to the left",
      [12, 10],
      [10, 13],
      [
        [12, 10],
        [10, 10],
        [12, 12],
        [10, 12],
      ],
    ],
  ])(
    "keeps 1 empty tile between the trees of a 3 × 4 drag %s from the press tile, so that each tree is full-grown",
    (_, from, to, tiles) => {
      const { plantableTrees, skippedTrees, unplantableTrees } = plantDrag(
        "oak_tree",
        from,
        to,
      );

      expect(tilesOf(plantableTrees)).toEqual(tiles);
      expect(skippedTrees).toHaveLength(3 * 4 - 4);
      expect(unplantableTrees).toEqual([]);
      expect(grownDaysOf(plantableTrees)).toEqual([0, 0, 0, 0]);
    },
  );

  it.each([
    ["a wild tree of the plan", oak(0, { x: 13, y: 10 })],
    ["a tree of the farm map", mapOak(13, 10)],
  ])(
    "skips the tiles beside a full-grown %s, and keeps the other trees in line with the press tile",
    (_, grownTree) => {
      const { plantableTrees, skippedTrees, unplantableTrees } = plantDrag(
        "maple_tree",
        [10, 10],
        [18, 10],
        cropsOf([grownTree]),
        5,
      );

      expect(tilesOf(plantableTrees)).toEqual([
        [10, 10],
        [16, 10],
        [18, 10],
      ]);
      expect(tilesOf(skippedTrees)).toEqual(
        [11, 12, 13, 14, 15, 17].map((x) => [x, 10]),
      );
      expect(unplantableTrees).toEqual([]);
      expect(grownDaysOf([grownTree, ...plantableTrees])).toEqual([0, 5, 5, 5]);
    },
  );

  it.each([
    ["is small", [oak(0, { x: 13, y: 8 }), oak(3, { x: 13, y: 9 })]],
    ["is gone", [oak(0, { dateDestroyed: 5, x: 13, y: 10 })]],
    ["goes down later", [oak(9, { x: 13, y: 10 })]],
  ])(
    "does not skip the tiles beside a wild tree that %s on the day of the drag",
    (_, planTrees) => {
      const { plantableTrees } = plantDrag(
        "maple_tree",
        [10, 10],
        [18, 10],
        cropsOf(planTrees),
        5,
      );

      expect(tilesOf(plantableTrees)).toEqual(
        [10, 12, 14, 16, 18].map((x) => [x, 10]),
      );
    },
  );

  it("plants a tree with a click beside a full-grown tree, where it stays small", () => {
    const grownTree = oak(0, { x: 11, y: 10 });
    const click = plantDrag(
      "maple_tree",
      [12, 10],
      [12, 10],
      cropsOf([grownTree]),
      5,
    );

    expect(tilesOf(click.plantableTrees)).toEqual([[12, 10]]);
    expect(grownDaysOf(click.plantableTrees, [grownTree])).toEqual([undefined]);
  });

  it("keeps a full-grown tree of the same day full-grown, and plants no tree beside it", () => {
    const sameDayTree = oak(5, { x: 13, y: 10 });
    const { plantableTrees, unplantableTrees } = plantDrag(
      "maple_tree",
      [10, 9],
      [16, 11],
      cropsOf([sameDayTree]),
      5,
    );
    const isBeside = ({ x, y }: IPlantedTree) =>
      Math.abs(x - sameDayTree.x) <= 1 && Math.abs(y - sameDayTree.y) <= 1;

    expect(plantableTrees.filter(isBeside)).toEqual([]);
    expect(unplantableTrees).toEqual([]);
    expect(grownDaysOf([sameDayTree], plantableTrees)).toEqual([5]);
  });
});

// Full-grown oaks on 10, 12 and 14 of rows 10 and 12, with 1 empty tile
// between them, from a drag on the same day as the drags of the tests.
const plantGrid = () =>
  plantDrag("oak_tree", [10, 10], [14, 12]).plantableTrees;

const smallTrees = (plantedTrees: readonly IPlantedTree[]) =>
  plantedTrees.map(() => undefined);

describe("a drag of wild trees from a tile beside a full-grown tree", () => {
  it("fills each free tile between the full-grown trees with a small tree, and keeps the full-grown trees full-grown", () => {
    const grid = plantGrid();
    const { plantableTrees, skippedTrees, unplantableTrees } = plantDrag(
      "maple_tree",
      [11, 10],
      [13, 12],
      cropsOf(grid),
    );

    expect(tilesOf(plantableTrees)).toEqual([
      [11, 10],
      [13, 10],
      [11, 11],
      [12, 11],
      [13, 11],
      [11, 12],
      [13, 12],
    ]);
    expect(tilesOf(unplantableTrees)).toEqual([
      [12, 10],
      [12, 12],
    ]);
    expect(skippedTrees).toEqual([]);
    expect(grownDaysOf(plantableTrees, grid)).toEqual(
      smallTrees(plantableTrees),
    );
    expect(grownDaysOf(grid, plantableTrees)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("puts a tree on each free tile past the full-grown trees, where every other tree is full-grown in the order of the drag", () => {
    const grid = plantGrid();
    const { plantableTrees } = plantDrag(
      "maple_tree",
      [11, 10],
      [18, 10],
      cropsOf(grid),
    );

    expect(tilesOf(plantableTrees)).toEqual(
      [11, 13, 15, 16, 17, 18].map((x) => [x, 10]),
    );
    expect(grownDaysOf(plantableTrees, grid)).toEqual([
      undefined,
      undefined,
      undefined,
      0,
      undefined,
      0,
    ]);
    expect(grownDaysOf(grid, plantableTrees)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("shows in the preview the same full-grown and small trees as the plan once they are placed", () => {
    const grid = plantGrid();
    const plan = { currentCrops: cropsOf(grid), currentEquipment: {} };
    const treesToPlant = treesForRegion(
      "maple_tree",
      { x1: 18, x2: 11, y1: 12, y2: 10 },
      0,
    );
    const { blockedTrees, freeTrees } = previewTreesToPlant(
      treesToPlant,
      plan,
      testFarmMap,
    );
    const { plantableTrees } = checkTreesToPlant(
      treesToPlant,
      plan,
      testFarmMap,
    );
    const grownDays = grownDaysOf(plantableTrees, grid);
    const placedWhere = (isGrown: boolean) =>
      tilesOf(
        plantableTrees.filter(
          (_, index) => (grownDays[index] === 0) === isGrown,
        ),
      );

    expect(tilesOf(freeTrees)).toEqual([
      [16, 10],
      [18, 10],
      [16, 12],
      [18, 12],
    ]);
    expect(tilesOf(freeTrees)).toEqual(placedWhere(true));
    expect(tilesOf(blockedTrees)).toEqual(placedWhere(false));
    expect(blockedTrees).toHaveLength(16);
  });

  it("keeps the gap of a drag from a tile where the tree grows, over the same tiles", () => {
    const grid = plantGrid();
    const spaced = plantDrag("maple_tree", [17, 11], [11, 11], cropsOf(grid));
    const filled = plantDrag("maple_tree", [11, 11], [17, 11], cropsOf(grid));

    expect(tilesOf(spaced.plantableTrees)).toEqual([[17, 11]]);
    expect(tilesOf(spaced.skippedTrees)).toEqual(
      [16, 15, 14, 13, 12, 11].map((x) => [x, 11]),
    );
    expect(tilesOf(filled.plantableTrees)).toEqual(
      [11, 12, 13, 14, 15, 16, 17].map((x) => [x, 11]),
    );
    expect(grownDaysOf(filled.plantableTrees, grid)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      0,
      undefined,
    ]);
  });
});

function plantBeside(
  treeToPlant: IPlantedTree,
  planTrees: readonly IPlantedTree[],
) {
  return checkTreesToPlant(
    [treeToPlant],
    { currentCrops: cropsOf(planTrees), currentEquipment: {} },
    testFarmMap,
  ).plantableTrees;
}

describe("a wild tree beside a full-grown wild tree", () => {
  const grownTree = oak(5, { x: 11, y: 10 });

  it.each([
    ["on its left", 10, 10],
    ["above it", 11, 9],
    ["on the corner above it", 12, 9],
    ["on its right", 12, 10],
    ["below it", 11, 11],
    ["on the corner below it", 10, 11],
  ])(
    "plants a new tree of the same day %s, which stays small, because a tree of the plan goes before a new tree",
    (_, x, y) => {
      const planted = plantBeside(oak(5, { x, y }), [grownTree]);

      expect(tilesOf(planted)).toEqual([[x, y]]);
      expect(grownDaysOf([grownTree, ...planted])).toEqual([5, undefined]);
    },
  );

  it("keeps small a new tree above and on the left of a tree that the planner put down on the same day", () => {
    const [planned] = plantBeside(oak(5, { x: 11, y: 10 }), []);
    const planted = plantBeside(oak(5, { x: 10, y: 9 }), [planned]);

    expect(grownDaysOf([planned, ...planted])).toEqual([5, undefined]);
  });

  it.each([
    ["an earlier day, and makes the later tree small", 4, [4, undefined]],
    ["a later day, and stays small", 6, [undefined, 5]],
  ])("plants a new tree on its left on %s", (_, datePlanted, grownDays) => {
    const newTree = oak(datePlanted, { x: 10, y: 10 });

    expect(canPlantNear(newTree, grownTree)).toBe(true);
    expect(grownDaysOf([newTree, grownTree])).toEqual(grownDays);
  });

  it.each([
    ["a random tree of the farm map", oak(0, { x: 11, y: 10 })],
    ["a tree of the farm map that starts grown", mapOak(11, 10)],
  ])(
    "plants a tree on day 0 on the left of %s, and keeps the new tree small",
    (_, mapTree) => {
      const planted = plantBeside(oak(0, { x: 10, y: 10 }), [mapTree]);

      expect(grownDaysOf([mapTree, ...planted])).toEqual([0, undefined]);
    },
  );
});

const noPlanParts: Omit<IFarmData, "crops"> = {
  buildings: [],
  date: 0,
  equipment: {},
  farm: "standard",
  houseUpgrades: [],
  petBowlPaints: [],
};

function reloadFromFile(crops: IFarmCrops) {
  const saved: unknown = JSON.parse(toSavedFarmData({ ...noPlanParts, crops }));

  return readFarmData(saved)?.data.crops;
}

function reloadFromStorage(crops: IFarmCrops) {
  const plan: IPlan = { ...noPlanParts, crops, id: "a", name: "Trees" };
  const stored: unknown = JSON.parse(JSON.stringify(toStoredPlan(plan)));

  return readStoredPlan(stored)?.plan.crops;
}

function grownDaysAt(
  currentCrops: IFarmCrops,
  tiles: readonly (readonly [number, number])[],
) {
  const plan = { currentCrops, currentEquipment: {}, farmMap: testFarmMap };

  return tiles.map(([x, y]) => {
    const plantedTree = currentCrops[y]?.[x]?.find(
      (plantedItem) => plantedItem.type === "tree",
    );

    if (plantedTree?.type !== "tree") {
      throw new Error(`There is no tree on ${x}, ${y}`);
    }

    return getTreeSchedule(plan, plantedTree).matureDate;
  });
}

describe("the order of the wild trees of a plan", () => {
  it.each([
    ["a plan file", reloadFromFile],
    ["the saved plan", reloadFromStorage],
  ])(
    "keeps the same trees full-grown after a read of %s, also once the full-grown tree goes",
    (_, reload) => {
      // Each tree goes down after the tree before it, and the row order would
      // put the last tree first.
      const tiles = [
        [12, 10],
        [11, 11],
        [11, 10],
      ] as const;
      const planted: IPlantedTree[] = [];

      tiles.forEach(([x, y]) => {
        planted.push(...plantBeside(oak(0, { x, y }), planted));
      });

      const crops = cropsOf(planted);
      const erased = planRegionErase(
        { currentCrops: crops, currentEquipment: {} },
        testFarmMap,
        { x1: 12, x2: 12, y1: 10, y2: 10 },
        10,
      ).crops;

      expect(grownDaysAt(crops, tiles)).toEqual([0, undefined, undefined]);
      expect(grownDaysAt(erased, tiles)).toEqual([0, 10, undefined]);
      expect(grownDaysAt(reload(crops) ?? {}, tiles)).toEqual(
        grownDaysAt(crops, tiles),
      );
      expect(grownDaysAt(reload(erased) ?? {}, tiles)).toEqual(
        grownDaysAt(erased, tiles),
      );
    },
  );
});

// "c" in plane 1 is the wildTreeSeed flag and the treeGrowthBlocked flag.
function mapWithGrowthBlockedAt({ x, y }: IFarmTile) {
  const file = makeTestFarmMapFile();
  const [ground, upper] = file.farm.rules.planes;

  file.farm.rules = {
    flags: { ...testRuleFlags, treeGrowthBlocked: 512 },
    planes: [
      ground,
      upper.map((row, rowY) =>
        rowY === y ? `${row.slice(0, x)}c${row.slice(x + 1)}` : row,
      ),
    ],
  };

  return decodeFarmMap("blocked", file);
}

describe("the preview of a wild tree", () => {
  it("shows a wild tree with no tree beside it as green", () => {
    expect(preview(oak(0, { x: 10, y: 10 }))).toEqual({
      amber: [],
      blockers: [],
      green: [[10, 10]],
      red: [],
    });
  });

  it("shows a wild tree with things beside it as green, because only a full-grown wild tree keeps it small", () => {
    expect(
      preview(
        oak(0, { x: 10, y: 10 }),
        [parsnipOn(11, 11)],
        [scarecrowOn(9, 9)],
      ),
    ).toEqual({ amber: [], blockers: [], green: [[10, 10]], red: [] });
  });

  it.each([
    ["a wild tree of the plan", oak(0, { x: 11, y: 10 }), 5],
    ["a tree of the farm map that starts grown", mapOak(11, 11), 0],
  ])(
    "shows a wild tree beside a full-grown %s as amber, and gives the tile of that tree as a blocker",
    (_, grownTree, datePlanted) => {
      expect(preview(oak(datePlanted, { x: 10, y: 10 }), [grownTree])).toEqual({
        amber: [[10, 10]],
        blockers: [[grownTree.x, grownTree.y]],
        green: [],
        red: [],
      });
    },
  );

  it.each([
    ["is small", [oak(0, { x: 10, y: 8 }), oak(3, { x: 10, y: 9 })]],
    ["is gone", [oak(0, { dateDestroyed: 5, x: 11, y: 10 })]],
    ["goes down later", [oak(9, { x: 11, y: 10 })]],
  ])(
    "shows a wild tree beside a wild tree that %s on its planting day as green",
    (_, planTrees) => {
      expect(preview(oak(5, { x: 10, y: 10 }), planTrees)).toEqual({
        amber: [],
        blockers: [],
        green: [[10, 10]],
        red: [],
      });
    },
  );

  it("shows a new wild tree on the left of a full-grown tree of the same day as amber, and gives the tile of that tree as a blocker", () => {
    const sameDayTree = oak(5, { x: 11, y: 10 });

    expect(preview(oak(5, { x: 10, y: 10 }), [sameDayTree])).toEqual({
      amber: [[10, 10]],
      blockers: [[11, 10]],
      green: [],
      red: [],
    });
  });

  it("shows each tree of a drag as green", () => {
    const { blockedTrees, freeTrees } = previewTreesToPlant(
      treesForRegion("oak_tree", { x1: 12, x2: 10, y1: 13, y2: 10 }, 0),
      { currentCrops: {}, currentEquipment: {} },
      testFarmMap,
    );

    expect([blockedTrees, freeTrees.length]).toEqual([[], 4]);
  });

  it("shows a wild tree on a tile that stops tree growth as amber, with no blocker", () => {
    const { blockedTrees, blockerTiles } = previewTreesToPlant(
      [oak(0, { x: 10, y: 10 })],
      { currentCrops: {}, currentEquipment: {} },
      mapWithGrowthBlockedAt({ x: 10, y: 10 }),
    );

    expect([tilesOf(blockedTrees), blockerTiles]).toEqual([[[10, 10]], []]);
  });
});

describe("a wild tree and the fruit tree spacing", () => {
  const center = { x: 10, y: 10 };

  it.each([
    [11, 11],
    [12, 8],
  ])("does not plant a fruit tree near a wild tree at %i, %i", (x, y) => {
    expect(canPlantNear(tree(0, center), oak(0, { x, y }))).toBe(false);
  });

  it("plants a fruit tree 3 tiles from a wild tree", () => {
    expect(canPlantNear(tree(0, center), oak(0, { x: 13, y: 10 }))).toBe(true);
  });

  it("plants a wild tree beside a fruit tree, and the wild tree does not end the fruit tree", () => {
    const apple = tree(0, center);
    const laterOak = oak(20, { x: 11, y: 11 });

    expect(canPlantNear(laterOak, apple)).toBe(true);
    expect(
      getShownDays(
        {
          currentCrops: { 10: { 10: [apple] }, 11: { 11: [laterOak] } },
          currentEquipment: {},
          farmMap: testFarmMap,
        },
        apple,
      ),
    ).toEqual({ firstDay: 0, lastDay: undefined });
  });

  it("ends a wild tree on the planting day of a later fruit tree near it", () => {
    const earlierOak = oak(0, center);
    const laterApple = tree(50, { x: 12, y: 12 });

    expect(canPlantNear(earlierOak, laterApple)).toBe(true);
    expect(
      getShownDays(
        {
          currentCrops: { 10: { 10: [earlierOak] }, 12: { 12: [laterApple] } },
          currentEquipment: {},
          farmMap: testFarmMap,
        },
        earlierOak,
      ),
    ).toEqual({ firstDay: 0, lastDay: 49 });
  });
});
