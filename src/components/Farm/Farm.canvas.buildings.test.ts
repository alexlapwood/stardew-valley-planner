import {
  coop,
  cursorOn,
  drawPlanSprites,
  highlightOf,
  installed,
  isImageOf,
  makeScene,
  mapTileOf,
  scarecrow,
} from "../../__helpers__/farmCanvas";
import { buildings as buildingData } from "../../data/game/buildings.json";
import { atlasUrls } from "../../helpers/atlas";
import { checkBuildingToPlace } from "../../helpers/buildingPlacement";
import { eraseRed } from "../../helpers/silhouette";
import { pickAxe } from "./Farm.drag";
import type { IRegion } from "./Farm.region";

vi.mock("../../helpers/buildingPlacement", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../helpers/buildingPlacement")>();

  return {
    ...original,
    checkBuildingToPlace: vi.fn(original.checkBuildingToPlace),
  };
});

const coopTop = 576;

interface IBuildingDrawOptions {
  equipment?: IFarmEquipment;
  highlightedRegion?: IRegion;
  selectedItem?: ISelectedItem;
}

function drawWithBuildings(
  buildings: IPlannedBuilding[],
  date: number,
  {
    equipment = {},
    highlightedRegion,
    selectedItem,
  }: IBuildingDrawOptions = {},
) {
  const draws: string[] = [];
  const coopAlphas: number[] = [];

  drawPlanSprites({
    buildings,
    date,
    equipment,
    highlightedRegion,
    selectedItem,
  }).forEach(({ alpha, args: [, sy, , height, dx, dy], image }) => {
    if (isImageOf(image, atlasUrls.items)) {
      draws.push(`item row ${(dy + height) / 16 - 1}`);
    }

    if (isImageOf(image, atlasUrls.buildings) && sy === coopTop) {
      draws.push(`coop at ${dx},${dy}`);
      coopAlphas.push(alpha);
    }

    if (isImageOf(image, atlasUrls.buildings) && sy === 0) {
      draws.push(`shadow at ${dx},${dy}`);
    }

    const highlight = highlightOf(image);

    if (highlight !== undefined) {
      draws.push(`${highlight} tile`);
    }
  });

  return { coopAlphas, draws };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("drawPlan with planned buildings", () => {
  it("draws a planned building with its shadow from the date it goes down to the day before it is demolished", () => {
    const demolished = coop({ dateDestroyed: 9 });

    expect(
      [1, 2, 4, 5, 8, 9].map((date) => {
        const { draws } = drawWithBuildings([demolished], date);

        return [
          draws.includes("coop at 16,-48"),
          draws.includes("shadow at 16,64"),
        ];
      }),
    ).toEqual([
      [false, false],
      [true, true],
      [true, true],
      [true, true],
      [true, true],
      [false, false],
    ]);
  });

  it("draws the shadow of a planned building under its bottom row, before all sprites", () => {
    const { draws } = drawWithBuildings([coop()], 5);
    const shadows = draws.filter((draw) => draw.startsWith("shadow"));

    expect(shadows).toEqual(
      expect.arrayContaining([
        "shadow at 16,64",
        "shadow at 32,64",
        "shadow at 48,64",
        "shadow at 64,64",
        "shadow at 80,64",
        "shadow at 96,64",
      ]),
    );
    expect(draws.indexOf("coop at 16,-48")).toBeGreaterThan(
      draws.lastIndexOf("shadow at 96,64"),
    );
  });

  it("sorts a planned building by its bottom row, over the items of that row", () => {
    const { draws } = drawWithBuildings([coop()], 5, {
      equipment: {
        3: { 8: [scarecrow(8, 3)] },
        4: { 8: [scarecrow(8, 4)] },
      },
    });

    expect(
      draws.filter(
        (draw) => draw.startsWith("item") || draw.startsWith("coop"),
      ),
    ).toEqual(["item row 3", "coop at 16,-48", "item row 4"]);
  });

  it("fades a planned building while the cursor is on its roof, and not on its footprint", () => {
    expect(
      drawWithBuildings([coop()], 5, { highlightedRegion: cursorOn(3, 0) })
        .coopAlphas,
    ).toEqual([0.4]);
    expect(
      drawWithBuildings([coop()], 5, { highlightedRegion: cursorOn(3, 2) })
        .coopAlphas,
    ).toEqual([1]);
  });

  it("previews the selected building at the cursor only where it fits", () => {
    const selectedItem: ISelectedItem = { id: "coop", type: "building" };

    expect(
      drawWithBuildings([], 5, {
        highlightedRegion: cursorOn(1, 1),
        selectedItem,
      }).draws,
    ).toContain("coop at 16,-48");
    expect(
      drawWithBuildings([], 5, {
        equipment: { 2: { 2: [scarecrow(2, 2)] } },
        highlightedRegion: cursorOn(1, 1),
        selectedItem,
      }).draws,
    ).not.toContain("coop at 16,-48");
  });

  it("draws the tiles of the selected building at its depth, over the things behind it, green where the building fits and red where it does not", () => {
    const { draws } = drawWithBuildings([], 5, {
      equipment: { 2: { 2: [scarecrow(2, 2)] } },
      highlightedRegion: cursorOn(1, 1),
      selectedItem: { id: "coop", type: "building" },
    });
    const lastSprite = Math.max(
      draws.lastIndexOf("item row 2"),
      draws.findLastIndex((draw) => draw.startsWith("shadow")),
    );
    const tiles = draws.slice(lastSprite + 1);

    expect(tiles.filter((tile) => tile === "green tile")).toHaveLength(17);
    expect(tiles.filter((tile) => tile === "red tile")).toHaveLength(1);
  });

  it("checks the selected building 1 time for its sprite and its tiles", () => {
    vi.mocked(checkBuildingToPlace).mockClear();

    drawWithBuildings([], 5, {
      highlightedRegion: cursorOn(1, 1),
      selectedItem: { id: "coop", type: "building" },
    });

    expect(checkBuildingToPlace).toHaveBeenCalledOnce();
  });

  it("draws the red tiles of a building to erase over its sprite", () => {
    const { draws } = drawWithBuildings([coop()], 5, {
      highlightedRegion: cursorOn(3, 2),
      selectedItem: pickAxe,
    });
    const tiles = draws.slice(draws.indexOf("coop at 16,-48") + 1);

    expect(tiles).toEqual(Array.from({ length: 6 * 3 }, () => "red tile"));
  });
});

const cabinRect = buildingData.cabin.sprite.sprite.slice(0, 2).join(",");

// A highlight has only its place, and an item of the items atlas in the red
// of the erase is the item that goes.
function drawErase(
  buildings: IPlannedBuilding[],
  equipment: IFarmEquipment,
  highlightedRegion: IRegion,
) {
  return drawPlanSprites({
    buildings,
    date: 5,
    equipment,
    highlightedRegion,
    selectedItem: pickAxe,
  }).flatMap(({ args: [sx, sy, , height, dx, dy], image, recolour }) => {
    if (recolour === eraseRed && isImageOf(image, atlasUrls.items)) {
      return [`red item ${dx / 16},${(dy + height) / 16 - 1}`];
    }

    const highlight = highlightOf(image);

    if (highlight !== undefined) {
      return [`${highlight} ${dx / 16},${dy / 16}`];
    }

    if (isImageOf(image, atlasUrls.items)) {
      return ["item"];
    }

    if (isImageOf(image, atlasUrls.buildings)) {
      return [[sx, sy].join(",") === cabinRect ? "cabin" : "building"];
    }

    return [];
  });
}

const woodFloorOn = (x: number, y: number) =>
  installed("flooring", "wood_floor", x, y);

describe("drawPlan with an erase", () => {
  it("draws the item that goes on a floor red over its own sprite, at its row, and the grey and red tiles of the erase after all the sprites", () => {
    const draws = drawErase(
      [],
      {
        3: { 3: [woodFloorOn(3, 3), scarecrow(3, 3)], 5: [woodFloorOn(5, 3)] },
        4: { 3: [scarecrow(3, 4)] },
      },
      { x1: 3, x2: 5, y1: 3, y2: 3 },
    );

    expect(draws.filter((draw) => /^(red|grey|item)/u.test(draw))).toEqual([
      "item",
      "red item 3,3",
      "item",
      "grey 4,3",
      "red 3,3",
      "red 5,3",
    ]);
  });

  it("draws the item that goes on the open corner of a Cabin red over the Cabin, and its red tile over both, and not the Cabin tiles", () => {
    // The Cabin at 2, 2 takes items on its corner at 2, 4.
    const cabin: IPlannedBuilding = {
      buildingId: "cabin",
      datePlaced: 0,
      x: 2,
      y: 2,
    };
    const draws = drawErase(
      [cabin],
      { 4: { 2: [installed("sprinkler", "sprinkler", 2, 4)] } },
      cursorOn(2, 4),
    );

    expect(draws.filter((draw) => /^(red|grey) /u.test(draw))).toEqual([
      "red item 2,4",
      "red 2,4",
    ]);
    expect(draws.at(-1)).toBe("red 2,4");
    expect(draws.indexOf("red item 2,4")).toBeGreaterThan(
      draws.indexOf("cabin"),
    );
  });

  it("draws a rug that goes on the ground, as a floor, with only its red tile over all the map and no red copy of it", () => {
    const draws = drawErase(
      [],
      { 3: { 3: [installed("wrapper", "wrapper", 3, 3)] } },
      cursorOn(3, 3),
    );

    expect(draws.filter((draw) => /^(red|item)/u.test(draw))).toEqual([
      "item",
      "red 3,3",
    ]);
  });
});

// The map tiles have their pass and their place, and a highlight has only its
// place.
function drawPreview(
  selectedItem: ISelectedItem,
  highlightedRegion: IRegion,
  {
    crops = {},
    equipment = {},
  }: { crops?: IFarmCrops; equipment?: IFarmEquipment },
) {
  const scene = makeScene();

  return drawPlanSprites({
    crops,
    equipment,
    highlightedRegion,
    scene,
    selectedItem,
  }).flatMap((sprite) => {
    const tile = mapTileOf(scene, sprite);
    const highlight = highlightOf(sprite.image);

    if (tile !== undefined) {
      return [tile];
    }

    return highlight === undefined
      ? []
      : [`${highlight} ${sprite.args[4] / 16},${sprite.args[5] / 16}`];
  });
}

const sprinkler: ISelectedItem = { id: "sprinkler", type: "equipment" };

describe("drawPlan with the red and amber tiles of a placement", () => {
  it("draws a red tile over all the map, after the Front row of its tile and the AlwaysFront tiles", () => {
    const names = drawPreview(sprinkler, cursorOn(5, 3), {
      equipment: { 3: { 5: [scarecrow(5, 3)] } },
    });

    expect(names.slice(-3)).toEqual(["front 5,3", "above 0,0", "red 5,3"]);
  });

  it("draws an amber tile over all the map, after the AlwaysFront tiles", () => {
    const names = drawPreview(sprinkler, cursorOn(0, 0), {
      equipment: {
        0: { 0: [{ ...installed("chest", "chest", 0, 0), dateInstalled: 10 }] },
      },
    });

    expect(names.slice(-2)).toEqual(["above 0,0", "amber 0,0"]);
  });

  it("draws the amber tile of a floor in hand over all the map, and its green tile on the ground", () => {
    const laterParsnip: IPlantedCrop = {
      cropId: "parsnip",
      datePlanted: 10,
      type: "crop",
      x: 5,
      y: 3,
    };
    const woodFloor: ISelectedItem = {
      id: "flooring",
      skin: "wood_floor",
      type: "equipment",
    };
    const names = drawPreview(
      woodFloor,
      { x1: 4, x2: 5, y1: 3, y2: 3 },
      { crops: { 3: { 5: [laterParsnip] } } },
    );

    expect(names.indexOf("green 4,3")).toBeGreaterThanOrEqual(0);
    expect(names.indexOf("green 4,3")).toBeLessThan(names.indexOf("front 5,3"));
    expect(names.slice(-2)).toEqual(["above 0,0", "amber 5,3"]);
  });
});

describe("drawPlan with the tiles of an erase", () => {
  it("draws the red tile of a thing that goes over all the map, after the Front row of its tile and the AlwaysFront tiles", () => {
    const names = drawPreview(pickAxe, cursorOn(5, 3), {
      equipment: { 3: { 5: [scarecrow(5, 3)] } },
    });

    expect(names.slice(-3)).toEqual(["front 5,3", "above 0,0", "red 5,3"]);
  });

  it("draws the grey tile of an empty tile over all the map, before the red tiles", () => {
    const names = drawPreview(
      pickAxe,
      { x1: 4, x2: 5, y1: 3, y2: 3 },
      { equipment: { 3: { 5: [scarecrow(5, 3)] } } },
    );

    expect(names.slice(-4)).toEqual([
      "front 5,3",
      "above 0,0",
      "grey 4,3",
      "red 5,3",
    ]);
  });

  it("draws the red tile of a floor that goes over all the map, and not on the ground", () => {
    const names = drawPreview(pickAxe, cursorOn(5, 3), {
      equipment: { 3: { 5: [woodFloorOn(5, 3)] } },
    });

    expect(names.filter((name) => name === "red 5,3")).toHaveLength(1);
    expect(names.slice(-2)).toEqual(["above 0,0", "red 5,3"]);
  });
});
