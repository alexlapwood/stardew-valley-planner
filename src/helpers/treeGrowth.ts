import { trees } from "../data/game/trees.json";
import { type IDaySpan, isOnDay } from "./daySpan";
import { isInSpot, isOnDefaultBuilding } from "./defaultBuildings";
import { squareAround } from "./dragPlacement";
import { forEachTileInRegion, getFarmItemDays } from "./farm";
import { getFarmItemsOn, isFurnitureItem } from "./furniture";
import { isFloorItem } from "./items";
import { getBuildingDays, getFootprint } from "./plannedBuildings";
import { getThingTiles, isGrassThing } from "./planThings";
import { getShownPlan } from "./shownDays";
import type { ITreeSchedule } from "./tree";
import { getWildTreeSchedule } from "./wildTreeGrowth";

export interface IGrowthPlan {
  currentBuildings?: readonly IPlannedBuilding[];
  currentCrops: IFarmCrops;
  currentEquipment: IFarmEquipment;
  farmMap: IFarmMap;
}

interface IBlockerSpan extends IDaySpan, IFarmTile {}

const alwaysThere: IDaySpan = { firstDay: Number.NEGATIVE_INFINITY };

// The game keeps every item that is not a floor or a piece of furniture as an
// object, a giant crop as a resource clump, and grass is a terrain feature
// that does not stop a tree (FruitTree.IsGrowthBlocked).
function getBlockerKind(farmItem: TFarmItem): TTreeGrowthBlocker | "grass" {
  if (farmItem.type === "crop" || farmItem.type === "bush") {
    return farmItem.type;
  }

  if (farmItem.type === "giantCrop") {
    return "resourceClump";
  }

  if (farmItem.type === "tree") {
    return trees[farmItem.treeId].type;
  }

  if (isFurnitureItem(farmItem.equipmentId)) {
    return "furniture";
  }

  if (isGrassThing(farmItem)) {
    return "grass";
  }

  return isFloorItem(farmItem.equipmentId) ? "floor" : "object";
}

function getBuildingSpans(
  { currentBuildings = [], farmMap }: IGrowthPlan,
  x: number,
  y: number,
): IDaySpan[] {
  const plannedSpans = currentBuildings
    .filter((plannedBuilding) => isInSpot(getFootprint(plannedBuilding), x, y))
    .map(getBuildingDays);

  return isOnDefaultBuilding(farmMap, x, y)
    ? [alwaysThere, ...plannedSpans]
    : plannedSpans;
}

// Each tile of the box of a thing is a blocker, so a big piece of furniture
// stops a tree beside any of its tiles. Only a full-grown wild tree keeps a
// wild tree small (wildTreeGrowth).
function getGrowthBlockerSpans(plan: IGrowthPlan, plantedTree: IPlantedTree) {
  const tree = trees[plantedTree.treeId];
  const spans: IBlockerSpan[] = [];

  if (tree.type === "wildTree") {
    return spans;
  }

  const { growthBlockers, growthClearance } = tree.placement;

  if (growthBlockers === undefined || growthClearance === undefined) {
    return spans;
  }

  const blockers: ReadonlySet<string> = new Set(growthBlockers);

  forEachTileInRegion(squareAround(plantedTree, growthClearance), (x, y) => {
    if (x === plantedTree.x && y === plantedTree.y) {
      return;
    }

    if (blockers.has("building")) {
      getBuildingSpans(plan, x, y).forEach((span) => {
        spans.push({ x, y, ...span });
      });
    }

    getFarmItemsOn(plan, { x, y })
      .filter((farmItem) => blockers.has(getBlockerKind(farmItem)))
      .forEach((farmItem) => {
        spans.push({ x, y, ...getFarmItemDays(farmItem) });
      });
  });

  return spans;
}

export function getGrowthBlockersOn(
  plan: IGrowthPlan,
  plantedTree: IPlantedTree,
  date: number,
) {
  const tiles = new Map<string, IFarmTile>();

  getGrowthBlockerSpans(getShownPlan(plan), plantedTree)
    .filter((span) => isOnDay(span, date))
    .forEach(({ x, y }) => {
      tiles.set(`${x},${y}`, { x, y });
    });

  return [...tiles.values()];
}

const growthReach = Math.max(
  ...Object.values(trees).map((tree) =>
    tree.type === "wildTree" ? 0 : (tree.placement.growthClearance ?? 0),
  ),
);

function isStoppedBy(
  plantedTree: IPlantedTree,
  newThing: TFarmItem,
  tile: IFarmTile,
) {
  const tree = trees[plantedTree.treeId];

  if (tree.type === "wildTree") {
    return false;
  }

  const { growthBlockers = [], growthClearance } = tree.placement;
  const blockers: ReadonlySet<string> = new Set(growthBlockers);
  const dx = Math.abs(tile.x - plantedTree.x);
  const dy = Math.abs(tile.y - plantedTree.y);

  return (
    growthClearance !== undefined &&
    blockers.has(getBlockerKind(newThing)) &&
    dx + dy > 0 &&
    Math.max(dx, dy) <= growthClearance
  );
}

// The fruit trees of the plan on the date that new things would stop, with
// the tiles of the new things beside them: each tile of the box of a new
// thing is a blocker, as for a thing of the plan.
export function findTreesStoppedOn(
  plan: IGrowthPlan,
  newThings: readonly TFarmItem[],
  date: number,
) {
  const { currentCrops } = getShownPlan(plan);
  const stoppedTrees = new Set<IPlantedTree>();
  const blockerTiles = new Map<string, IFarmTile>();

  newThings.forEach((newThing) => {
    getThingTiles(newThing).forEach((tile) => {
      forEachTileInRegion(squareAround(tile, growthReach), (x, y) => {
        (currentCrops[y]?.[x] ?? [])
          .filter(
            (farmItem): farmItem is IPlantedTree =>
              farmItem.type === "tree" &&
              isOnDay(getFarmItemDays(farmItem), date) &&
              isStoppedBy(farmItem, newThing, tile),
          )
          .forEach((plantedTree) => {
            stoppedTrees.add(plantedTree);
            blockerTiles.set(`${tile.x},${tile.y}`, tile);
          });
      });
    });
  });

  return { blockerTiles: [...blockerTiles.values()], trees: [...stoppedTrees] };
}

function getBlockedSpans(spans: readonly IDaySpan[], from: number) {
  const merged: IDaySpan[] = [];

  spans
    .map(({ firstDay, lastDay }) => ({
      firstDay: Math.max(firstDay, from),
      lastDay,
    }))
    .filter(
      ({ firstDay, lastDay }) => lastDay === undefined || lastDay >= firstDay,
    )
    .toSorted((a, b) => a.firstDay - b.firstDay)
    .forEach((span) => {
      const last = merged.at(-1);

      if (
        last === undefined ||
        (last.lastDay !== undefined && span.firstDay > last.lastDay + 1)
      ) {
        merged.push(span);
        return;
      }

      last.lastDay =
        last.lastDay === undefined || span.lastDay === undefined
          ? undefined
          : Math.max(last.lastDay, span.lastDay);
    });

  return merged;
}

// The game grows a tree in the night after each day with no blocker beside it,
// so the growth of a day shows on the next morning.
function getDateOfGrowth(
  datePlanted: number,
  blockedSpans: readonly IDaySpan[],
  growthDays: number,
) {
  let day = datePlanted;
  let grown = 0;

  for (const { firstDay, lastDay } of blockedSpans) {
    const freeDays = firstDay - day;

    if (grown + freeDays >= growthDays) {
      return day + growthDays - grown;
    }

    if (lastDay === undefined) {
      return undefined;
    }

    grown += freeDays;
    day = lastDay + 1;
  }

  return day + growthDays - grown;
}

function makeTreeSchedule(
  plan: IGrowthPlan,
  plantedTree: IPlantedTree,
  { daysToMature, stages }: IFruitTree,
): ITreeSchedule {
  const blockedSpans = getBlockedSpans(
    getGrowthBlockerSpans(plan, plantedTree),
    plantedTree.datePlanted,
  );
  const dateOfGrowth = (growthDays: number) =>
    getDateOfGrowth(plantedTree.datePlanted, blockedSpans, growthDays);

  return {
    matureDate: dateOfGrowth(daysToMature),
    stageDates: stages.map(dateOfGrowth),
  };
}

let cachedPlan: IGrowthPlan | undefined;
let cachedSchedules = new Map<string, ITreeSchedule>();

function isSamePlan(a: IGrowthPlan | undefined, b: IGrowthPlan) {
  return (
    a !== undefined &&
    a.currentBuildings === b.currentBuildings &&
    a.currentCrops === b.currentCrops &&
    a.currentEquipment === b.currentEquipment &&
    a.farmMap === b.farmMap
  );
}

// A plan change sets new buildings, crops or equipment objects and never
// changes the old ones, so the schedules stay good until one of the objects is
// new.
function getPlanSchedules(plan: IGrowthPlan) {
  if (!isSamePlan(cachedPlan, plan)) {
    cachedPlan = plan;
    cachedSchedules = new Map();
  }

  return cachedSchedules;
}

// The blockers are there on the days that they show. handCrops are the trees
// in hand, as they are when placed, which only a wild tree needs, because a
// wild tree in hand can keep a wild tree of the plan small.
export function getTreeSchedule(
  storedPlan: IGrowthPlan,
  plantedTree: IPlantedTree,
  handCrops?: IFarmCrops,
): ITreeSchedule {
  const plan = getShownPlan(storedPlan);
  const tree = trees[plantedTree.treeId];

  if (tree.type === "wildTree") {
    return getWildTreeSchedule(
      plan.farmMap,
      plan.currentCrops,
      plantedTree,
      handCrops,
    );
  }

  const schedules = getPlanSchedules(plan);
  const { datePlanted, treeId, x, y } = plantedTree;
  const key = `${x},${y},${datePlanted},${treeId}`;
  const cached = schedules.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const schedule = makeTreeSchedule(plan, plantedTree, tree);
  schedules.set(key, schedule);

  return schedule;
}
