import { makeTestFarmMapFile } from "../__mocks__/testFarmMap";
import { drawCallsOf } from "../__mocks__/testSprites";
import { decodeFarmMap } from "./farmMap";
import {
  drawFrontRow,
  drawPass,
  getFrontRows,
  getPassesNextChange,
  getTileSource,
  type TMapPass,
} from "./renderFarmMap";
import { createSpriteList, tickSprites } from "./sprites";

const sheetA = document.createElement("canvas");
sheetA.id = "sheet-a";
const sheetB = document.createElement("canvas");
sheetB.id = "sheet-b";

function makeScene(layers: IFarmLayerData[]): IFarmScene {
  const file = makeTestFarmMapFile(3, 2);
  file.farm.tilesheets = [
    {
      columns: 2,
      firstGid: 9,
      id: "b",
      images: { spring: "b" },
      rows: 2,
      seasonal: false,
      tileHeight: 16,
      tileWidth: 16,
    },
    {
      columns: 4,
      firstGid: 1,
      id: "a",
      images: { spring: "a" },
      rows: 2,
      seasonal: false,
      tileHeight: 16,
      tileWidth: 16,
    },
  ];
  file.farm.animations = [
    { frames: [2, 10], gid: 13, interval: 100 },
    { frames: [3, 4], gid: 14, interval: 300 },
    { frames: [5], gid: 15, interval: 50 },
  ];
  file.farm.layers = layers;

  return {
    map: decodeFarmMap("small", file),
    season: "spring",
    sheets: [sheetA, sheetB],
  };
}

const allLayers: IFarmLayerData[] = [
  { group: "Back", id: "Back", tiles: [1, 1, 1, 1, 1, 1] },
  { group: "Buildings", id: "Buildings", tiles: [-1, 6, -4] },
  { group: "Front", id: "Front", tiles: [-5, 13] },
  { group: "AlwaysFront", id: "AlwaysFront2", tiles: [-3, 11, -2] },
];

function tileDraw(
  image: CanvasImageSource,
  sx: number,
  sy: number,
  x: number,
  y: number,
) {
  return [image, sx, sy, 16, 16, x * 16, y * 16, 16, 16];
}

function drawsOfPass(scene: IFarmScene, pass: TMapPass, time?: number) {
  const { list, target } = createSpriteList("map");

  drawPass(target, scene, pass, time);

  return drawCallsOf(list);
}

function drawsOfFrontRow(scene: IFarmScene, row: number, time?: number) {
  const { list, target } = createSpriteList("plan");

  drawFrontRow(target, scene, row, time);

  return drawCallsOf(list);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getTileSource", () => {
  const { map } = makeScene(allLayers);

  it.each([
    ["the first tilesheet", 6, { sheet: 0, sx: 16, sy: 16 }],
    ["a later tilesheet", 11, { sheet: 1, sx: 0, sy: 16 }],
  ])("finds a tile in %s by its gid", (_, gid, source) => {
    expect(getTileSource(map, gid, 0)).toEqual({
      ...source,
      height: 16,
      width: 16,
    });
  });

  it.each([
    [0, { sheet: 0, sx: 16, sy: 0 }],
    [150, { sheet: 1, sx: 16, sy: 0 }],
    [250, { sheet: 0, sx: 16, sy: 0 }],
  ])("finds the frame of an animated tile at %d ms", (time, source) => {
    expect(getTileSource(map, 13, time)).toMatchObject(source);
  });

  it("finds nothing for a gid with no tilesheet or animation", () => {
    expect(getTileSource(map, 99, 0)).toBeUndefined();
  });
});

describe("drawPass", () => {
  it("adds the tiles of Back, Buildings, Front and AlwaysFront, each pass by itself, from the tilesheets of the scene", () => {
    const scene = makeScene(allLayers);

    expect(drawsOfPass(scene, "back")).toEqual([
      tileDraw(sheetA, 0, 0, 0, 0),
      tileDraw(sheetA, 0, 0, 1, 0),
      tileDraw(sheetA, 0, 0, 2, 0),
      tileDraw(sheetA, 0, 0, 0, 1),
      tileDraw(sheetA, 0, 0, 1, 1),
      tileDraw(sheetA, 0, 0, 2, 1),
    ]);
    expect(drawsOfPass(scene, "buildings")).toEqual([
      tileDraw(sheetA, 16, 16, 1, 0),
    ]);
    expect(drawsOfPass(scene, "front")).toEqual([
      tileDraw(sheetA, 16, 0, 2, 1),
    ]);
    expect(drawsOfPass(scene, "above")).toEqual([
      tileDraw(sheetB, 0, 16, 0, 1),
    ]);
  });

  it("adds every layer of the pass in order, cell by cell, with the frame of each animated tile at the time", () => {
    const scene = makeScene([
      { group: "Back", id: "Back", tiles: [1, 1, 1, 1, 1, 1] },
      { group: "Back", id: "Back2", tiles: [-1, 13, -1, 14, -2] },
      { group: "Buildings", id: "Buildings", tiles: [-1, 6, -4] },
    ]);
    const back = [0, 1, 2, 3, 4, 5].map((cell) =>
      tileDraw(sheetA, 0, 0, cell % 3, Math.floor(cell / 3)),
    );

    expect(drawsOfPass(scene, "back")).toEqual([
      ...back,
      tileDraw(sheetA, 16, 0, 1, 0),
      tileDraw(sheetA, 32, 0, 0, 1),
    ]);
    expect(drawsOfPass(scene, "back", 100)).toEqual([
      ...back,
      tileDraw(sheetB, 16, 0, 1, 0),
      tileDraw(sheetA, 32, 0, 0, 1),
    ]);
    expect(drawsOfPass(scene, "back", 300)).toEqual([
      ...back,
      tileDraw(sheetB, 16, 0, 1, 0),
      tileDraw(sheetA, 48, 0, 0, 1),
    ]);
  });

  it("warns 1 time for each map about the tiles that it cannot add", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const layers = [{ group: "Back", id: "Back", tiles: [99, -1, 1, -3] }];
    const scene = makeScene(layers);

    expect(drawsOfPass(scene, "back")).toEqual([tileDraw(sheetA, 0, 0, 2, 0)]);

    drawsOfPass(scene, "back", 100);

    expect(warn).toHaveBeenCalledExactlyOnceWith(
      "The small farm map has tiles with no tilesheet or animation.",
      [99],
    );

    drawsOfPass(makeScene(layers), "back");

    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe("drawFrontRow", () => {
  it("adds only the Front tiles of its row, layer by layer, at their own place", () => {
    const scene = makeScene([
      { group: "Front", id: "Front", tiles: [4, -2, 1, -1, 2] },
      { group: "Front", id: "Front2", tiles: [-4, 3, -1] },
      { group: "AlwaysFront", id: "AlwaysFront", tiles: [-3, 5, -2] },
    ]);

    expect(drawsOfFrontRow(scene, 1)).toEqual([
      tileDraw(sheetA, 0, 0, 0, 1),
      tileDraw(sheetA, 16, 0, 2, 1),
      tileDraw(sheetA, 32, 0, 1, 1),
    ]);
    expect(drawsOfFrontRow(scene, 0)).toEqual([tileDraw(sheetA, 48, 0, 0, 0)]);
  });

  it("adds the frame of an animated Front tile at the time", () => {
    const scene = makeScene(allLayers);

    expect(drawsOfFrontRow(scene, 1)).toEqual([tileDraw(sheetA, 16, 0, 2, 1)]);
    expect(drawsOfFrontRow(scene, 1, 150)).toEqual([
      tileDraw(sheetB, 16, 0, 2, 1),
    ]);
  });
});

describe("the animated tiles", () => {
  const scene = makeScene([
    { group: "Back", id: "Back", tiles: [1, 1, 1, 1, 1, 1] },
    { group: "Back", id: "Back2", tiles: [-1, 13, -1, 14, -2] },
    { group: "Front", id: "Front", tiles: [-5, 13] },
  ]);

  it("makes each animated tile a moving part of its own, on the clock of the list, which a tick moves to the frame of the time", () => {
    const { list, target } = createSpriteList("map");

    drawPass(target, scene, "back", 0);

    expect(list.moving).toMatchObject([
      { clock: "map", count: 1, start: 6 },
      { clock: "map", count: 1, start: 7 },
    ]);
    expect(tickSprites(list, 100)).toEqual([list.moving[0]]);
    expect(drawCallsOf(list)).toEqual(drawsOfPass(scene, "back", 100));
    expect(tickSprites(list, 300)).toEqual([list.moving[1]]);
    expect(drawCallsOf(list)).toEqual(drawsOfPass(scene, "back", 300));
  });

  it("adds the frame at 0 ms and no part with no time", () => {
    const { list, target } = createSpriteList("plan");

    drawFrontRow(target, scene, 1);

    expect(list.moving).toEqual([]);
    expect(drawCallsOf(list)).toEqual([tileDraw(sheetA, 16, 0, 2, 1)]);
  });

  it("makes a still tile no part", () => {
    const { list, target } = createSpriteList("map");

    drawPass(target, makeScene(allLayers), "buildings", 0);

    expect(list.moving).toEqual([]);
  });
});

describe("getPassesNextChange", () => {
  const { map } = makeScene([
    { group: "Back", id: "Back", tiles: [13, -5] },
    { group: "Buildings", id: "Buildings", tiles: [-1, 6, -4] },
    { group: "Front", id: "Front", tiles: [-5, 14] },
    { group: "AlwaysFront", id: "AlwaysFront", tiles: [15, -5] },
  ]);

  it.each<[string, TMapPass[], number, number]>([
    ["an animation", ["front"], 0, 300],
    ["an animation, from inside a frame", ["back"], 150, 200],
    ["an animation, from the start of a frame", ["back"], 200, 300],
    ["the earliest of two animations", ["front", "back"], 0, 100],
    ["a pass with no animated tiles", ["buildings"], 0, Infinity],
    ["a pass with a one-frame animation", ["above"], 0, Infinity],
  ])("finds the next frame change of %s", (_, passes, time, next) => {
    expect(getPassesNextChange(map, passes)(time)).toBe(next);
  });
});

describe("getFrontRows", () => {
  it("finds the rows that have Front tiles", () => {
    expect(getFrontRows(makeScene(allLayers).map)).toEqual([1]);
  });
});
