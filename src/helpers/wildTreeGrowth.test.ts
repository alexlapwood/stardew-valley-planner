import { wildTree as wildTreeData } from "../__helpers__/trees";
import {
  makeTestFarmMapFile,
  testFarmMap,
  testRuleFlags,
} from "../__mocks__/testFarmMap";
import { newFarmData, noFarmStart } from "../state/plan";
import { decodeFarmMap, flagsAt, parseFarmMap } from "./farmMap";
import { planRegionErase } from "./regionErase";
import { getPlantedTreeLook } from "./tree";
import { getTreeSchedule } from "./treeGrowth";
import {
  getGrownDays,
  getWildTreeGrowth,
  type IWildTreeSpan,
  orderNewWildTrees,
} from "./wildTreeGrowth";

const exportedFarms = import.meta.glob<unknown>(
  "../../public/data/game/farms/*.json",
  { eager: true, import: "default" },
);

function span(
  x: number,
  firstDay: number,
  lastDay?: number,
  y = 10,
): IWildTreeSpan {
  return { firstDay, lastDay, x, y };
}

describe("getGrownDays", () => {
  it("makes a tree full-grown on the day it goes down", () => {
    expect(getGrownDays([span(10, 5)])).toEqual([5]);
  });

  it("keeps the later of 2 trees side by side small, and grows it on the day the first tree goes", () => {
    expect(getGrownDays([span(10, 0, 29), span(11, 5)])).toEqual([0, 30]);
  });

  it("keeps a tree small for good beside a full-grown tree that stays", () => {
    expect(getGrownDays([span(10, 0), span(11, 5)])).toEqual([0, undefined]);
  });

  it("counts a full-grown tree on a corner, and not a tree 2 tiles away", () => {
    expect(
      getGrownDays([span(10, 0), span(11, 5, undefined, 11), span(12, 5)]),
    ).toEqual([0, undefined, 5]);
  });

  it("grows the first of 2 trees that go down side by side on the same day, and keeps the other small", () => {
    expect(getGrownDays([span(11, 3), span(10, 3)])).toEqual([3, undefined]);
  });

  it("grows a small tree only when all the full-grown trees around it are gone", () => {
    expect(
      getGrownDays([span(10, 0, 9), span(12, 0, 19), span(11, 5)]),
    ).toEqual([0, 0, 20]);
  });

  it("does not grow a small tree that goes before the tree beside it", () => {
    expect(getGrownDays([span(10, 0, 30), span(11, 5, 20)])).toEqual([
      0,
      undefined,
    ]);
  });

  it("does not count a small tree, so a third tree beside only the small tree grows", () => {
    expect(getGrownDays([span(10, 0), span(11, 5), span(12, 8)])).toEqual([
      0,
      undefined,
      8,
    ]);
  });

  it("keeps the middle tree of a chain small when the first tree goes, because the third tree is full-grown", () => {
    expect(getGrownDays([span(10, 0, 29), span(11, 5), span(12, 8)])).toEqual([
      0,
      undefined,
      8,
    ]);
  });

  it("grows every other tree of a row that goes down on 1 day", () => {
    expect(
      getGrownDays([span(10, 0), span(11, 0), span(12, 0), span(13, 0)]),
    ).toEqual([0, undefined, 0, undefined]);
  });

  it("grows the small tree that waits on the day the tree beside it goes, before a new tree on that day", () => {
    const newTree = span(12, 30);
    const waiting = span(11, 5);

    expect(getGrownDays([newTree, span(10, 0, 29), waiting])).toEqual([
      undefined,
      0,
      30,
    ]);
  });

  it("does not grow a tree that has no days, and the tree does not keep its neighbour small", () => {
    expect(getGrownDays([span(10, 5, 4), span(11, 5)])).toEqual([undefined, 5]);
  });

  it("keeps a tree that starts full-grown full-grown, also beside another one, and a later tree beside it small", () => {
    const mapTree = (x: number): IWildTreeSpan => ({
      ...span(x, Number.NEGATIVE_INFINITY),
      startsGrown: true,
    });

    expect(getGrownDays([mapTree(10), mapTree(11), span(12, 0)])).toEqual([
      Number.NEGATIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      undefined,
    ]);
  });
});

function wildTree(
  treeId: string,
  x: number,
  y: number,
  overrides: Partial<IPlantedTree> = {},
): IPlantedTree {
  return { datePlanted: 0, treeId, type: "tree", x, y, ...overrides };
}

function addByTile<T extends TFarmItem>(farmItems: IFarmItems<T[]>, item: T) {
  farmItems[item.y] = {
    ...farmItems[item.y],
    [item.x]: [...(farmItems[item.y]?.[item.x] ?? []), item],
  };
}

function planWith(farmItems: readonly TFarmItem[]) {
  const currentCrops: IFarmCrops = {};
  const currentEquipment: IFarmEquipment = {};

  farmItems.forEach((farmItem) => {
    if (farmItem.type === "equipment") {
      addByTile(currentEquipment, farmItem);
    } else {
      addByTile(currentCrops, farmItem);
    }
  });

  return { currentCrops, currentEquipment, farmMap: testFarmMap };
}

const grownDayOf = (
  plan: ReturnType<typeof planWith>,
  plantedTree: IPlantedTree,
  handCrops?: IFarmCrops,
) => getTreeSchedule(plan, plantedTree, handCrops).matureDate;

describe("getTreeSchedule of a wild tree", () => {
  const oak = wildTree("oak_tree", 10, 10, { dateDestroyed: 30 });
  const maple = wildTree("maple_tree", 11, 10, { datePlanted: 5 });

  it("has no growth stages, and is full-grown from the day it goes down", () => {
    const pine = wildTree("pine_tree", 10, 10, { datePlanted: 7 });

    expect(getTreeSchedule(planWith([pine]), pine)).toEqual({
      matureDate: 7,
      stageDates: [7],
    });
  });

  it("grows a small tree on the day of the erase of the full-grown tree beside it", () => {
    const plan = planWith([oak, maple]);

    expect([grownDayOf(plan, oak), grownDayOf(plan, maple)]).toEqual([0, 30]);
  });

  it("grows a small tree on the day that the pick-axe takes the full-grown tree beside it", () => {
    const plan = planWith([wildTree("oak_tree", 10, 10), maple]);
    const { crops } = planRegionErase(
      plan,
      testFarmMap,
      { x1: 10, x2: 10, y1: 10, y2: 10 },
      40,
    );

    expect(grownDayOf(plan, maple)).toBeUndefined();
    expect(grownDayOf({ ...plan, currentCrops: crops }, maple)).toBe(40);
  });

  it("grows a small tree on the day that a later thing on its tile ends the full-grown tree beside it", () => {
    const scarecrow: IInstalledEquipment = {
      dateInstalled: 20,
      equipmentId: "scarecrow",
      skin: "scarecrow",
      type: "equipment",
      x: 10,
      y: 10,
    };
    const stayingOak = wildTree("oak_tree", 10, 10);

    expect(grownDayOf(planWith([stayingOak, maple, scarecrow]), maple)).toBe(
      20,
    );
  });

  it("grows the tree that went down first in the plan of 2 trees side by side on the same day, also when it is lower or on the right", () => {
    const first = wildTree("oak_tree", 11, 11, { plantOrder: 3 });
    const second = wildTree("maple_tree", 10, 10, { plantOrder: 4 });
    const plan = planWith([second, first]);

    expect([grownDayOf(plan, first), grownDayOf(plan, second)]).toEqual([
      0,
      undefined,
    ]);
  });

  it("grows a tree with no plant order, such as a tree of the farm map, before a tree with one", () => {
    const mapTree = wildTree("oak_tree", 11, 11);
    const newTree = wildTree("maple_tree", 10, 10, { plantOrder: 0 });
    const plan = planWith([newTree, mapTree]);

    expect([grownDayOf(plan, mapTree), grownDayOf(plan, newTree)]).toEqual([
      0,
      undefined,
    ]);
  });

  it("grows the tree on the higher row of 2 trees with no plant order side by side on the same day", () => {
    const upperRight = wildTree("oak_tree", 11, 10);
    const lowerLeft = wildTree("maple_tree", 10, 11);
    const plan = planWith([lowerLeft, upperRight]);

    expect([grownDayOf(plan, upperRight), grownDayOf(plan, lowerLeft)]).toEqual(
      [0, undefined],
    );
  });

  it("grows the left tree of 2 trees with no plant order side by side on the same day on 1 row", () => {
    const left = wildTree("maple_tree", 10, 10);
    const right = wildTree("oak_tree", 11, 10);
    const plan = planWith([right, left]);

    expect([grownDayOf(plan, left), grownDayOf(plan, right)]).toEqual([
      0,
      undefined,
    ]);
  });

  it("grows the small tree that went down first in the plan on the day that the full-grown tree beside both goes", () => {
    const grown = wildTree("oak_tree", 12, 10, { dateDestroyed: 10 });
    const first = wildTree("oak_tree", 11, 11, { plantOrder: 0 });
    const second = wildTree("oak_tree", 11, 10, { plantOrder: 1 });
    const plan = planWith([grown, first, second]);

    expect([grownDayOf(plan, first), grownDayOf(plan, second)]).toEqual([
      10,
      undefined,
    ]);
  });

  it("is not kept small by a fruit tree, a tea bush or an item beside it", () => {
    const pine = wildTree("pine_tree", 10, 10, { datePlanted: 7 });
    const plan = planWith([
      pine,
      wildTree("apple", 11, 11),
      wildTree("tea_bush", 9, 9),
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 10,
        y: 11,
      },
    ]);

    expect(grownDayOf(plan, pine)).toBe(7);
  });

  it("keeps a tree in hand small beside a full-grown tree of the plan", () => {
    const plan = planWith([wildTree("oak_tree", 10, 10)]);
    const hand = wildTree("oak_tree", 11, 10, { datePlanted: 5 });

    expect(grownDayOf(plan, hand, planWith([hand]).currentCrops)).toBe(
      undefined,
    );
    expect(grownDayOf(plan, hand)).toBe(undefined);
  });

  it("gives the trees in hand the looks that they have once placed, also the trees of the plan that they keep small", () => {
    const plan = planWith([wildTree("oak_tree", 10, 11)]);
    const [handLeft, handRight] = [9, 10].map((x) =>
      wildTree("oak_tree", x, 10),
    );
    const handCrops = planWith([handLeft, handRight]).currentCrops;
    const placed = planWith([
      wildTree("oak_tree", 10, 11),
      handLeft,
      handRight,
    ]);
    const grownDays = [handLeft, handRight, wildTree("oak_tree", 10, 11)].map(
      (tree) => grownDayOf(plan, tree, handCrops),
    );

    expect(grownDays).toEqual([0, undefined, undefined]);
    expect(
      [handLeft, handRight, wildTree("oak_tree", 10, 11)].map((tree) =>
        grownDayOf(placed, tree),
      ),
    ).toEqual(grownDays);
  });

  it("gives the same schedule until the plan or the trees in hand change", () => {
    const plan = planWith([oak, maple]);
    const handCrops = planWith([wildTree("oak_tree", 20, 20)]).currentCrops;
    const schedule = getTreeSchedule(plan, maple);

    expect(getTreeSchedule({ ...plan }, maple)).toBe(schedule);
    expect(getTreeSchedule(plan, maple, {})).toBe(schedule);
    expect(getTreeSchedule(plan, maple, handCrops)).not.toBe(schedule);
    expect(getTreeSchedule(plan, maple, handCrops)).toBe(
      getTreeSchedule(plan, maple, handCrops),
    );
    expect(getTreeSchedule(planWith([oak, maple]), maple)).not.toBe(schedule);
  });
});

const tilesOf = (plantedTrees: readonly IPlantedTree[]) =>
  plantedTrees.map(({ x, y }) => [x, y]);

describe("getWildTreeGrowth", () => {
  it("finds the full-grown trees around a tile, also the trees in hand, and not a small tree", () => {
    const { currentCrops } = planWith([
      wildTree("oak_tree", 10, 10),
      wildTree("maple_tree", 11, 10),
    ]);
    const hand = [wildTree("pine_tree", 12, 12)];
    const grownAround = (handTrees?: IPlantedTree[]) =>
      tilesOf(
        getWildTreeGrowth(testFarmMap, currentCrops, handTrees).findGrownAround(
          { x: 11, y: 11 },
          0,
        ),
      );

    expect(grownAround()).toEqual([[10, 10]]);
    expect(grownAround(hand)).toEqual([
      [10, 10],
      [12, 12],
    ]);
  });

  it("does not find a tree on the tile itself, or a tree that is not there on the day", () => {
    const { currentCrops } = planWith([
      wildTree("oak_tree", 11, 11),
      wildTree("maple_tree", 10, 10, { dateDestroyed: 5 }),
      wildTree("pine_tree", 12, 12, { datePlanted: 9 }),
    ]);

    expect(
      getWildTreeGrowth(testFarmMap, currentCrops).findGrownAround(
        { x: 11, y: 11 },
        5,
      ),
    ).toEqual([]);
  });

  it("grows the trees of the plan with the trees in hand, which can keep a tree of the plan small", () => {
    const maple = wildTree("maple_tree", 11, 10);
    const { currentCrops } = planWith([maple]);
    const hand = [wildTree("oak_tree", 10, 10)];

    expect([
      getWildTreeGrowth(testFarmMap, currentCrops).isGrownOn(maple, 0),
      getWildTreeGrowth(testFarmMap, currentCrops, hand).isGrownOn(maple, 0),
    ]).toEqual([true, false]);
  });
});

describe("orderNewWildTrees", () => {
  it("puts the new wild trees after the wild trees of the plan, in their order, and leaves the other trees as they are", () => {
    const { currentCrops } = planWith([
      wildTree("oak_tree", 10, 10, { plantOrder: 4 }),
      wildTree("oak_tree", 12, 10, { plantOrder: 1 }),
      wildTree("pine_tree", 14, 10),
      wildTree("apple", 16, 10),
    ]);
    const newTrees = [
      wildTree("maple_tree", 3, 3),
      wildTree("apple", 4, 4),
      wildTree("maple_tree", 1, 1),
    ];

    expect(orderNewWildTrees(currentCrops, newTrees)).toEqual([
      { ...newTrees[0], plantOrder: 5 },
      newTrees[1],
      { ...newTrees[2], plantOrder: 6 },
    ]);
  });

  it("starts at 0 on a plan with no plant order", () => {
    const { currentCrops } = planWith([wildTree("oak_tree", 10, 10)]);

    expect(
      orderNewWildTrees(currentCrops, [wildTree("oak_tree", 11, 10)]),
    ).toEqual([wildTree("oak_tree", 11, 10, { plantOrder: 0 })]);
  });
});

describe("a wild tree beside a fruit tree", () => {
  const apple = wildTree("apple", 10, 10);

  it("stops the growth of the fruit tree from the day it goes down", () => {
    const oak = wildTree("oak_tree", 11, 11, { datePlanted: 7 });

    expect(getTreeSchedule(planWith([apple, oak]), apple)).toEqual({
      matureDate: undefined,
      stageDates: [0, 7, undefined, undefined],
    });
  });

  it("does not change the fruit tree when it is 2 tiles away", () => {
    const oak = wildTree("oak_tree", 12, 12);

    expect(getTreeSchedule(planWith([apple, oak]), apple)).toEqual({
      matureDate: 28,
      stageDates: [0, 7, 14, 21],
    });
  });
});

function newPlanOn(farmMap: IFarmMap, trees: IFarmTree[]) {
  const { crops, equipment } = newFarmData("forest", noFarmStart, {
    bushes: [],
    grass: [],
    trees,
  });

  return { currentCrops: crops, currentEquipment: equipment, farmMap };
}

function grownDaysOn(farmMap: IFarmMap, trees: IFarmTree[]) {
  const plan = newPlanOn(farmMap, trees);

  return trees.map(({ x, y }) => {
    const [plantedTree] = plan.currentCrops[y][x];

    return plantedTree.type === "tree"
      ? getTreeSchedule(plan, plantedTree).matureDate
      : undefined;
  });
}

describe("the wild trees of the farm map on a new plan", () => {
  it("are all full-grown on day 1 when they are not young, also side by side", () => {
    const trees: IFarmTree[] = [
      { treeId: "oak_tree", x: 10, y: 10 },
      { treeId: "maple_tree", x: 11, y: 10 },
      { treeId: "pine_tree", x: 10, y: 11 },
    ];

    expect(grownDaysOn(testFarmMap, trees)).toEqual([0, 0, 0]);
  });

  it("keep a young tree beside a full-grown tree of the map small, and make the other young trees full-grown", () => {
    const trees: IFarmTree[] = [
      { treeId: "oak_tree", x: 10, y: 10 },
      { treeId: "pine_tree", x: 11, y: 11, young: true },
      { treeId: "maple_tree", x: 20, y: 10, young: true },
    ];

    expect(grownDaysOn(testFarmMap, trees)).toEqual([0, undefined, 0]);
  });

  it("grow the young trees of a farm map as random trees: full-grown alone, and small beside a tree that starts grown", () => {
    const file = makeTestFarmMapFile();
    file.farm.trees = { oak_tree: [[10, 10]] };
    file.farm.youngTrees = { maple_tree: [[20, 10]], pine_tree: [[11, 11]] };

    expect(grownTreesOf(decodeFarmMap("young", file))).toEqual([
      "oak_tree 10,10 grown",
      "maple_tree 20,10 grown",
      "pine_tree 11,11 small",
    ]);
  });
});

function grownTreesOf(farmMap: IFarmMap) {
  const grownDays = grownDaysOn(farmMap, farmMap.trees);

  return farmMap.trees.map(({ treeId, x, y }, index) => {
    const size = grownDays[index] === 0 ? "grown" : "small";

    return `${treeId} ${x},${y} ${size}`;
  });
}

// "c" in plane 1 is the wildTreeSeed flag and the treeGrowthBlocked flag.
function mapWithGrowthBlockedAt(
  { x, y }: IFarmTile,
  file = makeTestFarmMapFile(),
) {
  const [ground, upper] = file.farm.rules.planes;

  file.farm.rules = {
    flags: testRuleFlags,
    planes: [
      ground,
      upper.map((row, rowY) =>
        rowY === y ? `${row.slice(0, x)}c${row.slice(x + 1)}` : row,
      ),
    ],
  };

  return decodeFarmMap("blocked", file);
}

describe("a wild tree on a tile that stops tree growth (Tree.GetMaxSizeHere)", () => {
  const farmMap = mapWithGrowthBlockedAt({ x: 10, y: 10 });

  it("stays small for good with the small sprite, and keeps no tree beside it small", () => {
    const oak = wildTree("oak_tree", 10, 10);
    const maple = wildTree("maple_tree", 11, 10, { datePlanted: 5 });
    const plan = { ...planWith([oak, maple]), farmMap };
    const schedule = getTreeSchedule(plan, oak);

    expect([schedule.matureDate, grownDayOf(plan, maple)]).toEqual([
      undefined,
      5,
    ]);
    expect(getPlantedTreeLook(oak, schedule, 20)?.sprite.rect).toEqual(
      wildTreeData("oak_tree").sprites.seasons.spring?.small,
    );
  });

  it("keeps a young tree of the map small, and a tree of the map that starts grown full-grown", () => {
    const mapOak: IFarmTree = { treeId: "oak_tree", x: 10, y: 10 };

    expect(grownDaysOn(farmMap, [{ ...mapOak, young: true }])).toEqual([
      undefined,
    ]);
    expect(grownDaysOn(farmMap, [mapOak])).toEqual([0]);
  });

  it("keeps a tree of youngTrees small with no tree beside it", () => {
    const file = makeTestFarmMapFile();
    file.farm.youngTrees = { maple_tree: [[10, 10]] };

    const map = mapWithGrowthBlockedAt({ x: 10, y: 10 }, file);

    expect(grownTreesOf(map)).toEqual(["maple_tree 10,10 small"]);
  });
});

// The trees on a tile that stops tree growth are small for another reason, so
// the list leaves them out.
function findSmallTrees(path: string, data: unknown) {
  const id = /([^/]+)\.json$/u.exec(path)?.[1] ?? path;
  const map = parseFarmMap(id, data);
  const blocked = map.ruleFlags.treeGrowthBlocked;
  const grownDays = grownDaysOn(map, map.trees);

  return map.trees.flatMap(({ x, y, young }, index) =>
    grownDays[index] === 0 || (flagsAt(map, x, y) & blocked) !== 0
      ? []
      : [`${id} ${x},${y}${young === true ? "" : " not young"}`],
  );
}

describe("the trees of the exported farms on a new plan", () => {
  it("are full-grown, but for the young trees beside a full-grown tree of the map", () => {
    const smallTrees = Object.entries(exportedFarms).flatMap(([path, data]) =>
      findSmallTrees(path, data),
    );

    expect(smallTrees.toSorted()).toEqual([
      "beach 59,27",
      "forest 56,18",
      "hilltop 34,47",
      "wilderness 46,50",
    ]);
  });
});
