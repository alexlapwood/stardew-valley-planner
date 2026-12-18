import {
  cursorOn,
  drawPlanSprites,
  highlightOf,
  isImageOf,
  rectKey,
  scarecrow,
} from "../../__helpers__/farmCanvas";
import { makeTestFarmMapFile } from "../../__mocks__/testFarmMap";
import { buildings as buildingData } from "../../data/game/buildings.json";
import { atlasUrls } from "../../helpers/atlas";
import { decodeFarmMap } from "../../helpers/farmMap";
import { waterImageUrl } from "../../helpers/water";
import type { IRegion } from "./Farm.region";

// The default buildings are far from the hut, so each tile of its area is
// open ground.
function makeOpenScene(): IFarmScene {
  const file = makeTestFarmMapFile(40, 40);
  file.farm.spots = {
    farmhouse: { height: 5, width: 9, x: 30, y: 33 },
    greenhouse: { height: 6, width: 7, x: 30, y: 20 },
    petBowl: { height: 2, width: 2, x: 36, y: 2 },
    shippingBin: { height: 1, width: 2, x: 36, y: 10 },
  };

  return {
    map: decodeFarmMap("open", file),
    season: "spring",
    sheets: [document.createElement("canvas")],
  };
}

interface IAreaDrawOptions {
  equipment?: IFarmEquipment;
  highlightedRegion?: IRegion;
  selectedItem?: ISelectedItem;
}

// The areas draw in 1 run on the ground, under all the sprites. The tiles of
// a building in hand draw at its depth, after the pet bowl of row 3, so they
// are not in that run.
function drawAreas(
  buildings: IPlannedBuilding[],
  date: number,
  { equipment = {}, highlightedRegion, selectedItem }: IAreaDrawOptions = {},
) {
  const highlights = drawPlanSprites({
    buildings,
    date,
    equipment,
    highlightedRegion,
    scene: makeOpenScene(),
    selectedItem,
  }).map(({ args, image }) => ({
    colour: highlightOf(image),
    tile: `${args[4] / 16},${args[5] / 16}`,
  }));
  const start = highlights.findIndex(({ colour }) => colour !== undefined);
  const end = highlights.findIndex(
    ({ colour }, index) => index > start && colour === undefined,
  );
  const colours = new Map<string, string[]>();

  highlights
    .slice(start, end === -1 ? undefined : end)
    .forEach(({ colour, tile }) => {
      if (colour !== undefined) {
        colours.set(tile, [...(colours.get(tile) ?? []), colour]);
      }
    });

  return colours;
}

const tilesIn = (colours: Map<string, string[]>, colour: string) =>
  [...colours].filter(([, drawn]) => drawn.includes(colour));

const scarecrowAt = (x: number, y: number): IFarmEquipment => ({
  [y]: { [x]: [scarecrow(x, y)] },
});

// The hut covers x 8-10 and y 8-9, so its area is x 1-17 and y 1-17.
describe("drawPlan with the Junimo Hut and scarecrow areas", () => {
  const hut: IPlannedBuilding = {
    buildingId: "junimo_hut",
    dateDestroyed: 9,
    datePlaced: 3,
    x: 8,
    y: 8,
  };

  it("draws the Junimo Hut area green from the date the hut goes down to the day before it is demolished", () => {
    expect(
      [2, 3, 8, 9].map(
        (date) => tilesIn(drawAreas([hut], date), "green").length,
      ),
    ).toEqual([0, 17 * 17 - 3 * 2, 17 * 17 - 3 * 2, 0]);

    const colours = drawAreas([hut], 3);

    expect(colours.get("1,1")).toEqual(["green"]);
    expect(colours.get("17,17")).toEqual(["green"]);
    expect(colours.get("18,17")).toBeUndefined();
    expect(colours.get("9,9")).toBeUndefined();
  });

  it("draws the scarecrow area yellow", () => {
    const colours = drawAreas([], 3, { equipment: scarecrowAt(20, 9) });

    expect(colours.get("20,9")).toEqual(["yellow"]);
    expect(colours.get("16,9")).toEqual(["yellow"]);
    expect(tilesIn(colours, "green")).toEqual([]);
  });

  it("draws 1 lime tile on each tile in both areas", () => {
    const colours = drawAreas([hut], 3, { equipment: scarecrowAt(20, 9) });

    expect(colours.get("20,9")).toEqual(["yellow"]);
    expect(colours.get("16,9")).toEqual(["lime"]);
    expect(colours.get("5,9")).toEqual(["green"]);
    expect([...colours.values()].every((drawn) => drawn.length === 1)).toBe(
      true,
    );
  });

  it("draws the area of a Junimo Hut in hand where it can go, and not where it cannot", () => {
    const selectedItem: ISelectedItem = { id: "junimo_hut", type: "building" };
    const free = drawAreas([], 3, {
      highlightedRegion: cursorOn(8, 8),
      selectedItem,
    });
    const onGreenhouse = drawAreas([], 3, {
      highlightedRegion: cursorOn(30, 20),
      selectedItem,
    });

    expect(tilesIn(free, "green")).toHaveLength(17 * 17 - 3 * 2);
    expect(free.get("9,9")).toBeUndefined();
    expect(tilesIn(onGreenhouse, "green")).toEqual([]);
  });
});

function getFishPond() {
  const { fishPond } = buildingData.fish_pond;

  if (fishPond === undefined) {
    throw new Error("The fish pond in buildings.json has no pieces");
  }

  return fishPond;
}

const fishPond = getFishPond();

const animatedPieceNames = new Map<string, string>([
  ...(buildingData.mill.sprite.animation?.frames ?? []).map(
    (frame, index): [string, string] => [rectKey(frame), `mill ${index}`],
  ),
  [rectKey(fishPond.floor.sprite), "floor"],
  ...(fishPond.edge.animation?.frames ?? []).map(
    (frame, index): [string, string] => [rectKey(frame), `edge ${index}`],
  ),
  ...fishPond.nettings.map(({ sprite }, style): [string, string] => [
    rectKey(sprite),
    `netting ${style}`,
  ]),
]);

interface IAnimatedDrawOptions extends IAreaDrawOptions {
  time?: number;
}

// The water is the 16 px tiles of the farm water strip, times the spring tint
// of the test farm, whose alpha is 127.
const waterAlpha = 127 / 255;

function drawAnimated(
  buildings: IPlannedBuilding[],
  {
    equipment = {},
    highlightedRegion,
    selectedItem,
    time,
  }: IAnimatedDrawOptions = {},
) {
  return drawPlanSprites({
    buildings,
    date: 5,
    equipment,
    highlightedRegion,
    scene: makeOpenScene(),
    selectedItem,
    time,
  }).flatMap(({ alpha, args, colour, image }) => {
    const [sx, sy, width] = args;
    const faded = alpha === 1 ? "" : ` alpha ${alpha}`;

    if (isImageOf(image, waterImageUrl) && width === 16) {
      const tinted = colour?.join() === "120,201,255" && alpha === waterAlpha;

      return [tinted ? "water" : `water alpha ${alpha}`];
    }

    if (isImageOf(image, atlasUrls.items)) {
      return [`item at ${sx},${sy}`];
    }

    const name = animatedPieceNames.get(rectKey(args));

    return isImageOf(image, atlasUrls.buildings) && name !== undefined
      ? [`${name}${faded}`]
      : [];
  });
}

const millAt = (x: number, y: number): IPlannedBuilding => ({
  buildingId: "mill",
  datePlaced: 0,
  x,
  y,
});

const pondAt = (x: number, y: number): IPlannedBuilding => ({
  buildingId: "fish_pond",
  datePlaced: 0,
  x,
  y,
});

// The game does not fade the water of a pond (SV › FishPond.draw).
const pondPieces = (netting: number, alpha = "") => [
  `floor${alpha}`,
  ...Array.from({ length: 20 }, () => "water"),
  `edge 0${alpha}`,
  `netting ${netting}${alpha}`,
];

describe("drawPlan with animated buildings", () => {
  it.each([
    [0, "mill 0"],
    [90, "mill 1"],
    [899, "mill 9"],
    [900, "mill 0"],
  ])("draws at %i ms the %s frame of the mill", (time, frame) => {
    expect(drawAnimated([millAt(3, 3)], { time })).toEqual([frame]);
  });

  it("draws the still mill when the map does not animate", () => {
    expect(drawAnimated([millAt(3, 3)])).toEqual(["mill 0"]);
  });

  it("fades the mill frame while the cursor is on its roof", () => {
    expect(
      drawAnimated([millAt(3, 3)], {
        highlightedRegion: cursorOn(4, 0),
        time: 90,
      }),
    ).toEqual(["mill 1 alpha 0.4"]);
  });

  it("previews the mill at the cursor with the frame of the plan time", () => {
    expect(
      drawAnimated([], {
        highlightedRegion: cursorOn(3, 3),
        selectedItem: { id: "mill", type: "building" },
        time: 180,
      }),
    ).toEqual(["mill 2"]);
  });

  // The pond at 3, 3 has the netting style 3 / 3 + 3 / 3 = 2.
  it("draws the fish pond floor, the farm water, the edge with the float and the netting, from the bottom up", () => {
    expect(drawAnimated([pondAt(3, 3)], { time: 0 })).toEqual(pondPieces(2));
  });

  it("bobs the float of the fish pond", () => {
    expect(drawAnimated([pondAt(3, 3)], { time: 1250 })).toContain("edge 1");
  });

  it("sorts the fish pond in its top row: over the row above it, under the rows of its footprint", () => {
    const equipment = { ...scarecrowAt(2, 2), ...scarecrowAt(2, 4) };
    const draws = drawAnimated([pondAt(3, 3)], { equipment, time: 0 });
    const [scarecrowIcon] = draws;

    expect(draws).toEqual([scarecrowIcon, ...pondPieces(2), scarecrowIcon]);
  });

  it("fades the fish pond pieces but not its water while the cursor is on its netting, and none on its footprint", () => {
    expect(
      drawAnimated([pondAt(3, 3)], {
        highlightedRegion: cursorOn(4, 1),
        time: 0,
      }),
    ).toEqual(pondPieces(2, " alpha 0.4"));
    expect(
      drawAnimated([pondAt(3, 3)], {
        highlightedRegion: cursorOn(4, 4),
        time: 0,
      }),
    ).toEqual(pondPieces(2));
  });

  it.each([
    [3, 3, 2],
    [6, 3, 0],
    [9, 3, 1],
  ])(
    "previews the fish pond at the cursor on %i, %i with the netting style %i of that tile",
    (x, y, netting) => {
      expect(
        drawAnimated([], {
          highlightedRegion: cursorOn(x, y),
          selectedItem: { id: "fish_pond", type: "building" },
          time: 0,
        }),
      ).toEqual(pondPieces(netting));
    },
  );
});
