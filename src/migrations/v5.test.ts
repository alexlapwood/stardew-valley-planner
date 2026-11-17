import { migratePlanFile } from ".";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { getFarmItemDays } from "../helpers/farm";
import { getBuildingDays } from "../helpers/plannedBuildings";
import { getShownDays } from "../helpers/shownDays";
import {
  type IFarmData,
  readFarmData,
  toSavedFarmData,
} from "../state/farmData";
import { migrateToV5 } from "./v5";

function equipment(
  equipmentId: string,
  skin: string,
  x: number,
  y: number,
  dateInstalled: number,
  dateDestroyed?: number,
): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId,
    skin,
    type: "equipment",
    x,
    y,
    ...(dateDestroyed === undefined ? {} : { dateDestroyed }),
  };
}

const chest = (x: number, y: number, date: number, end?: number) =>
  equipment("chest", "chest", x, y, date, end);
const sprinkler = (x: number, y: number, date: number, end?: number) =>
  equipment("sprinkler", "iridium_sprinkler", x, y, date, end);
const woodFloor = (x: number, y: number, date: number, end?: number) =>
  equipment("flooring", "wood_floor", x, y, date, end);

function parsnip(
  x: number,
  y: number,
  datePlanted: number,
  dateDestroyed?: number,
): IPlantedCrop {
  return {
    cropId: "parsnip",
    datePlanted,
    type: "crop",
    x,
    y,
    ...(dateDestroyed === undefined ? {} : { dateDestroyed }),
  };
}

function byTile<T extends IFarmTile>(farmItems: readonly T[]) {
  const byRow: IFarmItems<T[]> = {};

  farmItems.forEach((farmItem) => {
    byRow[farmItem.y] = {
      ...byRow[farmItem.y],
      [farmItem.x]: [...(byRow[farmItem.y]?.[farmItem.x] ?? []), farmItem],
    };
  });

  return byRow;
}

function fileOf(
  {
    buildings = [],
    crops = [],
    equipment: installed = [],
  }: {
    buildings?: unknown[];
    crops?: TPlantedItem[];
    equipment?: IInstalledEquipment[];
  },
  version = 4,
) {
  return {
    buildings,
    crops: byTile(crops),
    date: 0,
    equipment: byTile(installed),
    farm: "standard",
    houseUpgrades: [],
    petBowlPaints: [],
    version,
  };
}

function readV4(file: ReturnType<typeof fileOf>) {
  const result = readFarmData(file);

  if (result === undefined) {
    throw new Error("The version 4 file was not read.");
  }

  return result;
}

function planOf({ buildings, crops, equipment: installed }: IFarmData) {
  return {
    currentBuildings: buildings,
    currentCrops: crops,
    currentEquipment: installed,
    farmMap: testFarmMap,
  };
}

const cellsOf = <T>(farmItems: IFarmItems<T[]>) =>
  Object.values(farmItems).flatMap((row) => Object.values(row).flat());

// The well at 10, 30 covers x 10-12 and y 30-32.
const well = { buildingId: "well", datePlaced: 10, x: 10, y: 30 };
const wellOnFloors = {
  ...well,
  endedFloors: [
    { dateInstalled: 0, x: 11, y: 31 },
    { dateDestroyed: 30, dateInstalled: 4, x: 12, y: 32 },
    { dateInstalled: 10, x: 10, y: 30 },
  ],
};

describe("migratePlanFile", () => {
  it("leaves a file of another version as it is", () => {
    const current = fileOf({ equipment: [chest(3, 3, 0, 10)] }, 6);
    const old = fileOf({}, 3);

    expect(migratePlanFile(current)).toBe(current);
    expect(migratePlanFile(old)).toBe(old);
    expect(migratePlanFile("plan")).toBe("plan");
  });

  it("makes a version 4 file a version 5 file, and keeps its other fields", () => {
    const file = { ...fileOf({}), date: 12, id: "abc", name: "Home" };

    expect(migrateToV5(file)).toEqual({ ...file, version: 5 });
  });
});

describe("the version 5 step", () => {
  it("takes out an end that a later thing on the tile makes, and keeps the other ends", () => {
    const { data } = readV4(
      fileOf({
        crops: [parsnip(5, 3, 0, 2)],
        equipment: [
          chest(3, 3, 0, 10),
          chest(3, 3, 10),
          chest(4, 3, 0, 5),
          sprinkler(5, 4, 1, 5),
          woodFloor(5, 4, 5),
          chest(5, 3, 2),
        ],
      }),
    );

    expect(data.equipment[3][3]).toEqual([chest(3, 3, 0), chest(3, 3, 10)]);
    expect(data.equipment[3][4]).toEqual([chest(4, 3, 0, 5)]);
    expect(data.equipment[4][5]).toEqual([
      sprinkler(5, 4, 1, 5),
      woodFloor(5, 4, 5),
    ]);
    expect(data.crops[3][5]).toEqual([parsnip(5, 3, 0)]);
  });

  it("keeps the end of a crop that would show for fewer days with no end", () => {
    const { data } = readV4(
      fileOf({
        buildings: [well],
        crops: [parsnip(11, 31, 0, 10)],
      }),
    );

    expect(data.crops[31][11]).toEqual([parsnip(11, 31, 0, 10)]);
  });

  it("gives each floor that a Well ended its old end back, and takes the floors off the Well", () => {
    const { badItems, data } = readV4(
      fileOf({
        buildings: [wellOnFloors],
        equipment: [
          woodFloor(11, 31, 0, 10),
          woodFloor(12, 32, 4, 10),
          woodFloor(10, 30, 10, 10),
          woodFloor(11, 30, 0, 10),
        ],
      }),
    );

    expect(badItems).toEqual([]);
    expect(data.buildings).toStrictEqual([well]);
    expect(cellsOf(data.equipment)).toEqual([
      woodFloor(10, 30, 10),
      woodFloor(11, 30, 0),
      woodFloor(11, 31, 0),
      woodFloor(12, 32, 4, 30),
    ]);
  });

  it("takes out the things with no days, and keeps the end of a thing that one of them ended", () => {
    const { data } = readV4(
      fileOf({
        buildings: [{ ...well, dateDestroyed: 10, x: 30 }],
        crops: [parsnip(4, 4, 6, 6)],
        equipment: [chest(3, 3, 0, 10), chest(3, 3, 10, 10)],
      }),
    );

    expect(data.buildings).toEqual([]);
    expect(data.crops).toEqual({ 4: { 4: [] } });
    expect(data.equipment).toEqual({ 3: { 3: [chest(3, 3, 0, 10)] } });
  });

  it("shows each thing on the same days as before", () => {
    const demolishedWell = { ...well, dateDestroyed: 40, x: 40 };
    const file = fileOf({
      buildings: [wellOnFloors, demolishedWell],
      crops: [parsnip(5, 3, 0, 2)],
      equipment: [
        woodFloor(11, 31, 0, 10),
        woodFloor(12, 32, 4, 10),
        woodFloor(10, 30, 10, 10),
        chest(3, 3, 0, 10),
        chest(3, 3, 10),
        sprinkler(5, 4, 1, 5),
        woodFloor(5, 4, 5),
        chest(5, 3, 2),
      ],
    });
    const before = [...cellsOf(file.crops), ...cellsOf(file.equipment)].map(
      getFarmItemDays,
    );
    const { data } = readV4(file);
    const plan = planOf(data);
    const after = [...cellsOf(data.crops), ...cellsOf(data.equipment)].map(
      (cell) => getShownDays(plan, cell),
    );

    expect(after).toEqual(before);
    expect(data.buildings.map((each) => getShownDays(plan, each))).toEqual([
      getBuildingDays(wellOnFloors),
      getBuildingDays(demolishedWell),
    ]);
  });

  it("leaves a bad cell for the read to report, and does not end other things at it", () => {
    const badChest = { ...chest(3, 3, 10), skin: "no_such_skin" };
    const file = fileOf({ equipment: [chest(3, 3, 0, 10)] });
    const { badItems, data } = readV4({
      ...file,
      equipment: { 3: { 3: [chest(3, 3, 0, 10), badChest] } },
    });

    expect(badItems).toEqual([{ path: "equipment[3][3][1]", value: badChest }]);
    expect(data.equipment).toEqual({ 3: { 3: [chest(3, 3, 0, 10)] } });
  });

  it("saves the plan that it reads with the version of the planner", () => {
    const { data } = readV4(fileOf({ equipment: [chest(3, 3, 0, 10)] }));

    expect(JSON.parse(toSavedFarmData(data))).toMatchObject({ version: 8 });
  });
});
