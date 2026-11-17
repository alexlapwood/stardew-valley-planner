import { migratePlanFile } from ".";
import { readFarmData, toSavedFarmData } from "../state/farmData";
import { migrateToV8 } from "./v8";

const mannequin: IInstalledEquipment = {
  dateInstalled: 0,
  equipmentId: "mannequin_m",
  skin: "mannequin_m",
  type: "equipment",
  x: 3,
  y: 3,
};

const hat: IInstalledEquipment = {
  dateInstalled: 2,
  equipmentId: "cowboy_hat",
  skin: "cowboy_hat",
  slot: "hat",
  type: "equipment",
  x: 3,
  y: 3,
};

function fileOf(version: number, things = [mannequin, hat]) {
  return {
    buildings: [],
    crops: {},
    date: 12,
    equipment: { 3: { 3: things } },
    farm: "standard",
    houseUpgrades: [],
    id: "abc",
    name: "Home",
    petBowlPaints: [],
    version,
  };
}

describe("the version 8 step", () => {
  it("makes a version 7 file a version 8 file, and keeps all its other fields as they are", () => {
    expect(migratePlanFile(fileOf(7))).toEqual(fileOf(8));
    expect(migrateToV8(fileOf(7))).toEqual(fileOf(8));
  });

  it("reads a version 7 file as the same farm as the version 8 file, and saves it as version 8", () => {
    const read = readFarmData(fileOf(7));

    expect(read).toEqual(readFarmData(fileOf(8)));
    expect(read?.badItems).toEqual([]);
    expect(read?.data.equipment).toEqual({ 3: { 3: [mannequin, hat] } });
    expect(
      read === undefined ? undefined : JSON.parse(toSavedFarmData(read.data)),
    ).toMatchObject({ version: 8 });
  });

  it("leaves a version 6 file at version 6, for the load to give it the bushes of its farm map (v7)", () => {
    expect(migratePlanFile(fileOf(6))).toEqual(fileOf(6));
  });

  it("keeps a shirt, pants and boots on a mannequin in a version 8 file", () => {
    const clothes = [
      { ...hat, equipmentId: "shirt", skin: "shirt_1001", slot: "shirt" },
      {
        ...hat,
        equipmentId: "baggy_pants",
        skin: "baggy_pants",
        slot: "pants",
      },
      { ...hat, equipmentId: "work_boots", skin: "work_boots", slot: "boots" },
    ] as const;
    const things = [mannequin, ...clothes];

    expect(readFarmData(fileOf(8, things))?.data.equipment).toEqual({
      3: { 3: things },
    });
  });
});
