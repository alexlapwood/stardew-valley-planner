import type { IDaySpan } from "./daySpan";
import {
  findEndedThings,
  findNewThingCauses,
  getFirstCutDay,
  type IEndCause,
} from "./endCauses";
import { getFarmItemDays } from "./farm";
import { getBuildingDays } from "./plannedBuildings";
import { isBuilding, type TPlanThing } from "./planThings";
import { findTapperCuts } from "./tapperCuts";
import {
  findBuildingCuts,
  findItemCuts,
  getCut,
  type IBuildingCuts,
  type IItemCuts,
  type TCuts,
} from "./tileCuts";

// The plan keeps only what the player puts down and the ends that an erase
// writes. A thing shows from its start until the earliest of its stored end,
// its natural end, and the start of a later thing that cannot share a tile
// with it (tileSharing). The end depends only on start days, so no end
// changes another, but for a held thing, which also ends when its holder
// goes (tileCuts), and for a tapper on a tree that is still small on its
// start day, which needs the growth of the tree on the farm map (tapperCuts).
export interface IPlanThings {
  currentBuildings?: readonly IPlannedBuilding[];
  currentCrops: IFarmCrops;
  currentEquipment: IFarmEquipment;
  farmMap: IFarmMap;
}

interface ICacheNode<T> {
  children: WeakMap<object, ICacheNode<T>>;
  value?: T;
}

function newCache<T>(): ICacheNode<T> {
  return { children: new WeakMap() };
}

// A plan change sets new objects and never changes the old ones, so a result
// stays good for as long as the objects that it was made from.
function cached<T>(
  root: ICacheNode<T>,
  keys: readonly object[],
  make: () => T,
) {
  let node = root;

  for (const key of keys) {
    let child = node.children.get(key);

    if (child === undefined) {
      child = newCache();
      node.children.set(key, child);
    }

    node = child;
  }

  if (node.value === undefined) {
    node.value = make();
  }

  return node.value;
}

const itemCutsByPlan = newCache<IItemCuts>();
const buildingCutsByPlan = newCache<IBuildingCuts>();
const shownCropsByPlan = newCache<IFarmCrops>();
const tapperCutsByPlan = newCache<TCuts<TPlanThing>>();
const shownBuildingLists = newCache<readonly IPlannedBuilding[]>();
const shownPlans = newCache<IPlanThings>();
const storedBuildings = new WeakMap<IPlannedBuilding, IPlannedBuilding>();
const noBuildings: readonly IPlannedBuilding[] = [];

const planKeys = ({
  currentBuildings,
  currentCrops,
  currentEquipment,
}: IPlanThings) => [
  currentCrops,
  currentEquipment,
  currentBuildings ?? noBuildings,
];

function getBuildingCuts(
  plan: IPlanThings,
  plannedBuildings = plan.currentBuildings ?? noBuildings,
) {
  const { currentCrops, currentEquipment } = plan;
  const itemCuts = cached(
    itemCutsByPlan,
    [currentCrops, currentEquipment],
    () => findItemCuts(currentCrops, currentEquipment),
  );

  return cached(
    buildingCutsByPlan,
    [currentCrops, currentEquipment, plannedBuildings],
    () => findBuildingCuts(itemCuts, plannedBuildings),
  );
}

function getStoredDays(thing: TPlanThing) {
  return isBuilding(thing) ? getBuildingDays(thing) : getFarmItemDays(thing);
}

// Undefined: the cut does not end the thing before its own last day.
function getEarlierEnd(thing: TPlanThing, cut: number | undefined) {
  const { lastDay } = getStoredDays(thing);

  return cut !== undefined && (lastDay === undefined || cut - 1 < lastDay)
    ? cut
    : undefined;
}

function showThing<T extends TPlanThing>(thing: T, cut: number | undefined) {
  const dateDestroyed = getEarlierEnd(thing, cut);

  return dateDestroyed === undefined ? thing : { ...thing, dateDestroyed };
}

type TCutOf = (thing: TPlanThing) => number | undefined;

function showFarmItems<T extends TFarmItem>(
  farmItems: IFarmItems<T[]>,
  cutOf: TCutOf,
) {
  let shown: IFarmItems<T[]> | undefined;

  Object.entries(farmItems).forEach(([y, row]) => {
    Object.entries(row).forEach(([x, tileItems]) => {
      const shownTile = tileItems.map((farmItem) =>
        showThing(farmItem, cutOf(farmItem)),
      );

      if (shownTile.some((farmItem, index) => farmItem !== tileItems[index])) {
        if (shown === undefined) {
          shown = { ...farmItems };
        }

        shown[y] = { ...shown[y], [x]: shownTile };
      }
    });
  });

  return shown ?? farmItems;
}

// The list has a copy of each building that ends before its stored end, in
// the place of the building.
export function getShownPlanBuildings(
  plan: IPlanThings,
  plannedBuildings = plan.currentBuildings ?? noBuildings,
): readonly IPlannedBuilding[] {
  return cached(
    shownBuildingLists,
    [plan.currentCrops, plan.currentEquipment, plannedBuildings],
    () => {
      const buildingCuts = getBuildingCuts(plan, plannedBuildings);
      const shown = plannedBuildings.map((plannedBuilding) => {
        const shownBuilding = showThing(
          plannedBuilding,
          getCut(buildingCuts, plannedBuilding),
        );

        if (shownBuilding !== plannedBuilding) {
          storedBuildings.set(shownBuilding, plannedBuilding);
        }

        return shownBuilding;
      });

      return shown.every(
        (shownBuilding, index) => shownBuilding === plannedBuildings[index],
      )
        ? plannedBuildings
        : shown;
    },
  );
}

// The code that matches a building of the plan by identity needs the stored
// building, not its shown copy.
export function toStoredBuilding(plannedBuilding: IPlannedBuilding) {
  return storedBuildings.get(plannedBuilding) ?? plannedBuilding;
}

// A tapper cut needs the growth of the trees, and the growth needs the shown
// crops, so no cut of a crop can need the farm map. The key has no farm map,
// so that the shown plan and the tapper cuts share 1 shown crops object, which
// keeps 1 growth cache for both (wildTreeGrowth).
function getShownCrops(plan: IPlanThings) {
  return cached(shownCropsByPlan, planKeys(plan), () => {
    const buildingCuts = getBuildingCuts(plan);

    return showFarmItems(plan.currentCrops, (crop) =>
      getCut(buildingCuts, crop),
    );
  });
}

function getTapperCuts(plan: IPlanThings) {
  return cached(tapperCutsByPlan, [...planKeys(plan), plan.farmMap], () =>
    findTapperCuts(
      getBuildingCuts(plan).itemCuts.items,
      plan.farmMap,
      getShownCrops(plan),
    ),
  );
}

function makeShownPlan(plan: IPlanThings) {
  const parts: IPlanThings = {
    currentCrops: getShownCrops(plan),
    currentEquipment: showFarmItems(plan.currentEquipment, (installed) =>
      getCutDay(plan, installed),
    ),
    farmMap: plan.farmMap,
  };

  return plan.currentBuildings === undefined
    ? parts
    : { ...parts, currentBuildings: getShownPlanBuildings(plan) };
}

// The plan as it shows: each thing that ends early is a copy with its shown
// end as dateDestroyed.
export function getShownPlan<T extends IPlanThings>(plan: T): T {
  const parts = cached(shownPlans, [...planKeys(plan), plan.farmMap], () =>
    makeShownPlan(plan),
  );

  return { ...plan, ...parts };
}

// The first day that a later thing which cannot share a tile with the thing
// starts, or that a small tree ends a tapper, whatever end the plan stores
// for the thing.
export function getCutDay(plan: IPlanThings, thing: TPlanThing) {
  const cut = getCut(getBuildingCuts(plan), thing);
  const tapperCut = getTapperCuts(plan).get(thing);

  return tapperCut === undefined || (cut !== undefined && cut <= tapperCut)
    ? cut
    : tapperCut;
}

function withCut(thing: TPlanThing, cut: number | undefined): IDaySpan {
  const days = getStoredDays(thing);
  const end = getEarlierEnd(thing, cut);

  return end === undefined ? days : { ...days, lastDay: end - 1 };
}

export function getShownDays(plan: IPlanThings, thing: TPlanThing): IDaySpan {
  return withCut(thing, getCutDay(plan, thing));
}

// The day that a later thing, the end of its holder or a small tree ends the
// thing, when that day is before its stored end and its natural end.
export function getEarlyEndDay(plan: IPlanThings, thing: TPlanThing) {
  return getEarlierEnd(thing, getCutDay(plan, thing));
}

// The things of the plan that a thing of the plan ends on its start day.
export function findThingsEndedBy(plan: IPlanThings, thing: TPlanThing) {
  return findEndedThings(getBuildingCuts(plan), thing);
}

// All the later things that end a thing which is not in the plan yet, on any
// day.
function findNewThingEnds(plan: IPlanThings, thing: TPlanThing) {
  return findNewThingCauses(getBuildingCuts(plan), thing);
}

// The days that a thing which is not in the plan yet shows once it goes down,
// with the same cuts as the things of the plan.
export function getNewThingDays(
  plan: IPlanThings,
  thing: TPlanThing,
): IDaySpan {
  return withCut(thing, getFirstCutDay(findNewThingEnds(plan, thing)));
}

// cause is the first of the later things that end a thing which is not in
// the plan yet before its own last day, and tiles are the tiles of the thing
// where the later things of that day are.
export interface IEarlyEnd {
  cause: IEndCause;
  tiles: IFarmTile[];
}

export function findEarlyEnd(
  plan: IPlanThings,
  thing: TPlanThing,
): IEarlyEnd | undefined {
  const causes = findNewThingEnds(plan, thing);
  const day = getEarlierEnd(thing, getFirstCutDay(causes));
  const firstCauses = causes.filter((cause) => cause.day === day);
  const tiles = new Map(
    firstCauses.map(({ tile }) => [`${tile.x},${tile.y}`, tile]),
  );

  return firstCauses.length === 0
    ? undefined
    : { cause: firstCauses[0], tiles: [...tiles.values()] };
}
