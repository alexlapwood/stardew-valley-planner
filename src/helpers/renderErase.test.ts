import { planBush } from "../__helpers__/bushes";
import { testFarmMap } from "../__mocks__/testFarmMap";
import type { ICurrentItems } from "./itemPlacement";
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

// The medium bush covers 20, 40 and 21, 40.
const medium = planBush("medium", { x: 20, y: 40 }, { dateDestroyed: 10 });

function planWithErasedBush(datePlanted?: number): ICurrentItems {
  const parsnip: IPlantedCrop = {
    cropId: "parsnip",
    datePlanted: datePlanted ?? 0,
    type: "crop",
    x: 21,
    y: 40,
  };

  return {
    currentBuildings: [],
    currentCrops:
      datePlanted === undefined
        ? { 40: { 20: [medium] } }
        : { 40: { 20: [medium], 21: [parsnip] } },
    currentEquipment: {},
  };
}

describe("previewErase on a bush of the farm map", () => {
  const farmMap = testFarmMap;
  const bushTiles = [
    { x: 20, y: 40 },
    { x: 21, y: 40 },
  ];
  const onBush = { x1: 20, x2: 20, y1: 40, y2: 40 };

  const preview = (plan: ICurrentItems, date: number) =>
    previewErase(plan, farmMap, date, onBush, pickAxe);

  it("shows the whole bush red on a date that it shows, with a red copy of its sprite", () => {
    const shown = preview(planWithErasedBush(), 4);

    expect(shown?.goneTiles).toEqual(bushTiles);
    expect(shown?.goneItems).toEqual([medium]);
    expect(shown?.wholeTiles).toEqual([]);
  });

  it("shows a bush that the game cannot cut as tiles that the erase does not change", () => {
    const fixed = planBush("medium", medium, { destroyable: false });
    const shown = preview(
      { currentCrops: { 40: { 20: [fixed] } }, currentEquipment: {} },
      4,
    );

    expect(shown === undefined ? [] : getEraseMarks(shown)).toEqual([
      { colour: "grey", depth: "top", tile: { x: 20, y: 40 } },
    ]);
  });

  it.each([10, 15])(
    "shows the tiles of an erased bush grey on day %i, on or after its end, as the erase does not bring it back",
    (date) => {
      const shown = preview(planWithErasedBush(), date);

      expect(shown === undefined ? [] : getEraseMarks(shown)).toEqual([
        { colour: "grey", depth: "top", tile: { x: 20, y: 40 } },
      ]);
    },
  );

  it("shows the crop on the tile of an erased bush red, and the other tile of the bush grey", () => {
    const shown = previewErase(
      planWithErasedBush(10),
      farmMap,
      10,
      { ...onBush, x2: 21 },
      pickAxe,
    );

    expect(shown?.goneTiles).toEqual([{ x: 21, y: 40 }]);
    expect(shown?.emptyTiles).toEqual([{ x: 20, y: 40 }]);
    expect(shown?.wholeTiles).toEqual([]);
  });
});

describe("getEraseMarks", () => {
  const preview: IErasePreview = {
    emptyTiles: [{ x: 1, y: 1 }],
    endTiles: [{ x: 7, y: 2 }],
    goneItems: [table],
    goneTiles: [{ x: 2, y: 1 }],
    wholeTiles: [{ x: 3, y: 5 }],
  };

  it("puts all the tiles at the top: the grey tiles, then the red tiles of the things that go and of the things that go as a whole, then the amber tiles of the things that end (⏳)", () => {
    expect(getEraseMarks(preview)).toEqual([
      { colour: "grey", depth: "top", tile: { x: 1, y: 1 } },
      { colour: "red", depth: "top", tile: { x: 2, y: 1 } },
      { colour: "red", depth: "top", tile: { x: 3, y: 5 } },
      { colour: "amber", depth: "top", tile: { x: 7, y: 2 } },
    ]);
  });
});

const treeOn = (
  treeId: string,
  { x, y }: IFarmTile,
  datePlanted: number,
): IPlantedTree => ({ datePlanted, treeId, type: "tree", x, y });

describe("previewErase on a full-grown wild tree that lets a tree grow which keeps the tree of a tapper small", () => {
  // The oak at 8, 20 keeps the maple at 9, 21 small, so the oak at 10, 20
  // grows on day 5, and takes the tapper of day 12. The erase of the first
  // oak on day 3 lets the maple grow, which keeps the other oak small.
  const tappedTile = { x: 10, y: 20 };
  const tapper: IInstalledEquipment = {
    ...table,
    dateInstalled: 12,
    equipmentId: "tapper",
    skin: "tapper",
    slot: "tapper",
    ...tappedTile,
  };
  const plan: ICurrentItems = {
    currentBuildings: [],
    currentCrops: {
      20: {
        8: [treeOn("oak_tree", { x: 8, y: 20 }, 0)],
        10: [treeOn("oak_tree", tappedTile, 5)],
      },
      21: { 9: [treeOn("maple_tree", { x: 9, y: 21 }, 2)] },
    },
    currentEquipment: { 20: { 10: [tapper] } },
  };

  it("gives the tile of the tapper in the region, where the oak is not yet, as an amber end tile and not as a grey empty tile", () => {
    const preview = previewErase(
      plan,
      testFarmMap,
      3,
      { x1: 8, x2: 10, y1: 20, y2: 20 },
      pickAxe,
    );

    expect(preview === undefined ? [] : getEraseMarks(preview)).toEqual([
      { colour: "grey", depth: "top", tile: { x: 9, y: 20 } },
      { colour: "red", depth: "top", tile: { x: 8, y: 20 } },
      { colour: "amber", depth: "top", tile: tappedTile },
    ]);
  });
});
