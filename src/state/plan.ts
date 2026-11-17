import { items } from "../data/game/items.json";
import { toPlanBush } from "../helpers/bushes";
import { farmIds, type TFarmId } from "../helpers/farmMapLoader";
import { farmTypes } from "../helpers/farmTypes";
import { getDefaultSkin } from "../helpers/items";
import {
  type IFarmData,
  type IFarmRead,
  readFarmData,
  toFarmFile,
} from "./farmData";
import { isRecord } from "./valueChecks";

export interface IPlan extends IFarmData {
  id: string;
  name: string;
}

export interface IPlanSummary {
  farm: TFarmId;
  id: string;
  name: string;
}

export type TPlanInfo = Omit<
  IPlan,
  | "buildings"
  | "crops"
  | "date"
  | "equipment"
  | "greenhouseRepair"
  | "houseColorPaints"
  | "houseUpgrades"
  | "petBowlPaints"
>;

export const maxPlanNameLength = 48;

export interface IFarmPlans {
  farm: TFarmId;
  plans: IPlanSummary[];
}

// crypto.randomUUID needs a secure context, and the dev server is opened over
// the local network with plain http.
export function makePlanId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export const noFarmStart: IFarmStart = { buildings: [], items: [] };

// The bushes, the trees and the grass of the farm map, which a new plan gets
// as things of the plan.
export type TFarmPlants = Pick<IFarmMap, "bushes" | "grass" | "trees">;

export const noFarmPlants: TFarmPlants = { bushes: [], grass: [], trees: [] };

// The things that a new game puts on the farm.
export type TNewFarm = TFarmPlants & Pick<IFarmMap, "start">;

function toStarterBuilding({
  building,
  x,
  y,
}: IFarmStartBuilding): IPlannedBuilding {
  return { buildingId: building, datePlaced: 0, starter: true, x, y };
}

function toStarterItem({
  item,
  skin,
  x,
  y,
}: IFarmStartItem): IInstalledEquipment {
  return { dateInstalled: 0, equipmentId: item, skin, type: "equipment", x, y };
}

function toMapTree({ treeId, x, y, young }: IFarmTree): IPlantedTree {
  const plantedTree: IPlantedTree = {
    datePlanted: 0,
    treeId,
    type: "tree",
    x,
    y,
  };

  return young === true ? plantedTree : { ...plantedTree, startsGrown: true };
}

const toMapBush = (bush: IFarmBush) => toPlanBush(bush);

const grassStarters = new Map<TGrassType, string>();

Object.entries(items).forEach(([equipmentId, { kind, skinOrder, skins }]) => {
  const grass = kind === "grass" ? skins[skinOrder[0]]?.grass : undefined;

  if (grass !== undefined) {
    grassStarters.set(grass, equipmentId);
  }
});

// The grass of the map is full grass, as the grass of a starter is.
function toMapGrass({ grass, x, y }: IFarmGrass): IInstalledEquipment[] {
  const equipmentId = grassStarters.get(grass);

  return equipmentId === undefined
    ? []
    : [
        {
          dateInstalled: 0,
          equipmentId,
          skin: getDefaultSkin(equipmentId),
          type: "equipment",
          x,
          y,
        },
      ];
}

function byTile<T extends TFarmItem>(farmItems: readonly T[]) {
  const tiles: IFarmItems<T[]> = {};

  farmItems.forEach((farmItem) => {
    const { x, y } = farmItem;
    const row = (tiles[y] ??= {});

    row[x] = [...(row[x] ?? []), farmItem];
  });

  return tiles;
}

// The game puts the start and the plants of the map on the farm before the
// first day, so they are on the plan from day 0, as the starter buildings.
export function newFarmData(
  farm: TFarmId,
  start: IFarmStart = noFarmStart,
  { bushes, grass, trees }: TFarmPlants = noFarmPlants,
): IFarmData {
  return {
    buildings: start.buildings.map(toStarterBuilding),
    crops: byTile<TPlantedItem>([
      ...bushes.map(toMapBush),
      ...trees.map(toMapTree),
    ]),
    date: 0,
    equipment: byTile([
      ...start.items.map(toStarterItem),
      ...grass.flatMap(toMapGrass),
    ]),
    farm,
    houseUpgrades: [],
    petBowlPaints: [],
  };
}

export function newFarmDataFrom(farm: TFarmId, newFarm: TNewFarm) {
  return newFarmData(farm, newFarm.start, newFarm);
}

export function toPlanSummary({ farm, id, name }: IPlanSummary): IPlanSummary {
  return { farm, id, name };
}

export function defaultPlanName(
  farm: TFarmId,
  plans: readonly Pick<IPlanSummary, "name">[],
) {
  const farmName = farmTypes[farm].name;
  const names = new Set(plans.map(({ name }) => name));
  let number = 2;

  if (!names.has(farmName)) {
    return farmName;
  }

  while (names.has(`${farmName} ${number}`)) {
    number += 1;
  }

  return `${farmName} ${number}`;
}

export function planFileName({ name }: Pick<IPlan, "name">) {
  return `${name}.layout.json`;
}

export function planNameFromFileName(fileName: string, farm: TFarmId) {
  const name = fileName.replace(/(?:\.layout)?\.json$/iu, "").trim();

  return name === "" ? farmTypes[farm].name : name;
}

export function toStoredPlan(plan: IPlan) {
  return { ...toFarmFile(plan), id: plan.id, name: plan.name };
}

type TPlanRead = Omit<IFarmRead<IPlan>, "data"> & { plan: IPlan };

export function readStoredPlan(value: unknown): TPlanRead | undefined {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string"
  ) {
    return undefined;
  }

  const result = readFarmData(value);

  if (result === undefined) {
    return undefined;
  }

  const { data, ...read } = result;

  return { ...read, plan: { ...data, id: value.id, name: value.name } };
}

async function readJsonFile(file: File) {
  try {
    const data: unknown = JSON.parse(await file.text());

    return data;
  } catch (error) {
    console.error("The plan file is not valid JSON.", error);
    return undefined;
  }
}

export async function readPlanFile(file: File) {
  const result = readFarmData(await readJsonFile(file));

  if (result === undefined) {
    console.error(
      "The plan file does not have a farm type, buildings, crops, a date and equipment, or its version is not known.",
    );
  }

  return result;
}

export function groupPlansByFarm(plans: readonly IPlanSummary[]) {
  return farmIds
    .map((farm): IFarmPlans => ({
      farm,
      plans: plans.filter((plan) => plan.farm === farm),
    }))
    .filter((group) => group.plans.length > 0);
}
