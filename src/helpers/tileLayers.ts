/* oxlint-disable max-lines -- 1 algorithm: the layers of a tile from the top down, and the region walk that uses them */
import { findBuildingsToErase } from "./buildingErase";
import type { IDaySpan } from "./daySpan";
import { isInSpot } from "./defaultBuildings";
import type { IDragRegion } from "./dragPlacement";
import { forEachTileInRegion, getEquipmentAtLocation } from "./farm";
import { getErasableSpots, type TFixedSpot } from "./fixedBuildingErase";
import { getEquipmentOn, getPlantedOn } from "./furniture";
import { byTakeOffOrder } from "./heldSlots";
import { isHolder } from "./holderFinds";
import { findCropToDestroy, findEquipmentToDestroy } from "./itemErase";
import type { ICurrentItems } from "./itemPlacement";
import { getFootprintTiles } from "./plannedBuildings";
import {
  isFixedBushThing,
  isFloorThing,
  isGrassThing,
  isHeldThing,
  isRugThing,
  type TPlanThing,
} from "./planThings";
import { getShownDays } from "./shownDays";

// The thing on a tile that an erase takes.
type TTopThing =
  | { building: IPlannedBuilding; type: "building" }
  | { farmItem: TFarmItem; type: "farmItem" }
  | { spot: TFixedSpot; type: "fixed" };

// The things that an erase on the date can change, as they show on the date.
interface ILayerScene {
  buildingAt: ReadonlyMap<string, IPlannedBuilding>;
  currentItems: ICurrentItems;
  date: number;
  daysOf: (thing: TPlanThing) => IDaySpan;
  fixedSpots: readonly { name: TFixedSpot; spot: IFarmSpot }[];
}

type TFindLayer = (
  scene: ILayerScene,
  tile: IFarmTile,
) => TTopThing | undefined;

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

function toTop(farmItem: TFarmItem | undefined): TTopThing | undefined {
  return farmItem === undefined ? undefined : { farmItem, type: "farmItem" };
}

type TEquipmentLayer = "floor" | "grass" | "held" | "item" | "rug";

function getEquipmentLayer(installed: IInstalledEquipment): TEquipmentLayer {
  if (isHeldThing(installed)) {
    return "held";
  }

  if (isFloorThing(installed)) {
    return "floor";
  }

  if (isGrassThing(installed)) {
    return "grass";
  }

  return isRugThing(installed) ? "rug" : "item";
}

// A piece of furniture is a layer of each tile of its box.
function findEquipment(
  { currentItems, date, daysOf }: ILayerScene,
  tile: IFarmTile,
  layer: TEquipmentLayer,
) {
  return findEquipmentToDestroy(
    getEquipmentOn(currentItems.currentEquipment, tile).filter(
      (installed) => getEquipmentLayer(installed) === layer,
    ),
    date,
    daysOf,
  );
}

// A giant crop and a bush are an item layer of each tile of the footprint.
// The game cannot cut a fixed bush, so it is no layer.
const findItemOn = (scene: ILayerScene, tile: IFarmTile) =>
  findCropToDestroy(
    getPlantedOn(scene.currentItems.currentCrops, tile).filter(
      (planted) => !isFixedBushThing(planted),
    ),
    scene.date,
    scene.daysOf,
  ) ?? findEquipment(scene, tile, "item");

// A held thing is on each tile of its holder, and the plan keeps it on the
// top-left tile of the holder. A tree with a tapper is a holder too.
const findHeld: TFindLayer = (scene, tile) => {
  const holder = findItemOn(scene, tile);

  return holder === undefined || !isHolder(holder)
    ? undefined
    : toTop(
        findEquipmentToDestroy(
          getEquipmentAtLocation(
            scene.currentItems.currentEquipment,
            holder.x,
            holder.y,
          )
            .filter((installed) => getEquipmentLayer(installed) === "held")
            .toSorted(byTakeOffOrder),
          scene.date,
          scene.daysOf,
        ),
      );
};

const findItem: TFindLayer = (scene, tile) => toTop(findItemOn(scene, tile));

const findBuilding: TFindLayer = ({ buildingAt, fixedSpots }, tile) => {
  const building = buildingAt.get(tileKey(tile));

  if (building !== undefined) {
    return { building, type: "building" };
  }

  const fixed = fixedSpots.find(({ spot }) => isInSpot(spot, tile.x, tile.y));

  return fixed === undefined ? undefined : { spot: fixed.name, type: "fixed" };
};

const findGrass: TFindLayer = (scene, tile) =>
  toTop(findEquipment(scene, tile, "grass"));

const findRug: TFindLayer = (scene, tile) =>
  toTop(findEquipment(scene, tile, "rug"));

const findFloor: TFindLayer = (scene, tile) =>
  toTop(findEquipment(scene, tile, "floor"));

// The layers of a tile from the top down. A held thing is on its holder. An
// item can stand on an open tile of a building, such as the corner of the
// Cabin. Grass stays under the items and goes on the open tiles of a
// building, and its blades draw over a rug, which lies on the ground. A rug
// lies under all the other things but a floor, and a floor stays under a
// building. A crop shares its tile only with a rug, a tree only with a rug
// and its tapper, and a giant crop and a bush with nothing.
const tileLayers: readonly TFindLayer[] = [
  findHeld,
  findItem,
  findBuilding,
  findGrass,
  findRug,
  findFloor,
];

// A thing that the erase cannot change, such as the farmhouse on a day with
// no upgrade, is not a layer, so that the erase can still take the floor
// under it.
function makeLayerScene(
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
  region: IDragRegion,
  date: number,
): ILayerScene {
  const plan = { ...currentItems, farmMap };
  const daysOf = (thing: TPlanThing) => getShownDays(plan, thing);
  const buildingAt = new Map<string, IPlannedBuilding>();

  findBuildingsToErase(
    currentItems.currentBuildings ?? [],
    region,
    date,
    daysOf,
  ).forEach((building) => {
    getFootprintTiles(building).forEach((tile) => {
      buildingAt.set(tileKey(tile), building);
    });
  });

  return {
    buildingAt,
    currentItems,
    date,
    daysOf,
    fixedSpots: getErasableSpots(currentItems, date).map((name) => ({
      name,
      spot: farmMap.spots[name],
    })),
  };
}

function findTopThing(scene: ILayerScene, tile: IFarmTile) {
  for (const findLayer of tileLayers) {
    const top = findLayer(scene, tile);

    if (top !== undefined) {
      return top;
    }
  }

  return undefined;
}

// buildings, fixedSpots and pieces of furniture go as a whole when they are
// the top of 1 tile of the region. farmItems are the stored things of the
// plan.
export interface IRegionTops {
  buildings: ReadonlySet<IPlannedBuilding>;
  farmItems: readonly TFarmItem[];
  fixedSpots: ReadonlySet<TFixedSpot>;
}

export function findRegionTops(
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
  region: IDragRegion,
  date: number,
): IRegionTops {
  const scene = makeLayerScene(currentItems, farmMap, region, date);
  const buildings = new Set<IPlannedBuilding>();
  const farmItems = new Set<TFarmItem>();
  const fixedSpots = new Set<TFixedSpot>();

  forEachTileInRegion(region, (x, y) => {
    const top = findTopThing(scene, { x, y });

    if (top?.type === "building") {
      buildings.add(top.building);
    }

    if (top?.type === "farmItem") {
      farmItems.add(top.farmItem);
    }

    if (top?.type === "fixed") {
      fixedSpots.add(top.spot);
    }
  });

  return { buildings, farmItems: [...farmItems], fixedSpots };
}
