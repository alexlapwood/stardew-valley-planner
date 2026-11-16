import { sameItemImages } from "../__helpers__/itemImages";
import { makeTestFarmMapFile } from "../__mocks__/testFarmMap";
import { thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import {
  getCrabPotOverlayDraws,
  getCrabPotOverlayNextChange,
  getCrabPotOverlayTiles,
} from "./crabPotOverlay";
import { decodeFarmMap, parseFarmMap } from "./farmMap";
import { getItemDraws } from "./renderItems";
import { renderSortedDraws } from "./renderSorted";

const width = 6;
const height = 6;

// 1 cell of the layer for each tile, -1 for a tile with none.
function layerOf(
  id: string,
  gids: Partial<Record<string, number>>,
): IFarmLayerData {
  return {
    group: "Buildings",
    id,
    tiles: Array.from(
      { length: width * height },
      (_, cell) => gids[`${cell % width},${Math.floor(cell / width)}`] ?? -1,
    ),
  };
}

// A pond in x 1-4 and y 1-3, with land around it. The Buildings layer has a
// rock in the pond at 3, 2, the top of the bank on the water at 2, 3, and the
// bank at y 4, which moves at 4, 4. Another layer of the Buildings group has a
// tile at 1, 2. The offsets are those of SV › Objects.CrabPot.updateOffset.
const bank = 7;
const bankTop = 5;
const movingBank = 20;
const rock = 9;

const crabPotOffsets: IFarmTileOffset[] = [
  { offset: [8, 8], x: 1, y: 1 },
  { offset: [0, 8], x: 2, y: 1 },
  { offset: [0, 8], x: 3, y: 1 },
  { offset: [-8, 8], x: 4, y: 1 },
  { offset: [8, 0], x: 1, y: 2 },
  { offset: [-8, 0], x: 4, y: 2 },
  { offset: [8, -21], x: 1, y: 3 },
  { offset: [0, -10.5], x: 2, y: 3 },
  { offset: [0, -10.5], x: 3, y: 3 },
  { offset: [-8, -21], x: 4, y: 3 },
];

function makePondMap(layers = true) {
  const file = makeTestFarmMapFile(width, height);
  const { farm } = file;

  farm.animations = [{ frames: [bank, 8], gid: movingBank, interval: 500 }];
  farm.layers = layers
    ? [
        layerOf("Buildings", {
          "1,4": bank,
          "2,3": bankTop,
          "2,4": bank,
          "3,2": rock,
          "3,4": bank,
          "4,4": movingBank,
        }),
        layerOf("Buildings2", { "1,2": 11 }),
      ]
    : [];
  farm.rules.planes = [
    ["000000", "044440", "044440", "044440", "000000", "000000"],
    Array.from({ length: height }, () => "0".repeat(width)),
  ];
  farm.tilesheets = [
    {
      columns: 4,
      firstGid: 1,
      id: "sheet",
      images: { spring: "sheet" },
      rows: 4,
      seasonal: false,
      tileHeight: 16,
      tileWidth: 16,
    },
  ];
  farm.water.crabPotOffsets = crabPotOffsets;

  return decodeFarmMap("pond", file);
}

const pondMap = makePondMap();

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

const coveredBy = (...pots: IFarmTile[]) =>
  getCrabPotOverlayTiles(pondMap, pots).map(tileKey);

describe("getCrabPotOverlayTiles (SV › Objects.CrabPot.getOverlayTiles)", () => {
  it.each([
    ["the tile below a pot", { x: 2, y: 2 }, ["2,3"]],
    [
      "the own tile of a pot that moves up from the land below, and the tile below",
      { x: 2, y: 3 },
      ["2,3", "2,4"],
    ],
    ["the tile below a pot with no tile of its own", { x: 3, y: 3 }, ["3,4"]],
    [
      "the tiles below and below-right of a pot that moves right",
      { x: 1, y: 3 },
      ["1,4", "2,4"],
    ],
    [
      "the tiles below and below-left of a pot that moves left",
      { x: 4, y: 3 },
      ["4,4", "3,4"],
    ],
  ])("draws again %s", (_, pot, tiles) => {
    expect(coveredBy(pot)).toEqual(tiles);
  });

  it.each([
    ["with water below it", { x: 3, y: 1 }],
    ["of another layer of the Buildings group", { x: 1, y: 1 }],
    ["with no tile", { x: 2, y: 1 }],
    ["off the map", { x: 2, y: height - 1 }],
  ])("does not draw again a tile %s", (_, pot) => {
    expect(coveredBy(pot)).toEqual([]);
  });

  it("draws a tile 1 time for all the pots that cover it, with its gid", () => {
    expect(
      getCrabPotOverlayTiles(pondMap, [
        { x: 1, y: 3 },
        { x: 2, y: 3 },
        { x: 2, y: 2 },
      ]),
    ).toEqual([
      { gid: bank, x: 1, y: 4 },
      { gid: bank, x: 2, y: 4 },
      { gid: bankTop, x: 2, y: 3 },
    ]);
  });

  it("draws no tile on a map with no Buildings layer", () => {
    expect(
      getCrabPotOverlayTiles(makePondMap(false), [{ x: 2, y: 3 }]),
    ).toEqual([]);
  });
});

const [standardFile] = Object.values(
  import.meta.glob<unknown>("../../public/data/game/farms/standard.json", {
    eager: true,
    import: "default",
  }),
);

// The pond of the standard farm is at x 70-75 and y 28-33, and the river at
// the bottom left.
describe("the crab pots of the standard farm", () => {
  const map = parseFarmMap("standard", standardFile);
  const buildings = map.layers.find(({ id }) => id === "Buildings");

  it.each([
    ["the bank below a pot in the pond", { x: 72, y: 32 }, ["72,33"]],
    [
      "the bank on the tile of a pot that moves up from it",
      { x: 72, y: 33 },
      ["72,33"],
    ],
    [
      "the bank below and below-right of a pot that moves right in the river",
      { x: 34, y: 55 },
      ["34,56", "35,56"],
    ],
    ["no tile for a pot in open water", { x: 72, y: 30 }, []],
  ])("draws again %s", (_, pot, keys) => {
    const tiles = getCrabPotOverlayTiles(map, [pot]);

    expect(tiles.map(tileKey)).toEqual(keys);
    expect(tiles.map(({ gid }) => gid)).toEqual(
      tiles.map(({ x, y }) => buildings?.gids[y * map.width + x]),
    );
  });
});

const sheet = document.createElement("canvas");
const scene: IFarmScene = { map: pondMap, season: "spring", sheets: [sheet] };
const potAt = (x: number, y: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("crab_pot", { x, y }, 0, more);

// Each call has whether it draws from the sheet, the source rect and the
// place of the tile.
function overlayOf(equipment: IFarmEquipment, time?: number) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;
  const draws = getCrabPotOverlayDraws(context, scene, equipment, {
    date: 1,
    time,
  });

  draws.forEach(({ draw }) => {
    draw();
  });

  return {
    calls: drawImage.mock.calls.map(([image, ...args]) => [
      image === sheet,
      ...args,
    ]),
    draws,
  };
}

describe("getCrabPotOverlayDraws", () => {
  // SV › Game1.DrawWorld draws the tile 1 pixel of the world up from the
  // top line of its row, which is ¼ of a pixel.
  it("draws each covered tile of the shown pots on the ground at its place, and sorts it ¼ pixel up from the top line of its row", () => {
    const { calls, draws } = overlayOf({
      3: { 2: [potAt(2, 3)], 3: [potAt(3, 3, { dateInstalled: 2 })] },
    });

    expect(draws.map(({ depth, layer }) => ({ depth, layer }))).toEqual([
      { depth: 3 * 16 - 0.25, layer: "front" },
      { depth: 4 * 16 - 0.25, layer: "front" },
    ]);
    expect(calls).toEqual([
      [true, 0, 16, 16, 16, 32, 48, 16, 16],
      [true, 32, 16, 16, 16, 32, 64, 16, 16],
    ]);
  });

  it("covers no tile for a crab pot in a holder", () => {
    expect(
      overlayOf({ 3: { 2: [potAt(2, 3, { slot: "held" })] } }).draws,
    ).toEqual([]);
  });

  it("draws a moving tile with the frame of the time, and the first frame with no time", () => {
    const pot = { 3: { 4: [potAt(4, 3)] } };
    const frameOf = (time?: number) =>
      overlayOf(pot, time).calls.find(([, , , , , dx]) => dx === 64);

    expect(frameOf(600)).toEqual([true, 48, 16, 16, 16, 64, 64, 16, 16]);
    expect(frameOf()).toEqual([true, 32, 16, 16, 16, 64, 64, 16, 16]);
  });

  it("goes over the pots that it covers and under the things of its own row", () => {
    const itemsImage = {} as CanvasImageSource;
    const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
    const context = { drawImage } as unknown as CanvasRenderingContext2D;
    const equipment = {
      2: { 2: [potAt(2, 2)] },
      3: { 2: [potAt(2, 3)] },
      4: { 0: [thing("keg", { x: 0, y: 4 }, 0)] },
    };
    const potSprite = items.crab_pot.skins.crab_pot?.sprite;

    renderSortedDraws([
      ...getItemDraws(
        context,
        sameItemImages(itemsImage),
        equipment,
        1,
        () => ({ matureDate: undefined, stageDates: [] }),
        undefined,
        { time: 0, water: { farm: pondMap.water, image: sheet } },
      ),
      ...getCrabPotOverlayDraws(context, scene, equipment, { date: 1 }),
    ]);

    expect(
      drawImage.mock.calls.map(([image, sx, sy, , , dx, dy]) => {
        if (image === sheet) {
          return `bank ${dx / 16},${dy / 16}`;
        }

        return sx === potSprite?.[0] && sy === potSprite[1] ? "pot" : "keg";
      }),
    ).toEqual(["pot", "pot", "bank 2,3", "bank 2,4", "keg"]);
  });
});

describe("getCrabPotOverlayNextChange", () => {
  it("changes at the next frame of a moving tile that a pot covers", () => {
    expect(getCrabPotOverlayNextChange(pondMap, [{ x: 4, y: 3 }])(600)).toBe(
      1000,
    );
  });

  it("does not change with no moving tile, or with no pot", () => {
    expect(getCrabPotOverlayNextChange(pondMap, [{ x: 2, y: 3 }])(600)).toBe(
      Infinity,
    );
    expect(getCrabPotOverlayNextChange(pondMap, [])(0)).toBe(Infinity);
  });
});
