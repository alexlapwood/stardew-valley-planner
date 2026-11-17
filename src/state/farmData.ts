import { isFarmId, type TFarmId } from "../helpers/farmMapLoader";
import { migratePlanFile } from "../migrations";
import { type IBushCut, readBushCuts } from "../migrations/v7";
import { keepGoodBuildings } from "./buildingData";
import { keepGoodCells } from "./cellData";
import { readHouseColorPaints } from "./colorPaintData";
import { cleanEquipmentCell, isEquipmentCell } from "./equipmentData";
import { readGreenhouseRepair, readHouseUpgrades } from "./fixedBuildingsData";
import { readPetBowlPaints } from "./paintData";
import { isPlantedCell } from "./plantedData";
import { isRecord } from "./valueChecks";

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

export const farmDataVersion = 8;

// migratePlanFile has no farm map, so it stops at version 6, and the load of
// the plan makes the version 6 bush layer into things of the plan.
const bushLayerVersion = 6;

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
