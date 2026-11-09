import { items } from "../data/game/items.json";
import {
  getBottomRow,
  getBoxSize,
  getEquipmentOn,
  getFarmItemsOn,
  getFarmItemTiles,
  getFurnitureLook,
  getLookCount,
  isFurnitureItem,
  isRugItem,
  isStoredTurn,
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

function turnOf(equipmentId: string, turn: number) {
  const look = items[equipmentId].skins[equipmentId]?.turns?.[turn];

  if (look === undefined) {
    throw new Error(`${equipmentId} has no turn ${turn}.`);
  }

  return look;
}

// The Oak Bench is 2 by 1 at its front and 1 by 2 when it turns, with its
// last look flipped. The Mahogany Dining Table is 5 by 2 at its front and 2
// by 4 when it turns.
const sideBench = { ...installed("oak_bench", 30, 40), turn: 1 };
const longTable = { ...installed("mahogany_dining_table", 10, 20), turn: 1 };

describe("getLookCount", () => {
  it("gives the number of looks of a skin, and 1 for a skin that does not turn", () => {
    expect(getLookCount("oak_chair", "oak_chair")).toBe(4);
    expect(getLookCount("oak_bench", "oak_bench")).toBe(4);
    expect(getLookCount("mahogany_dining_table", "mahogany_dining_table")).toBe(
      2,
    );
    expect(getLookCount("oak_end_table", "oak_end_table")).toBe(2);
    expect(getLookCount("oak_table", "oak_table")).toBe(1);
    expect(getLookCount("keg", "keg")).toBe(1);
    expect(getLookCount("no_such_item", "no_such_item")).toBe(1);
  });
});

describe("isStoredTurn", () => {
  it("is true only for a look of the skin after the front", () => {
    expect(
      [1, 2, 3].every((turn) => isStoredTurn("oak_chair", "oak_chair", turn)),
    ).toBe(true);
    expect(
      [0, 4, -1, 1.5, "1", null, undefined].some((turn) =>
        isStoredTurn("oak_chair", "oak_chair", turn),
      ),
    ).toBe(false);
    expect(isStoredTurn("oak_table", "oak_table", 1)).toBe(false);
  });
});

describe("getFurnitureLook", () => {
  it("gives the box and the sprite of the turn, and if the look is flipped", () => {
    expect(getFurnitureLook(sideBench)).toEqual({
      flipped: false,
      size: { height: 2, width: 1 },
      sprite: turnOf("oak_bench", 1).sprite,
    });
    expect(getFurnitureLook({ ...sideBench, turn: 3 })).toEqual({
      flipped: true,
      size: { height: 2, width: 1 },
      sprite: turnOf("oak_bench", 1).sprite,
    });
  });

  it("gives the front for no turn and for a turn that the skin does not have", () => {
    const front = {
      flipped: false,
      size: { height: 1, width: 2 },
      sprite: items.oak_bench.skins.oak_bench?.sprite,
    };

    [undefined, 0, 4, 1.5].forEach((turn) => {
      expect(getFurnitureLook({ ...sideBench, turn })).toEqual(front);
    });
    expect(getBoxSize({ ...oakTable, turn: 1 })).toEqual({
      height: 2,
      width: 2,
    });
  });
});

describe("a turned piece", () => {
  it("has the tiles of its turned box, from its top-left tile", () => {
    expect(getFarmItemTiles(sideBench)).toEqual([
      { x: 30, y: 40 },
      { x: 30, y: 41 },
    ]);
    expect(getFarmItemTiles(longTable)).toEqual([
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 10, y: 21 },
      { x: 11, y: 21 },
      { x: 10, y: 22 },
      { x: 11, y: 22 },
      { x: 10, y: 23 },
      { x: 11, y: 23 },
    ]);
    expect(getBottomRow(sideBench)).toBe(41);
    expect(getBottomRow(longTable)).toBe(23);
  });

  it("is found from each tile of its turned box, also 3 rows down, and not from the tiles of its front box", () => {
    const currentEquipment: IFarmEquipment = { 20: { 10: [longTable] } };

    getFarmItemTiles(longTable).forEach((tile) => {
      expect(getEquipmentOn(currentEquipment, tile)).toEqual([longTable]);
    });
    expect(
      [
        { x: 12, y: 20 },
        { x: 14, y: 21 },
        { x: 10, y: 24 },
        { x: 9, y: 23 },
      ].flatMap((tile) => getEquipmentOn(currentEquipment, tile)),
    ).toEqual([]);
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
