import { crops } from "../data/game/crops.json";
import { trees } from "../data/game/trees.json";
import { keepsFloorAt } from "../helpers/buildingTileRules";
import { getFarmItemDays } from "../helpers/farm";
import { hasSkin, isFloorItem, isItem } from "../helpers/items";
import { isGroundBuilding } from "../helpers/plannedBuildings";
import {
  findBuildingCuts,
  findItemCuts,
  getCut,
  type IBuildingCuts,
} from "../helpers/tileCuts";

// Version 4 stored the end of a thing that a later thing on its tile ended,
// and each building kept the floors that it ended. Version 5 stores only the
// ends of the erases, and works out the other ends (shownDays). The plan
// shows the same things on the same days after the change.

type TRecord = Record<string, unknown>;

type TThing = IPlannedBuilding | TFarmItem;

// dateDestroyed is the end day that the floor had before the building.
interface IEndedFloor {
  dateDestroyed?: number;
  dateInstalled: number;
  x: number;
  y: number;
}

export function isRecord(value: unknown): value is TRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIndex(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isOptionalNumber(value: unknown) {
  return value === undefined || typeof value === "number";
}

// The same checks as the read of the file, so that the things that the read
// takes out do not end other things here.
function isPlantedCell(cell: TRecord): cell is TRecord & TPlantedItem {
  if (
    typeof cell.datePlanted !== "number" ||
    !isOptionalNumber(cell.dateDestroyed)
  ) {
    return false;
  }

  return cell.type === "crop"
    ? typeof cell.cropId === "string" && Object.hasOwn(crops, cell.cropId)
    : cell.type === "tree" &&
        typeof cell.treeId === "string" &&
        Object.hasOwn(trees, cell.treeId);
}

function isEquipmentCell(cell: TRecord): cell is TRecord & IInstalledEquipment {
  return (
    typeof cell.equipmentId === "string" &&
    isItem(cell.equipmentId) &&
    typeof cell.skin === "string" &&
    hasSkin(cell.equipmentId, cell.skin) &&
    isOptionalNumber(cell.dateDestroyed) &&
    typeof cell.dateInstalled === "number" &&
    cell.type === "equipment"
  );
}

function isBuilding(value: unknown): value is TRecord & IPlannedBuilding {
  return (
    isRecord(value) &&
    typeof value.buildingId === "string" &&
    isGroundBuilding(value.buildingId) &&
    isOptionalNumber(value.dateDestroyed) &&
    typeof value.datePlaced === "number" &&
    (value.starter === undefined ||
      (value.starter === true && value.datePlaced === 0)) &&
    isIndex(value.x) &&
    isIndex(value.y)
  );
}

function forEachRawCell(
  items: unknown,
  callback: (value: unknown, x: string, y: string) => void,
) {
  Object.entries(isRecord(items) ? items : {}).forEach(([y, row]) => {
    Object.entries(isRecord(row) ? row : {}).forEach(([x, cells]) => {
      const values: readonly unknown[] = Array.isArray(cells) ? cells : [];

      values.forEach((value) => {
        callback(value, x, y);
      });
    });
  });
}

function readCells<T extends TFarmItem>(
  items: unknown,
  isCell: (cell: TRecord) => cell is TRecord & T,
) {
  const cells: T[] = [];

  forEachRawCell(items, (value, x, y) => {
    if (
      isRecord(value) &&
      isIndex(value.x) &&
      value.x === Number(x) &&
      isIndex(value.y) &&
      value.y === Number(y) &&
      isCell(value)
    ) {
      cells.push(value);
    }
  });

  return cells;
}

function byTile<T extends TFarmItem>(cells: readonly T[]) {
  const farmItems: IFarmItems<T[]> = {};

  cells.forEach((cell) => {
    farmItems[cell.y] = {
      ...farmItems[cell.y],
      [cell.x]: [...(farmItems[cell.y]?.[cell.x] ?? []), cell],
    };
  });

  return farmItems;
}

function getStartDay(thing: TThing) {
  if ("buildingId" in thing) {
    return thing.datePlaced;
  }

  return thing.type === "equipment" ? thing.dateInstalled : thing.datePlanted;
}

function hasNoDays(thing: TThing) {
  return (
    thing.dateDestroyed !== undefined &&
    thing.dateDestroyed <= getStartDay(thing)
  );
}

function withEnd<T extends TThing>(thing: T, dateDestroyed?: number) {
  const { dateDestroyed: _end, ...rest } = thing;

  return dateDestroyed === undefined ? rest : { ...rest, dateDestroyed };
}

// The floor was on its tile on the order day, so it started on or before that
// day and ended after it.
function toEndedFloor(
  value: unknown,
  datePlaced: number,
): IEndedFloor | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const { dateDestroyed, dateInstalled, x, y } = value;

  return typeof dateInstalled === "number" &&
    dateInstalled <= datePlaced &&
    (dateDestroyed === undefined ||
      (typeof dateDestroyed === "number" && dateDestroyed > datePlaced)) &&
    isIndex(x) &&
    isIndex(y)
    ? { dateDestroyed, dateInstalled, x, y }
    : undefined;
}

function readEndedFloors(building: TRecord & IPlannedBuilding) {
  const entries: readonly unknown[] = Array.isArray(building.endedFloors)
    ? building.endedFloors
    : [];

  return entries.flatMap((entry) => {
    const endedFloor = toEndedFloor(entry, building.datePlaced);

    return endedFloor === undefined ? [] : [endedFloor];
  });
}

function isEndedBy(
  floor: IInstalledEquipment,
  endedFloor: IEndedFloor,
  building: IPlannedBuilding,
) {
  return (
    floor.x === endedFloor.x &&
    floor.y === endedFloor.y &&
    isFloorItem(floor.equipmentId) &&
    floor.dateInstalled === endedFloor.dateInstalled &&
    floor.dateDestroyed === building.datePlaced &&
    !keepsFloorAt(building, floor)
  );
}

// Each floor gets back the end that it had before the building, and the
// building ends it on the order day.
function restoreEndedFloors(
  buildings: readonly (TRecord & IPlannedBuilding)[],
  equipmentCells: readonly IInstalledEquipment[],
) {
  const restored = new Map<IInstalledEquipment, IInstalledEquipment>();

  buildings.forEach((building) => {
    readEndedFloors(building).forEach((endedFloor) => {
      const floor = equipmentCells.find(
        (cell) => !restored.has(cell) && isEndedBy(cell, endedFloor, building),
      );

      if (floor !== undefined) {
        restored.set(floor, withEnd(floor, endedFloor.dateDestroyed));
      }
    });
  });

  return restored;
}

function rewriteTile(
  cells: readonly unknown[],
  dropped: ReadonlySet<unknown>,
  replaced: ReadonlyMap<unknown, unknown>,
) {
  return cells
    .filter((value) => !dropped.has(value))
    .map((value) => replaced.get(value) ?? value);
}

function rewriteCells(
  items: unknown,
  dropped: ReadonlySet<unknown>,
  replaced: ReadonlyMap<unknown, unknown>,
) {
  if (!isRecord(items)) {
    return items;
  }

  return Object.fromEntries(
    Object.entries(items).map(([y, row]) => [
      y,
      isRecord(row)
        ? Object.fromEntries(
            Object.entries(row).map(([x, cells]) => [
              x,
              Array.isArray(cells)
                ? rewriteTile(cells, dropped, replaced)
                : cells,
            ]),
          )
        : row,
    ]),
  );
}

// A crop with no end shows until its natural end, so its end goes only when
// the crop shows on the same days without it. A file of version 4 is from
// before the tappers, so no tapper cut (tapperCuts) ends its things, and its
// cuts need no farm map, which the file does not have.
function isCutEnd(cuts: IBuildingCuts, cell: TFarmItem) {
  const end = cell.dateDestroyed;
  const { lastDay } = getFarmItemDays({ ...cell, dateDestroyed: undefined });

  return (
    end !== undefined &&
    getCut(cuts, cell) === end &&
    (lastDay === undefined || lastDay >= end - 1)
  );
}

function withoutEndedFloors(value: unknown) {
  if (!isRecord(value)) {
    return value;
  }

  const { endedFloors: _endedFloors, ...building } = value;

  return building;
}

// The things with no days go before the ends are worked out, because a thing
// on the plan ends the things before it on its tile, also when it never
// shows. A floor that a building ended on its own first day gets its end back
// first, because the building still ends it on that day.
export function migrateToV5(file: TRecord): TRecord {
  const plantedCells = readCells<TPlantedItem>(file.crops, isPlantedCell);
  const equipmentCells = readCells<IInstalledEquipment>(
    file.equipment,
    isEquipmentCell,
  );
  const rawBuildings: readonly unknown[] = Array.isArray(file.buildings)
    ? file.buildings
    : [];
  const goodBuildings = rawBuildings.filter(isBuilding);
  const buildings = goodBuildings.filter((building) => !hasNoDays(building));
  const restored = restoreEndedFloors(buildings, equipmentCells);
  const working = new Map<TFarmItem, TFarmItem>([
    ...plantedCells.map((cell): [TFarmItem, TFarmItem] => [cell, cell]),
    ...equipmentCells.map((cell): [TFarmItem, TFarmItem] => [
      cell,
      restored.get(cell) ?? cell,
    ]),
  ]);
  const keptCrops = plantedCells.filter((cell) => !hasNoDays(cell));
  const keptEquipment = equipmentCells
    .map((cell) => restored.get(cell) ?? cell)
    .filter((cell) => !hasNoDays(cell));
  const cuts = findBuildingCuts(
    findItemCuts(byTile(keptCrops), byTile(keptEquipment)),
    buildings,
  );
  const dropped: ReadonlySet<unknown> = new Set([
    ...goodBuildings.filter(hasNoDays),
    ...[...working]
      .filter(([, cell]) => hasNoDays(cell))
      .map(([stored]) => stored),
  ]);
  const replaced = new Map<unknown, unknown>();

  working.forEach((cell, stored) => {
    const shown =
      !hasNoDays(cell) && isCutEnd(cuts, cell) ? withEnd(cell) : cell;

    if (shown !== stored) {
      replaced.set(stored, shown);
    }
  });

  return {
    ...file,
    buildings: Array.isArray(file.buildings)
      ? rawBuildings
          .filter((value) => !dropped.has(value))
          .map(withoutEndedFloors)
      : file.buildings,
    crops: rewriteCells(file.crops, dropped, replaced),
    equipment: rewriteCells(file.equipment, dropped, replaced),
    version: 5,
  };
}
