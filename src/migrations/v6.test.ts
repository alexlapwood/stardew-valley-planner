import { migratePlanFile } from ".";
import { items } from "../data/game/items.json";
import { readFarmData } from "../state/farmData";
import { migrateToV5 } from "./v5";
import { migrateToV6 } from "./v6";

const chest: IInstalledEquipment = {
  dateDestroyed: 10,
  dateInstalled: 0,
  equipmentId: "chest",
  skin: "chest",
  type: "equipment",
  x: 3,
  y: 3,
};

function fileOf(version: number, thing = chest) {
  return {
    buildings: [],
    crops: {},
    cutBushes: [],
    date: 12,
    equipment: { 3: { 3: [thing] } },
    farm: "standard",
    houseUpgrades: [],
    id: "abc",
    name: "Home",
    petBowlPaints: [],
    version,
  };
}

const readTile = (things: IInstalledEquipment[]) =>
  readFarmData({ ...fileOf(6), equipment: { 3: { 3: things } } })?.data
    .equipment;

describe("the version 6 step", () => {
  it("makes a version 5 file a version 6 file, and keeps all its other fields as they are", () => {
    expect(migratePlanFile(fileOf(5))).toEqual(fileOf(6));
    expect(migrateToV6(fileOf(5))).toEqual(fileOf(6));
  });

  it("makes a version 4 file a version 6 file, through version 5", () => {
    const file = fileOf(4);

    expect(migratePlanFile(file)).toEqual(migrateToV6(migrateToV5(file)));
    expect(migratePlanFile(file)).toMatchObject({ version: 6 });
  });

  it("reads a version 5 file as the same farm as the version 6 file", () => {
    expect(readFarmData(fileOf(5))).toEqual(readFarmData(fileOf(6)));
    expect(readFarmData(fileOf(5))?.badItems).toEqual([]);
  });

  it("keeps the turn of a mannequin and the hat on it in a version 6 file, and drops a turn that the mannequin does not have", () => {
    const mannequin: IInstalledEquipment = {
      dateInstalled: 0,
      equipmentId: "mannequin_f",
      skin: "mannequin_f",
      turn: 3,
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
    const { turn: _turn, ...front } = mannequin;

    expect(readTile([mannequin, hat])).toEqual({ 3: { 3: [mannequin, hat] } });
    expect(readTile([{ ...mannequin, turn: 4 }])).toEqual({
      3: { 3: [front] },
    });
  });

  it("reads the chest of an older file with its old skin key as the plain chest, the first skin, and keeps a chest colour in a version 6 file", () => {
    const blueChest = { ...chest, skin: "blue_chest" };

    expect(readFarmData(fileOf(5))?.data.equipment).toEqual({
      3: { 3: [chest] },
    });
    expect(items.chest.skinOrder[0]).toBe(chest.skin);
    expect(items.chest.skins.chest?.sprite).toEqual([640, 0, 16, 32]);
    expect(readTile([blueChest])).toEqual({ 3: { 3: [blueChest] } });
  });

  it("keeps a crab pot on water and a crab pot in a table in a version 6 file", () => {
    const crabPot: IInstalledEquipment = {
      dateInstalled: 0,
      equipmentId: "crab_pot",
      skin: "crab_pot",
      type: "equipment",
      x: 3,
      y: 3,
    };
    const table = { ...crabPot, equipmentId: "oak_table", skin: "oak_table" };
    const held = { ...crabPot, dateInstalled: 2, slot: "held" as const };

    expect(readTile([crabPot])).toEqual({ 3: { 3: [crabPot] } });
    expect(readTile([table, held])).toEqual({ 3: { 3: [table, held] } });
  });

  it("reads the Text Sign of a version 5 file as an empty sign, and keeps the text of a Text Sign in a version 6 file", () => {
    const textSign: IInstalledEquipment = {
      dateInstalled: 0,
      equipmentId: "sign",
      skin: "text_sign",
      type: "equipment",
      x: 3,
      y: 3,
    };
    const written = { ...textSign, text: "Melons" };

    expect(readFarmData(fileOf(5, textSign))?.data.equipment).toEqual({
      3: { 3: [textSign] },
    });
    expect(readFarmData(fileOf(6, written))?.data.equipment).toEqual({
      3: { 3: [written] },
    });
  });
});
