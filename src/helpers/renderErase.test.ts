import { testFarmMap } from "../__mocks__/testFarmMap";
import { getEraseMarks, type IErasePreview, previewErase } from "./renderErase";

const pickAxe: ISelectedItem = { id: "pick-axe", type: "tool" };

// The Oak Table at 30, 44 covers x 30-31 and y 44-45.
const table: IInstalledEquipment = {
  dateInstalled: 0,
  equipmentId: "oak_table",
  skin: "oak_table",
  type: "equipment",
  x: 30,
  y: 44,
};

describe("previewErase", () => {
  it("shows the whole box of a piece that goes, also out of the region", () => {
    const preview = previewErase(
      { currentCrops: {}, currentEquipment: { 44: { 30: [table] } } },
      testFarmMap,
      3,
      { x1: 31, x2: 32, y1: 45, y2: 45 },
      pickAxe,
    );

    expect(preview?.goneItems).toEqual([table]);
    expect(preview?.goneTiles).toEqual([
      { x: 30, y: 44 },
      { x: 31, y: 44 },
      { x: 30, y: 45 },
      { x: 31, y: 45 },
    ]);
    expect(preview?.emptyTiles).toEqual([{ x: 32, y: 45 }]);
  });

  it("shows the whole turned box of a turned piece that goes, from the far tile of that box", () => {
    // The Oak Bench at 30, 44 covers x 30 and y 44-45 in its side turn.
    const bench: IInstalledEquipment = {
      ...table,
      equipmentId: "oak_bench",
      skin: "oak_bench",
      turn: 3,
    };
    const preview = previewErase(
      { currentCrops: {}, currentEquipment: { 44: { 30: [bench] } } },
      testFarmMap,
      3,
      { x1: 30, x2: 31, y1: 45, y2: 45 },
      pickAxe,
    );

    expect(preview?.goneItems).toEqual([bench]);
    expect(preview?.goneTiles).toEqual([
      { x: 30, y: 44 },
      { x: 30, y: 45 },
    ]);
    expect(preview?.emptyTiles).toEqual([{ x: 31, y: 45 }]);
  });

  it("shows the tile of a 1 by 1 item that goes, and the empty tiles of the region", () => {
    const keg: IInstalledEquipment = {
      ...table,
      equipmentId: "keg",
      skin: "keg",
    };
    const preview = previewErase(
      { currentCrops: {}, currentEquipment: { 44: { 30: [keg] } } },
      testFarmMap,
      3,
      { x1: 31, x2: 30, y1: 44, y2: 44 },
      pickAxe,
    );

    expect(preview?.goneTiles).toEqual([{ x: 30, y: 44 }]);
    expect(preview?.emptyTiles).toEqual([{ x: 31, y: 44 }]);
  });

  it("shows the tiles of a rug and of a floor that go, with no red copy of their sprites, as they draw on the ground", () => {
    const preview = previewErase(
      {
        currentCrops: {},
        currentEquipment: {
          44: {
            30: [{ ...table, equipmentId: "wrapper", skin: "wrapper" }],
            31: [
              { ...table, equipmentId: "flooring", skin: "wood_floor", x: 31 },
            ],
          },
        },
      },
      testFarmMap,
      3,
      { x1: 30, x2: 31, y1: 44, y2: 44 },
      pickAxe,
    );

    expect(preview?.goneItems).toEqual([]);
    expect(preview?.goneTiles).toEqual([
      { x: 30, y: 44 },
      { x: 31, y: 44 },
    ]);
  });
});

describe("getEraseMarks", () => {
  const preview: IErasePreview = {
    backTiles: [{ x: 4, y: 2 }],
    emptyTiles: [{ x: 1, y: 1 }],
    goneItems: [table],
    goneTiles: [{ x: 2, y: 1 }],
    wholeTiles: [{ x: 3, y: 5 }],
  };

  it("puts all the tiles at the top: the grey tiles, then the green tiles of the bushes that come back, then the red tiles of the things that go and of the things that go as a whole", () => {
    expect(getEraseMarks(preview)).toEqual([
      { colour: "grey", depth: "top", tile: { x: 1, y: 1 } },
      { colour: "green", depth: "top", tile: { x: 4, y: 2 } },
      { colour: "red", depth: "top", tile: { x: 2, y: 1 } },
      { colour: "red", depth: "top", tile: { x: 3, y: 5 } },
    ]);
  });

  it("puts the red tile of a building that goes after the green tile of a bush that comes back on the same tile", () => {
    const marks = getEraseMarks({
      ...preview,
      backTiles: [{ x: 3, y: 5 }],
    }).filter(({ tile }) => tile.x === 3 && tile.y === 5);

    expect(marks.map(({ colour }) => colour)).toEqual(["green", "red"]);
  });
});
