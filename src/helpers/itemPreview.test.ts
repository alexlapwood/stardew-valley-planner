import { testFarmMap } from "../__mocks__/testFarmMap";
import type { IDragRegion } from "./dragPlacement";
import { describeEarlyEnds } from "./earlyEndReasons";
import {
  equipmentForRegion,
  installableEquipmentByTile,
} from "./equipmentPlacement";
import type { ICurrentItems } from "./itemPlacement";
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

const tilesOf = (things: readonly IFarmTile[] | undefined) =>
  (things ?? []).map(({ x, y }) => [x, y]);

const byTile = (a: IFarmTile, b: IFarmTile) => a.y - b.y || a.x - b.x;

describe("previewItems with a piece of furniture", () => {
  it("puts 1 piece down for a click, on the tile where the drag started, and shows each tile of its box as free", () => {
    const check = preview();

    expect(check?.placed).toEqual([table]);
    expect(check?.placedTiles).toEqual(boxTiles);
    expect(check?.refusedTiles).toEqual([]);
  });

  it("puts a piece on each step of its box from the tile where the drag started, and the last piece goes past the drag", () => {
    const check = preview({}, { x1: 14, x2: 10, y1: 21, y2: 20 });

    expect(check?.placed).toEqual([
      table,
      { ...table, x: 12 },
      { ...table, x: 14 },
    ]);
    expect(tilesOf(check?.placedTiles)).toContainEqual([15, 21]);
    expect(check?.gapTiles).toEqual([]);
    expect(check?.refusedTiles).toEqual([]);
  });

  it("grows each piece right and down from its tile, also in a drag to the left, and marks the tiles that no box covers as gap tiles", () => {
    const check = preview({}, { x1: 12, x2: 15, y1: 20, y2: 20 });

    expect(tilesOf(check?.placed)).toEqual([
      [15, 20],
      [13, 20],
    ]);
    expect(tilesOf(check?.placedTiles)).toContainEqual([16, 21]);
    expect(check?.gapTiles).toEqual([{ x: 12, y: 20 }]);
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

  it("steps by the turned box in a drag", () => {
    const check = previewOf(
      { ...longTable, turn: 1 },
      { x1: 13, x2: 10, y1: 27, y2: 20 },
    );

    expect(tilesOf(check?.placed)).toEqual([
      [10, 20],
      [12, 20],
      [10, 24],
      [12, 24],
    ]);
    expect(check?.gapTiles).toEqual([]);
  });
});

// The Sprinkler at x, 20 is there from day 0.
function plannedSprinkler(skin: string, x = 12): IFarmEquipment {
  return {
    20: {
      [x]: [
        {
          dateInstalled: 0,
          equipmentId: "sprinkler",
          skin,
          type: "equipment",
          x,
          y: 20,
        },
      ],
    },
  };
}

function previewOn(
  selectedItem: ISelectedItem,
  region: IDragRegion,
  { currentCrops = {}, currentEquipment = {} }: Partial<ICurrentItems> = {},
) {
  return previewItems({
    currentItems: { currentCrops, currentEquipment },
    date: 5,
    farmMap: testFarmMap,
    region,
    selectedItem,
  });
}

const sprinkler = (skin: string): ISelectedItem => ({
  id: "sprinkler",
  skin,
  type: "equipment",
});

const row20 = (x1: number, x2: number) => ({ x1, x2, y1: 20, y2: 20 });

describe("previewItems with a gap", () => {
  it("puts Sprinklers on the diagonal pattern from the press tile, and marks the other tiles of the drag as gap tiles, not red", () => {
    const check = previewOn(sprinkler("sprinkler"), {
      x1: 14,
      x2: 10,
      y1: 21,
      y2: 20,
    });

    expect(tilesOf(check?.placed)).toEqual([
      [10, 20],
      [13, 21],
    ]);
    expect(tilesOf(check?.gapTiles)).toEqual([
      [11, 20],
      [12, 20],
      [13, 20],
      [14, 20],
      [10, 21],
      [11, 21],
      [12, 21],
      [14, 21],
    ]);
    expect(check?.refusedTiles).toEqual([]);
  });

  it("shows only the blocked tile of the pattern as red, and starts the pattern again after it", () => {
    const check = previewOn(sprinkler("quality_sprinkler"), row20(18, 10), {
      currentCrops: { 20: { 13: [{ ...parsnipOn(5), x: 13, y: 20 }] } },
    });

    expect(tilesOf(check?.placed)).toEqual([
      [10, 20],
      [14, 20],
      [17, 20],
    ]);
    expect(tilesOf(check?.refusedTiles)).toEqual([[13, 20]]);
    expect(tilesOf(check?.gapTiles)).toEqual([
      [11, 20],
      [12, 20],
      [15, 20],
      [16, 20],
      [18, 20],
    ]);
  });

  it("puts the new Sprinklers on the pattern of the press tile that are 1.5 tiles or more from a Sprinkler of the plan with the same range", () => {
    const check = previewOn(sprinkler("quality_sprinkler"), row20(16, 10), {
      currentEquipment: plannedSprinkler("quality_sprinkler", 11),
    });

    expect(tilesOf(check?.placed)).toEqual([
      [10, 20],
      [13, 20],
      [16, 20],
    ]);
    expect(tilesOf(check?.gapTiles)).toEqual([
      [11, 20],
      [12, 20],
      [14, 20],
      [15, 20],
    ]);
    expect(check?.refusedTiles).toEqual([]);
  });

  it("keeps the new Sprinklers 1.5 tiles or more from a Sprinkler of the plan with the same range, on the pattern of the press tile, and marks the tile it keeps empty as a gap tile", () => {
    const check = previewOn(sprinkler("quality_sprinkler"), row20(16, 10), {
      currentEquipment: plannedSprinkler("quality_sprinkler"),
    });

    expect(tilesOf(check?.placed)).toEqual([
      [10, 20],
      [16, 20],
    ]);
    expect(tilesOf(check?.gapTiles)).toEqual([
      [11, 20],
      [12, 20],
      [13, 20],
      [14, 20],
      [15, 20],
    ]);
    expect(check?.refusedTiles).toEqual([]);
  });

  it("keeps no gap from a Sprinkler of the plan with another range, which only takes its own tile", () => {
    const check = previewOn(sprinkler("quality_sprinkler"), row20(16, 10), {
      currentEquipment: plannedSprinkler("iridium_sprinkler"),
    });

    expect(tilesOf(check?.placed)).toEqual([
      [10, 20],
      [13, 20],
      [16, 20],
    ]);
  });

  it("puts down the same things as the preview shows", () => {
    const request = {
      currentItems: {
        currentCrops: {},
        currentEquipment: plannedSprinkler("quality_sprinkler"),
      },
      date: 5,
      farmMap: testFarmMap,
    };
    const selectedItem = sprinkler("quality_sprinkler");
    const region = { x1: 20, x2: 10, y1: 26, y2: 20 };
    const putDown = Object.values(
      installableEquipmentByTile(
        equipmentForRegion(selectedItem, region, 5),
        request.currentItems,
        testFarmMap,
      ),
    ).flatMap((row) => Object.values(row).flat());
    const shown = previewItems({ ...request, region, selectedItem })?.placed;

    expect(putDown.length).toBeGreaterThan(4);
    expect(putDown.toSorted(byTile)).toEqual(shown?.toSorted(byTile));
  });

  it("marks the fruit tree tiles that the spacing skips as gap tiles, not red", () => {
    const check = previewOn({ id: "apple", type: "tree" }, row20(13, 10));

    expect(tilesOf(check?.placed)).toEqual([
      [10, 20],
      [13, 20],
    ]);
    expect(tilesOf(check?.gapTiles)).toEqual([
      [11, 20],
      [12, 20],
    ]);
    expect(check?.refusedTiles).toEqual([]);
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
    const kegs = previewOf(
      { id: "keg", type: "equipment" },
      { x1: 10, x2: 12, y1: 21, y2: 21 },
      { 21: { 11: [parsnipOn(5)] } },
    );

    expect(kegs?.refusedTiles).toEqual([farTile]);
    expect(
      Object.keys(getHandItems(kegs).equipment[21] ?? {}).map(Number),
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
