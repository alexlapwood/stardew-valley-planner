import { isOnDay } from "./daySpan";
import { squareAround } from "./dragPlacement";
import {
  forEachFarmItem,
  forEachTileInRegion,
  getCropsAtLocation,
} from "./farm";
import { findStoredHolder } from "./holderFinds";
import { changeOnTiles } from "./itemErase";
import { isBuilding, isHeldThing, type TPlanThing } from "./planThings";
import { getShownDays, getShownPlan, type IPlanThings } from "./shownDays";
import { getTreeGrowthOn } from "./tree";
import {
  getWildTreeGrowth,
  getWildTreeSchedule,
  isWildTreeItem,
  matureClearance,
  orderNewWildTrees,
} from "./wildTreeGrowth";

// grownDay is the first day that the tree is full-grown in the plan.
export interface ITappedTree {
  grownDay: number;
  tapper: IInstalledEquipment;
  tree: IPlantedTree;
}

function getStoredTileItems(
  { currentCrops, currentEquipment }: IPlanThings,
  { x, y }: IFarmTile,
): TFarmItem[] {
  return [...(currentCrops[y]?.[x] ?? []), ...(currentEquipment[y]?.[x] ?? [])];
}

// A tapper that never shows has no day to lose.
function findTappedTrees(plan: IPlanThings, shownCrops: IFarmCrops) {
  const tapped: ITappedTree[] = [];

  forEachFarmItem(plan.currentEquipment, (installed) => {
    if (
      !isHeldThing(installed) ||
      !isOnDay(getShownDays(plan, installed), installed.dateInstalled)
    ) {
      return;
    }

    const holder = findStoredHolder(
      getStoredTileItems(plan, installed),
      installed,
    );

    if (holder === undefined || !isWildTreeItem(holder)) {
      return;
    }

    const grownDay = getWildTreeSchedule(
      plan.farmMap,
      shownCrops,
      holder,
    ).matureDate;

    if (grownDay !== undefined) {
      tapped.push({ grownDay, tapper: installed, tree: holder });
    }
  });

  return tapped;
}

// A small tree ends a tapper on its start day for good (tapperCuts), and a
// click never ends a thing of the plan, so the new trees must leave each
// tapped tree full-grown on the day of its tapper. A new wild tree can keep a
// tapped tree small from far away too, through the trees between them that
// it keeps small or lets grow (wildTreeGrowth), so the check grows all the
// trees. A tree that is full-grown by the day of the new trees stays so,
// because the trees of the plan grow before the new trees of their day.
// handTrees are the new trees in the order of the drag, as they show once
// placed.
export function createTappedTreeCheck(plan: IPlanThings) {
  const shownCrops = getShownPlan(plan).currentCrops;
  let tapped: readonly ITappedTree[] | undefined;

  return (handTrees: readonly IPlantedTree[]) => {
    const wildTrees = handTrees.filter(isWildTreeItem);

    if (wildTrees.length === 0) {
      return true;
    }

    if (tapped === undefined) {
      tapped = findTappedTrees(plan, shownCrops);
    }

    const firstDay = Math.min(
      ...wildTrees.map(({ datePlanted }) => datePlanted),
    );
    const growing = tapped.filter(({ grownDay }) => grownDay > firstDay);

    if (growing.length === 0) {
      return true;
    }

    const growth = getWildTreeGrowth(
      plan.farmMap,
      shownCrops,
      orderNewWildTrees(plan.currentCrops, wildTrees),
    );

    return growing.every(({ tapper, tree }) =>
      growth.isGrownOn(tree, tapper.dateInstalled),
    );
  };
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

const isWildTreeThing = (thing: TPlanThing): thing is IPlantedTree =>
  !isBuilding(thing) && isWildTreeItem(thing);

const canChangeGrowth = (plantedItem: TPlantedItem) =>
  isWildTreeItem(plantedItem) && plantedItem.startsGrown !== true;

// A tree grows or stays small only by the full-grown trees around it
// (wildTreeGrowth), so an erase can change only the trees that a line of
// wild trees side by side joins to the trees that it takes. A tree that
// starts full-grown never changes, so the line stops there.
function findTilesInReach(
  shownCrops: IFarmCrops,
  erasedTrees: readonly IPlantedTree[],
) {
  const reached = new Set(erasedTrees.map(tileKey));
  const queue: IFarmTile[] = [...erasedTrees];

  for (let tile = queue.pop(); tile !== undefined; tile = queue.pop()) {
    forEachTileInRegion(squareAround(tile, matureClearance), (x, y) => {
      const key = tileKey({ x, y });

      if (
        !reached.has(key) &&
        getCropsAtLocation(shownCrops, x, y).some(canChangeGrowth)
      ) {
        reached.add(key);
        queue.push({ x, y });
      }
    });
  }

  return reached;
}

const isShownCopyOf =
  ({ datePlanted, treeId }: IPlantedTree) =>
  (shown: TPlantedItem) =>
    shown.type === "tree" &&
    shown.treeId === treeId &&
    shown.datePlanted === datePlanted;

// The erase changes the days of no other wild tree, because the things that
// it ended keep their ends (keptEnds), so the shown crops after the erase are
// the shown crops with the erased trees ended on the date, or out on their
// first day (itemErase).
function eraseShownTrees(
  shownCrops: IFarmCrops,
  erasedTrees: readonly IPlantedTree[],
  date: number,
) {
  const shownTrees = erasedTrees.flatMap(
    (erasedTree) =>
      getCropsAtLocation(shownCrops, erasedTree.x, erasedTree.y).find(
        isShownCopyOf(erasedTree),
      ) ?? [],
  );

  return changeOnTiles(shownCrops, shownTrees, (shownTree) =>
    shownTree.datePlanted === date
      ? []
      : [{ ...shownTree, dateDestroyed: date }],
  );
}

// An erase that takes a full-grown wild tree lets the trees around it grow,
// and they can keep a tapped tree small on the day of its tapper, also from
// far away (wildTreeGrowth). A small tree ends a tapper on its start day
// (tapperCuts), so the erase ends the tapper. The erase changes no growth
// before its date, and a full-grown tree stays so, so only a tree that grows
// on the date or later can stay small. A tapper that the erase takes, or
// whose tree it takes (eraseEnds), ends in another way, so it is not here.
function findEndedTappers(
  plan: IPlanThings,
  erasedThings: readonly TPlanThing[],
  date: number,
): readonly ITappedTree[] {
  const { farmMap } = plan;
  const erasedTrees = erasedThings.filter(isWildTreeThing);

  if (erasedTrees.length === 0) {
    return [];
  }

  const shownCrops = getShownPlan(plan).currentCrops;
  const grownTrees = erasedTrees.filter(
    (erasedTree) =>
      getWildTreeSchedule(farmMap, shownCrops, erasedTree).matureDate !==
      undefined,
  );

  if (grownTrees.length === 0) {
    return [];
  }

  const erased = new Set(erasedThings);
  const growing = findTappedTrees(plan, shownCrops).filter(
    ({ grownDay, tapper, tree }) =>
      grownDay >= date && !erased.has(tapper) && !erased.has(tree),
  );

  if (growing.length === 0) {
    return [];
  }

  const reached = findTilesInReach(shownCrops, grownTrees);
  const inReach = growing.filter(({ tree }) => reached.has(tileKey(tree)));

  if (inReach.length === 0) {
    return [];
  }

  const shownAfter = eraseShownTrees(shownCrops, grownTrees, date);

  return inReach.filter(
    ({ tapper, tree }) =>
      !getTreeGrowthOn(
        getWildTreeSchedule(farmMap, shownAfter, tree),
        tapper.dateInstalled,
      ).isMature,
  );
}

interface IEraseEnds {
  date: number;
  ended: readonly ITappedTree[];
  erasedThings: readonly TPlanThing[];
  plan: IPlanThings;
}

let lastEraseEnds: IEraseEnds | undefined;

const isSamePlan = (a: IPlanThings, b: IPlanThings) =>
  a.currentBuildings === b.currentBuildings &&
  a.currentCrops === b.currentCrops &&
  a.currentEquipment === b.currentEquipment &&
  a.farmMap === b.farmMap;

const isSameErase = (last: IEraseEnds, erase: Omit<IEraseEnds, "ended">) =>
  last.date === erase.date &&
  isSamePlan(last.plan, erase.plan) &&
  last.erasedThings.length === erase.erasedThings.length &&
  last.erasedThings.every(
    (thing, index) => thing === erase.erasedThings[index],
  );

// The erase preview asks again in each frame for the same erase, and the
// growth of all the trees takes too long for each frame. A plan change sets
// new objects and never changes the old ones (shownDays), so the last answer
// stays good for the same objects. erasedThings are the things of the plan
// that the erase takes on the date.
export function findTappersEndedByErase(
  plan: IPlanThings,
  erasedThings: readonly TPlanThing[],
  date: number,
): readonly ITappedTree[] {
  const erase = { date, erasedThings, plan };

  if (lastEraseEnds === undefined || !isSameErase(lastEraseEnds, erase)) {
    lastEraseEnds = {
      ...erase,
      ended: findEndedTappers(plan, erasedThings, date),
    };
  }

  return lastEraseEnds.ended;
}
