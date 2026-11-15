import { trees } from "../data/game/trees.json";
import { type IDaySpan, isOnDay } from "./daySpan";
import { squareAround } from "./dragPlacement";
import {
  forEachFarmItem,
  forEachTileInRegion,
  getCropsAtLocation,
  getFarmItemDays,
} from "./farm";
import { flagsAt } from "./farmMap";
import type { ITreeSchedule } from "./tree";

// startsGrown is for a tree that is full-grown when the game makes the farm,
// also beside another full-grown tree. A tree that neverGrows stays as it
// starts.
export interface IWildTreeSpan extends IDaySpan, IFarmTile {
  neverGrows?: boolean;
  startsGrown?: boolean;
}

type TGrownDays = (number | undefined)[];

const matureClearance = 1;

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

function addTo<K>(lists: Map<K, number[]>, key: K, index: number) {
  const list = lists.get(key);

  if (list === undefined) {
    lists.set(key, [index]);
  } else {
    list.push(index);
  }
}

function indexByTile(spans: readonly IWildTreeSpan[]) {
  const byTile = new Map<string, number[]>();

  spans.forEach((span, index) => {
    addTo(byTile, tileKey(span), index);
  });

  return byTile;
}

function isGrownOn(span: IDaySpan, grownDay: number | undefined, day: number) {
  return grownDay !== undefined && grownDay <= day && isOnDay(span, day);
}

// The full-grown trees on the tiles around the tree, not on its own tile
// (SV › Tree.IsGrowthBlockedByNearbyTree).
function findGrownNeighbours(
  spans: readonly IWildTreeSpan[],
  byTile: ReadonlyMap<string, readonly number[]>,
  grown: TGrownDays,
  index: number,
  day: number,
) {
  const tree = spans[index];
  const neighbours: IWildTreeSpan[] = [];

  forEachTileInRegion(squareAround(tree, matureClearance), (x, y) => {
    if (x === tree.x && y === tree.y) {
      return;
    }

    (byTile.get(tileKey({ x, y })) ?? []).forEach((other) => {
      if (isGrownOn(spans[other], grown[other], day)) {
        neighbours.push(spans[other]);
      }
    });
  });

  return neighbours;
}

// A full-grown tree stays full-grown until it goes, so a small tree can grow
// only once all the full-grown trees around it are gone.
function getFreeDay(neighbours: readonly IWildTreeSpan[]) {
  const lastDays = neighbours.flatMap(({ lastDay }) =>
    lastDay === undefined ? [] : [lastDay],
  );

  return lastDays.length === neighbours.length
    ? Math.max(...lastDays) + 1
    : undefined;
}

// The first day that each tree is full-grown, or undefined when it is never
// full-grown. A tree is full-grown on the first day of its days with no
// full-grown tree around it. The game grows the trees one after the other, so
// of 2 trees that can grow side by side on 1 day, only the first one grows.
// On 1 day, the tree that went down first goes first, and of 2 trees that
// went down on the same day, the one that is first in spans.
export function getGrownDays(spans: readonly IWildTreeSpan[]): TGrownDays {
  const grown: TGrownDays = spans.map(({ firstDay, startsGrown }) =>
    startsGrown === true ? firstDay : undefined,
  );
  const byTile = indexByTile(spans);
  const checks = new Map<number, number[]>();
  const goesFirst = (a: number, b: number) =>
    spans[a].firstDay - spans[b].firstDay || a - b;

  spans.forEach((span, index) => {
    if (grown[index] === undefined && span.neverGrows !== true) {
      addTo(checks, span.firstDay, index);
    }
  });

  while (checks.size > 0) {
    const day = Math.min(...checks.keys());
    const indexes = (checks.get(day) ?? []).toSorted(goesFirst);

    checks.delete(day);
    indexes
      .filter((index) => isOnDay(spans[index], day))
      .forEach((index) => {
        const neighbours = findGrownNeighbours(
          spans,
          byTile,
          grown,
          index,
          day,
        );

        if (neighbours.length === 0) {
          grown[index] = day;
          return;
        }

        const freeDay = getFreeDay(neighbours);

        if (freeDay !== undefined) {
          addTo(checks, freeDay, index);
        }
      });
  }

  return grown;
}

export function isWildTreeItem(farmItem: TFarmItem): farmItem is IPlantedTree {
  return farmItem.type === "tree" && trees[farmItem.treeId].type === "wildTree";
}

const treeKey = ({ datePlanted, treeId, x, y }: IPlantedTree) =>
  `${x},${y},${datePlanted},${treeId}`;

function getWildTrees(farmItems: IFarmItems<TFarmItem[]>) {
  const wildTrees: IPlantedTree[] = [];

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    if (isWildTreeItem(farmItem)) {
      wildTrees.push(farmItem);
    }
  });

  return wildTrees;
}

// The game grows no tree on a tile where the map stops tree growth
// (SV › Tree.GetMaxSizeHere).
function stopsGrowthAt(farmMap: IFarmMap, { x, y }: IFarmTile) {
  const { treeGrowthBlocked } = farmMap.ruleFlags;

  return (
    treeGrowthBlocked !== undefined &&
    (flagsAt(farmMap, x, y) & treeGrowthBlocked) === treeGrowthBlocked
  );
}

const firstPlantOrder = -1;

const getPlantOrder = ({ plantOrder = firstPlantOrder }: IPlantedTree) =>
  plantOrder;

// Of the trees of 1 day, the trees go in the order that they went down in the
// plan (getGrownDays), so a new tree never makes a tree of the plan from its
// own day small. The trees with no plantOrder go row by row, and from left to
// right in a row. A tree that starts grown is full-grown from the start, so
// its order does not count.
function makeSchedules(farmMap: IFarmMap, wildTrees: readonly IPlantedTree[]) {
  const ordered = wildTrees.toSorted(
    (a, b) => getPlantOrder(a) - getPlantOrder(b) || a.y - b.y || a.x - b.x,
  );
  const grownDays = getGrownDays(
    ordered.map((plantedTree): IWildTreeSpan => ({
      ...getFarmItemDays(plantedTree),
      neverGrows: stopsGrowthAt(farmMap, plantedTree),
      startsGrown: plantedTree.startsGrown === true,
      x: plantedTree.x,
      y: plantedTree.y,
    })),
  );

  return new Map(
    ordered.map((plantedTree, index): [string, ITreeSchedule] => [
      treeKey(plantedTree),
      { matureDate: grownDays[index], stageDates: [plantedTree.datePlanted] },
    ]),
  );
}

// The new wild trees go after the wild trees of the plan, in the order of
// newTrees, which for a drag is the order from the press tile.
export function orderNewWildTrees(
  farmCrops: IFarmCrops,
  newTrees: readonly IPlantedTree[],
): IPlantedTree[] {
  let nextOrder =
    getWildTrees(farmCrops).reduce(
      (last, wildTree) => Math.max(last, getPlantOrder(wildTree)),
      firstPlantOrder,
    ) + 1;

  return newTrees.map((newTree) => {
    if (!isWildTreeItem(newTree)) {
      return newTree;
    }

    const plantOrder = nextOrder;
    nextOrder += 1;

    return { ...newTree, plantOrder };
  });
}

const noHand: IFarmCrops = {};

const schedulesByPlan = new WeakMap<
  IFarmMap,
  WeakMap<IFarmCrops, WeakMap<IFarmCrops, Map<string, ITreeSchedule>>>
>();

function getOrAdd<K extends object, V>(
  map: WeakMap<K, V>,
  key: K,
  make: () => V,
) {
  let value = map.get(key);

  if (value === undefined) {
    value = make();
    map.set(key, value);
  }

  return value;
}

// A plan change sets a new crops object and never changes the old one, so the
// schedules stay good for as long as the farm map, the crops and the trees in
// hand.
function getSchedules(
  farmMap: IFarmMap,
  shownCrops: IFarmCrops,
  handCrops: IFarmCrops,
) {
  const byCrops = getOrAdd(schedulesByPlan, farmMap, () => new WeakMap());
  const byHand = getOrAdd(byCrops, shownCrops, () => new WeakMap());

  return getOrAdd(byHand, handCrops, () =>
    makeSchedules(farmMap, [
      ...getWildTrees(shownCrops),
      ...getWildTrees(handCrops),
    ]),
  );
}

// A wild tree has no growth stages, so the mature date is the first day that
// it is full-grown. shownCrops are the crops as they show (shownDays), and
// handCrops are the trees in hand, as they are when placed, which can keep the
// trees of the plan small. A tree that is in neither grows with the trees of
// both.
export function getWildTreeSchedule(
  farmMap: IFarmMap,
  shownCrops: IFarmCrops,
  plantedTree: IPlantedTree,
  handCrops: IFarmCrops = noHand,
): ITreeSchedule {
  const hand = getWildTrees(handCrops).length === 0 ? noHand : handCrops;
  const schedule = getSchedules(farmMap, shownCrops, hand).get(
    treeKey(plantedTree),
  );

  if (schedule !== undefined) {
    return schedule;
  }

  const withTree = makeSchedules(farmMap, [
    ...getWildTrees(shownCrops),
    ...getWildTrees(hand),
    plantedTree,
  ]);

  return withTree.get(treeKey(plantedTree)) ?? { stageDates: [] };
}

function toFarmCrops(plantedTrees: readonly IPlantedTree[]) {
  const farmCrops: IFarmCrops = {};

  plantedTrees.forEach((plantedTree) => {
    const { x, y } = plantedTree;
    const row = farmCrops[y] ?? {};

    farmCrops[y] = { ...row, [x]: [...(row[x] ?? []), plantedTree] };
  });

  return farmCrops;
}

function getWildTreesAround(farmCrops: IFarmCrops, tile: IFarmTile) {
  const wildTrees: IPlantedTree[] = [];

  forEachTileInRegion(squareAround(tile, matureClearance), (x, y) => {
    if (x !== tile.x || y !== tile.y) {
      wildTrees.push(
        ...getCropsAtLocation(farmCrops, x, y).filter(isWildTreeItem),
      );
    }
  });

  return wildTrees;
}

// The growth of the wild trees of the plan and of the trees in hand, as they
// are once placed. findGrownAround gives the full-grown trees on the tiles
// around a tile, which keep a tree on that tile small.
export function getWildTreeGrowth(
  farmMap: IFarmMap,
  shownCrops: IFarmCrops,
  handTrees: readonly IPlantedTree[] = [],
) {
  const handCrops = toFarmCrops(handTrees);
  const isGrownOnDay = (wildTree: IPlantedTree, day: number) =>
    isGrownOn(
      getFarmItemDays(wildTree),
      getWildTreeSchedule(farmMap, shownCrops, wildTree, handCrops).matureDate,
      day,
    );

  return {
    findGrownAround: (tile: IFarmTile, day: number) =>
      [
        ...getWildTreesAround(shownCrops, tile),
        ...getWildTreesAround(handCrops, tile),
      ].filter((wildTree) => isGrownOnDay(wildTree, day)),
    isGrownOn: isGrownOnDay,
  };
}
