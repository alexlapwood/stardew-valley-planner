import { findBadUpgrade } from "../helpers/buildingTiers";
import { isFarmId, type TFarmId } from "../helpers/farmMapLoader";
import { isHeldOnlyItem, isTapper } from "../helpers/holders";
import { hasSkin, isItem } from "../helpers/items";
import {
  isGroundBuilding,
  isPlannableBuilding,
} from "../helpers/plannedBuildings";
import { migratePlanFile } from "../migrations";
import { type IBushCut, readBushCuts } from "../migrations/v7";
import { readHouseColorPaints } from "./colorPaintData";
import { cleanEquipmentCell } from "./equipmentData";
import { readGreenhouseRepair, readHouseUpgrades } from "./fixedBuildingsData";
import { readBuildingLooks, readPetBowlPaints } from "./paintData";
import { isPlantedCell } from "./plantedData";

export interface IFarmData {
  buildings: readonly IPlannedBuilding[];
  crops: IFarmCrops;
  date: number;
  equipment: IFarmEquipment;
  farm: TFarmId;
  greenhouseRepair?: IPlannedRepair;
  houseColorPaints?: readonly IPlannedColorPaint[];
  houseUpgrades: readonly IPlannedHouseUpgrade[];
  petBowlPaints: readonly IPlannedPaint[];
}

export interface IBadItem {
  path: string;
  value: unknown;
}

// bushCuts are the cuts of a file from before version 7, which needs the
// bushes of its farm map (migrations/v7).
export interface IFarmRead<T> {
  badItems: IBadItem[];
  bushCuts?: readonly IBushCut[];
  data: T;
}

interface IFarmShape {
  buildings: unknown[];
  crops: Record<string, unknown>;
  cutBushes?: unknown;
  date: number;
  equipment: Record<string, unknown>;
  farm: TFarmId;
  greenhouseRepair?: unknown;
  houseColorPaints?: unknown;
  houseUpgrades?: unknown;
  petBowlPaints?: unknown;
  version: number;
}

type Cell = Record<string, unknown>;

export const farmDataVersion = 8;

// migratePlanFile has no farm map, so it stops at version 6, and the load of
// the plan makes the version 6 bush layer into things of the plan.
const bushLayerVersion = 6;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIndex(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isOptionalNumber(value: unknown) {
  return value === undefined || typeof value === "number";
}

// The draw code reads x and y from the cell, but the place and remove code
// finds the cell by its row and column keys.
function isCellAt(cell: Cell, x: string, y: string) {
  return (
    isIndex(cell.x) &&
    cell.x === Number(x) &&
    isIndex(cell.y) &&
    cell.y === Number(y)
  );
}

// A held-only object and a tapper cannot go on the ground, so with no holder
// they are not things of the plan.
function isEquipmentCell(cell: Cell): cell is Cell & IInstalledEquipment {
  return (
    typeof cell.equipmentId === "string" &&
    isItem(cell.equipmentId) &&
    typeof cell.skin === "string" &&
    hasSkin(cell.equipmentId, cell.skin) &&
    isOptionalNumber(cell.dateDestroyed) &&
    typeof cell.dateInstalled === "number" &&
    cell.type === "equipment" &&
    (cell.slot !== undefined ||
      (!isHeldOnlyItem(cell.equipmentId) &&
        !isTapper({ equipmentId: cell.equipmentId, skin: cell.skin })))
  );
}

// The game puts the starter buildings on the farm before the first day.
function isGoodStarter({ datePlaced, starter }: Cell) {
  return starter === undefined || (starter === true && datePlaced === 0);
}

function isPlannedBuilding(value: unknown): value is Cell & IPlannedBuilding {
  return (
    isRecord(value) &&
    typeof value.buildingId === "string" &&
    isGroundBuilding(value.buildingId) &&
    isOptionalNumber(value.dateDestroyed) &&
    typeof value.datePlaced === "number" &&
    isGoodStarter(value) &&
    isIndex(value.x) &&
    isIndex(value.y)
  );
}

function isPlannedUpgrade(value: unknown): value is IPlannedUpgrade {
  return (
    isRecord(value) &&
    typeof value.buildingId === "string" &&
    isPlannableBuilding(value.buildingId) &&
    typeof value.datePlaced === "number"
  );
}

// Each upgrade needs the tier before it, so a bad upgrade drops the later
// ones too, and the building keeps the tiers before it.
function readUpgrades(plannedBuilding: Cell & IPlannedBuilding, path: string) {
  const { upgrades: _upgrades, ...withoutUpgrades } = plannedBuilding;
  const upgrades: unknown = plannedBuilding.upgrades;
  const badItems: IBadItem[] = [];
  const goodUpgrades: IPlannedUpgrade[] = [];

  if (upgrades !== undefined && !Array.isArray(upgrades)) {
    badItems.push({ path: `${path}.upgrades`, value: upgrades });
  }

  const entries: readonly unknown[] = Array.isArray(upgrades) ? upgrades : [];

  entries.forEach((value, index) => {
    if (
      badItems.length === 0 &&
      isPlannedUpgrade(value) &&
      findBadUpgrade({
        ...withoutUpgrades,
        upgrades: [...goodUpgrades, value],
      }) === -1
    ) {
      goodUpgrades.push(value);
    } else {
      badItems.push({ path: `${path}.upgrades[${index}]`, value });
    }
  });

  return {
    badItems,
    plannedBuilding:
      goodUpgrades.length === 0
        ? withoutUpgrades
        : { ...withoutUpgrades, upgrades: goodUpgrades },
  };
}

function keepGoodBuildings(buildings: readonly unknown[]) {
  const badItems: IBadItem[] = [];
  const goodBuildings: IPlannedBuilding[] = [];

  buildings.forEach((value, index) => {
    if (!isPlannedBuilding(value)) {
      badItems.push({ path: `buildings[${index}]`, value });
      return;
    }

    const path = `buildings[${index}]`;
    const read = readUpgrades(value, path);
    const looks = readBuildingLooks(read.plannedBuilding, path);
    goodBuildings.push(looks.plannedBuilding);
    badItems.push(...read.badItems, ...looks.badItems);
  });

  return { badItems, goodBuildings };
}

function keepCell(cell: Cell) {
  return cell;
}

function keepGoodCells<T extends Cell>(
  name: string,
  items: Record<string, unknown>,
  isCell: (cell: Cell) => cell is T,
  clean: (cell: Cell) => Cell = keepCell,
) {
  const badItems: IBadItem[] = [];
  const goodRows: [string, Record<string, T[]>][] = [];

  Object.entries(items).forEach(([y, row]) => {
    if (!isRecord(row)) {
      badItems.push({ path: `${name}[${y}]`, value: row });
      return;
    }

    const goodTiles: [string, T[]][] = [];

    Object.entries(row).forEach(([x, cells]) => {
      if (!Array.isArray(cells)) {
        badItems.push({ path: `${name}[${y}][${x}]`, value: cells });
        return;
      }

      const goodCells: T[] = [];

      cells.forEach((value: unknown, index) => {
        const cell = isRecord(value) ? clean(value) : undefined;

        if (cell !== undefined && isCellAt(cell, x, y) && isCell(cell)) {
          goodCells.push(cell);
        } else {
          badItems.push({ path: `${name}[${y}][${x}][${index}]`, value });
        }
      });

      goodTiles.push([x, goodCells]);
    });

    goodRows.push([y, Object.fromEntries(goodTiles)]);
  });

  return { badItems, goodItems: Object.fromEntries(goodRows) };
}

function isFarmShape(value: unknown): value is IFarmShape {
  return (
    isRecord(value) &&
    (value.version === farmDataVersion || value.version === bushLayerVersion) &&
    typeof value.farm === "string" &&
    isFarmId(value.farm) &&
    Array.isArray(value.buildings) &&
    isRecord(value.crops) &&
    typeof value.date === "number" &&
    isRecord(value.equipment)
  );
}

// A file of version 7 or later keeps the bushes of its farm map in the
// crops, so it has no bushCuts, and its cutBushes, if any, go.
export function readFarmData(value: unknown): IFarmRead<IFarmData> | undefined {
  value = migratePlanFile(value);

  if (!isFarmShape(value)) {
    return undefined;
  }

  const crops = keepGoodCells("crops", value.crops, isPlantedCell);
  const equipment = keepGoodCells(
    "equipment",
    value.equipment,
    isEquipmentCell,
    cleanEquipmentCell,
  );
  const buildings = keepGoodBuildings(value.buildings);
  const house = readHouseUpgrades(value.houseUpgrades);
  const { greenhouseRepair, ...repair } = readGreenhouseRepair(
    value.greenhouseRepair,
  );
  const petBowl = readPetBowlPaints(value.petBowlPaints);
  const houseColors = readHouseColorPaints(value.houseColorPaints);
  const cuts =
    value.version === bushLayerVersion
      ? readBushCuts(value.cutBushes)
      : undefined;
  const data: IFarmData = {
    buildings: buildings.goodBuildings,
    crops: crops.goodItems,
    date: value.date,
    equipment: equipment.goodItems,
    farm: value.farm,
    ...(greenhouseRepair === undefined ? {} : { greenhouseRepair }),
    ...(houseColors.colorPaints.length === 0
      ? {}
      : { houseColorPaints: houseColors.colorPaints }),
    houseUpgrades: house.houseUpgrades,
    petBowlPaints: petBowl.petBowlPaints,
  };

  return {
    badItems: [
      ...buildings.badItems,
      ...house.badItems,
      ...houseColors.badItems,
      ...repair.badItems,
      ...petBowl.badItems,
      ...(cuts?.badItems ?? []),
      ...crops.badItems,
      ...equipment.badItems,
    ],
    ...(cuts === undefined ? {} : { bushCuts: cuts.cuts }),
    data,
  };
}

export function toFarmFile({
  buildings,
  crops,
  date,
  equipment,
  farm,
  greenhouseRepair,
  houseColorPaints = [],
  houseUpgrades,
  petBowlPaints,
}: IFarmData) {
  return {
    buildings,
    crops,
    date,
    equipment,
    farm,
    ...(greenhouseRepair === undefined ? {} : { greenhouseRepair }),
    ...(houseColorPaints.length === 0 ? {} : { houseColorPaints }),
    houseUpgrades,
    petBowlPaints,
    version: farmDataVersion,
  };
}

export function toSavedFarmData(data: IFarmData) {
  return JSON.stringify(toFarmFile(data));
}
