import { testFarmMap } from "../__mocks__/testFarmMap";
import type { IDragRegion } from "./dragPlacement";
import { describeEarlyEnds } from "./earlyEndReasons";
import { getHandItems, previewItems } from "./itemPreview";

const tableItem: ISelectedItem = {
  id: "oak_table",
  skin: "oak_table",
  type: "equipment",
};

// The Oak Table is 2 by 2, so the table at 10, 20 covers x 10-11 and y
// 20-21, with its far tile at 11, 21.
const table: IInstalledEquipment = {
  dateInstalled: 5,
  equipmentId: "oak_table",
  skin: "oak_table",
  type: "equipment",
  x: 10,
  y: 20,
};
const boxTiles = [
  { x: 10, y: 20 },
  { x: 11, y: 20 },
  { x: 10, y: 21 },
  { x: 11, y: 21 },
];
const farTile = { x: 11, y: 21 };

function parsnipOn(datePlanted: number): IPlantedCrop {
  return { cropId: "parsnip", datePlanted, type: "crop", ...farTile };
}

const onTableTile = { x1: 10, x2: 10, y1: 20, y2: 20 };

// x2, y2 is the tile where the drag started.
function preview(currentCrops: IFarmCrops = {}, region = onTableTile) {
  return previewItems({
    currentItems: { currentCrops, currentEquipment: {} },
    date: 5,
    farmMap: testFarmMap,
    region,
    selectedItem: tableItem,
  });
}

describe("previewItems with a piece of furniture", () => {
  it("puts 1 piece down, on the tile where the drag started, and shows each tile of its box as free", () => {
    const check = preview({}, { x1: 15, x2: 10, y1: 26, y2: 20 });

    expect(check?.placed).toEqual([table]);
    expect(check?.placedTiles).toEqual(boxTiles);
    expect(check?.refusedTiles).toEqual([]);
  });

  it("refuses the piece when 1 tile of its box does not take it, and shows the other tiles as free", () => {
    const check = preview({ 21: { 11: [parsnipOn(5)] } });

    expect(check?.placed).toEqual([]);
    expect(check?.refused).toEqual([table]);
    expect(check?.placedTiles).toEqual(boxTiles.slice(0, 3));
    expect(check?.refusedTiles).toEqual([farTile]);
  });

  it("gives the tile of a later thing that ends the piece (⏳), and the notice names it", () => {
    const later = parsnipOn(9);
    const check = preview({ 21: { 11: [later] } });

    expect(check?.placed).toEqual([table]);
    expect(check?.earlyEnds).toEqual([
      {
        cause: { day: 9, reason: "tile", thing: later, tile: farTile },
        tiles: [farTile],
      },
    ]);
    expect(
      describeEarlyEnds(check?.placed ?? [], check?.earlyEnds ?? [], 5).at(1),
    ).toEqual({ icon: "🌱", text: "A Parsnip is here" });
  });
});

function previewOf(
  selectedItem: ISelectedItem,
  region: IDragRegion,
  currentCrops: IFarmCrops = {},
) {
  return previewItems({
    currentItems: { currentCrops, currentEquipment: {} },
    date: 5,
    farmMap: testFarmMap,
    region,
    selectedItem,
  });
}

describe("previewItems with a turned piece of furniture", () => {
  // The Mahogany Dining Table is 2 by 4 in its side turn.
  const longTable: ISelectedItem = {
    id: "mahogany_dining_table",
    skin: "mahogany_dining_table",
    type: "equipment",
  };

  it("puts the piece down with its turn, and shows the tiles of its turned box", () => {
    const check = previewOf({ ...longTable, turn: 1 }, onTableTile);

    expect(check?.placed).toEqual([
      {
        dateInstalled: 5,
        equipmentId: "mahogany_dining_table",
        skin: "mahogany_dining_table",
        turn: 1,
        type: "equipment",
        x: 10,
        y: 20,
      },
    ]);
    expect(check?.placedTiles).toEqual([
      ...boxTiles,
      { x: 10, y: 22 },
      { x: 11, y: 22 },
      { x: 10, y: 23 },
      { x: 11, y: 23 },
    ]);
  });

  it("puts the front down with no turn", () => {
    [undefined, 0].forEach((turn) => {
      const [placed] =
        previewOf({ ...longTable, turn }, onTableTile)?.placed ?? [];

      expect(placed).toBeDefined();
      expect(placed).not.toHaveProperty("turn");
    });
  });
});

describe("getHandItems", () => {
  it("gives the piece in hand on its tile when all the tiles of its box are good", () => {
    expect(getHandItems(preview())).toEqual({
      crops: {},
      equipment: { 20: { 10: [table] } },
    });
  });

  it("gives the piece in hand when a later thing ends it (⏳), because an amber tile is not red", () => {
    expect(
      getHandItems(preview({ 21: { 11: [parsnipOn(9)] } })).equipment,
    ).toEqual({ 20: { 10: [table] } });
  });

  it("gives no piece when 1 tile of its box is red", () => {
    expect(getHandItems(preview({ 21: { 11: [parsnipOn(5)] } }))).toEqual({
      crops: {},
      equipment: {},
    });
  });

  it("gives each item of a drag that goes down, and none on the red tile", () => {
    const sprinklers = previewOf(
      { id: "sprinkler", type: "equipment" },
      { x1: 10, x2: 12, y1: 21, y2: 21 },
      { 21: { 11: [parsnipOn(5)] } },
    );

    expect(sprinklers?.refusedTiles).toEqual([farTile]);
    expect(
      Object.keys(getHandItems(sprinklers).equipment[21] ?? {}).map(Number),
    ).toEqual([10, 12]);
  });

  it("gives the seeds and the saplings in hand as crops, planted on the date", () => {
    const seeds = previewOf({ id: "parsnip", type: "crop" }, onTableTile);
    const saplings = previewOf({ id: "apple", type: "tree" }, onTableTile);

    expect(getHandItems(seeds)).toEqual({
      crops: { 20: { 10: seeds?.placed } },
      equipment: {},
    });
    expect(getHandItems(saplings).crops[20]?.[10]).toEqual([
      { datePlanted: 5, treeId: "apple", type: "tree", x: 10, y: 20 },
    ]);
  });
});
