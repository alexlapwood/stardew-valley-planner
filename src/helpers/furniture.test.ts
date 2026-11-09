import { items } from "../data/game/items.json";
import {
  getBottomRow,
  getEquipmentOn,
  getFarmItemsOn,
  getFarmItemTiles,
  isFurnitureItem,
  isRugItem,
} from "./furniture";

function installed(
  equipmentId: string,
  x: number,
  y: number,
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin: items[equipmentId].skinOrder[0],
    type: "equipment",
    x,
    y,
  };
}

// The Modern Dining Table is 5 tiles wide and 2 tiles high, the Oak Table 2
// by 2, and the Oak Chair 1 by 1.
const diningTable = installed("modern_dining_table", 10, 20);
const oakTable = installed("oak_table", 30, 40);
const chair = installed("oak_chair", 12, 21);

describe("getFarmItemTiles", () => {
  it("gives each tile of the box of a piece of furniture, from its top-left tile", () => {
    expect(getFarmItemTiles(oakTable)).toEqual([
      { x: 30, y: 40 },
      { x: 31, y: 40 },
      { x: 30, y: 41 },
      { x: 31, y: 41 },
    ]);
    expect(getFarmItemTiles(diningTable)).toHaveLength(10);
  });

  it("gives only its own tile for a crop, a tree, an item and a 1 by 1 piece", () => {
    const parsnip: IPlantedCrop = {
      cropId: "parsnip",
      datePlanted: 0,
      type: "crop",
      x: 3,
      y: 4,
    };
    expect(getFarmItemTiles(parsnip)).toEqual([{ x: 3, y: 4 }]);
    expect(getFarmItemTiles(installed("keg", 5, 6))).toEqual([{ x: 5, y: 6 }]);
    expect(getFarmItemTiles(chair)).toEqual([{ x: 12, y: 21 }]);
  });
});

describe("getBottomRow", () => {
  it("is the last row of the box", () => {
    expect(getBottomRow(diningTable)).toBe(21);
    expect(getBottomRow(chair)).toBe(21);
  });
});

describe("getEquipmentOn", () => {
  const currentEquipment: IFarmEquipment = {
    20: { 10: [diningTable] },
    21: { 12: [chair] },
  };

  it("finds a piece from the far corner of its box", () => {
    expect(getEquipmentOn(currentEquipment, { x: 14, y: 21 })).toEqual([
      diningTable,
    ]);
  });

  it("finds each thing whose box has the tile", () => {
    expect(getEquipmentOn(currentEquipment, { x: 12, y: 21 })).toEqual([
      chair,
      diningTable,
    ]);
  });

  it("finds nothing next to the box", () => {
    expect(
      [
        { x: 15, y: 21 },
        { x: 9, y: 20 },
        { x: 10, y: 22 },
        { x: 10, y: 19 },
      ].flatMap((tile) => getEquipmentOn(currentEquipment, tile)),
    ).toEqual([]);
  });

  it("gives the crops of the tile first, and then the things of the box", () => {
    const parsnip: IPlantedCrop = {
      cropId: "parsnip",
      datePlanted: 0,
      type: "crop",
      x: 11,
      y: 21,
    };

    expect(
      getFarmItemsOn(
        { currentCrops: { 21: { 11: [parsnip] } }, currentEquipment },
        { x: 11, y: 21 },
      ),
    ).toEqual([parsnip, diningTable]);
  });
});

describe("isRugItem", () => {
  it("is true only for the furniture that the player walks over", () => {
    expect(Object.keys(items).filter(isRugItem).toSorted()).toEqual([
      "aluminum_can",
      "blue_bottle",
      "green_bottle",
      "messy_shirt",
      "messy_shorts",
      "six_pack_rings",
      "spilled_beverage",
      "wrapper",
    ]);
    expect(isRugItem("torch")).toBe(false);
    expect(isFurnitureItem("wrapper")).toBe(true);
    expect(isFurnitureItem("keg")).toBe(false);
  });
});
