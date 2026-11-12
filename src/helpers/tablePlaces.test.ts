import { items } from "../data/game/items.json";
import {
  getHeldFurnitureBox,
  getHeldObjectPlace,
  getTable,
} from "./tablePlaces";

function thing(
  equipmentId: string,
  { x, y }: IFarmTile,
  dateInstalled: number,
): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId,
    skin: items[equipmentId].skinOrder[0],
    type: "equipment",
    x,
    y,
  };
}

const tableTile = { x: 10, y: 20 };

describe("the places of a thing in a table", () => {
  const shadow = getTable(thing("oak_table", tableTile, 0))?.heldShadow;

  it.each([
    ["a 1 by 1 table", "oak_end_table", { x: 160, y: 307 }, { x: 162, y: 317 }],
    ["a 2 by 2 table", "oak_table", { x: 168, y: 315 }, { x: 170, y: 325 }],
    [
      "a tea table, low",
      "oak_tea_table",
      { x: 168, y: 328 },
      { x: 170, y: 338 },
    ],
  ])(
    "draws an object on %s from the centre of its box, on the shadow, at whole pixels",
    (_, tableId, object, shadowOffset) => {
      expect(getHeldObjectPlace(thing(tableId, tableTile, 0))).toEqual({
        object,
        shadow: { offset: shadowOffset, sprite: shadow },
      });
    },
  );

  it("draws a 1 by 1 piece in a box 20 pixels above the centre of the table, or 12 on a tea table", () => {
    expect(getHeldFurnitureBox(thing("oak_end_table", tableTile, 0))).toEqual({
      x: 160,
      y: 308,
    });
    expect(getHeldFurnitureBox(thing("oak_tea_table", tableTile, 0))).toEqual({
      x: 168,
      y: 324,
    });
  });
});
