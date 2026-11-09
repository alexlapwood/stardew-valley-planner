import mockImages from "../../__helpers__/images";
import { makeTestFarmMapFile } from "../../__mocks__/testFarmMap";
import { buildings } from "../../data/game/buildings.json";
import { atlasUrls } from "../../helpers/atlas";
import { decodeFarmMap } from "../../helpers/farmMap";
import { drawPlan } from "./Farm.canvas";
import { pickAxe } from "./Farm.drag";

type TDrawImage = CanvasRenderingContext2D["drawImage"];

const drawImage = vi.fn<TDrawImage>();

const mockContext = {
  clearRect: vi.fn(),
  drawImage,
  fillRect: vi.fn(),
  globalAlpha: 1,
  imageSmoothingEnabled: true,
  restore: vi.fn(),
  save: vi.fn(),
  scale: vi.fn(),
  translate: vi.fn(),
};

// The farmhouse at 30, 10 has its deck at x 31-33 and y 13, where its sprite
// covers the tiles.
function makeScene(): IFarmScene {
  const file = makeTestFarmMapFile(40, 40);
  file.farm.spots = {
    farmhouse: { height: 5, width: 9, x: 30, y: 10 },
    greenhouse: { height: 6, width: 7, x: 2, y: 2 },
    petBowl: { height: 2, width: 2, x: 12, y: 2 },
    shippingBin: { height: 1, width: 2, x: 16, y: 2 },
  };

  return {
    map: decodeFarmMap("highlight", file),
    season: "spring",
    sheets: [document.createElement("canvas")],
  };
}

const farmhouseRect = buildings.farmhouse.sprite.sprite.join(",");

// args are the numbers after the image, and a highlight tile has only its
// place.
function nameOf(image: CanvasImageSource, args: number[]) {
  if (!(image instanceof HTMLImageElement)) {
    return undefined;
  }

  if (image.src.includes(atlasUrls.buildings)) {
    return args.slice(0, 4).join(",") === farmhouseRect
      ? "farmhouse"
      : undefined;
  }

  const colour = /highlight-(\w+)\.png/u.exec(image.src)?.[1];

  return colour === undefined || args.length !== 2
    ? undefined
    : `${colour} ${args[0] / 16},${args[1] / 16}`;
}

function drawOnDeck(selectedItem: ISelectedItem) {
  drawImage.mockClear();
  drawPlan(document.createElement("canvas"), {
    buildings: [],
    crops: {},
    date: 0,
    equipment: {},
    highlightedRegion: { x1: 31, x2: 31, y1: 13, y2: 13 },
    images: mockImages,
    pickFloorVariant: () => 0,
    scene: makeScene(),
    selectedItem,
  });

  return drawImage.mock.calls.flatMap(([image, ...args]) => {
    const name = nameOf(image, args.map(Number));

    return name === undefined ? [] : [name];
  });
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => mockContext as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("drawPlan with the cursor on the farmhouse", () => {
  it.each<[string, ISelectedItem]>([
    ["a crop", { id: "parsnip", type: "crop" }],
    ["a tree", { id: "apple", type: "tree" }],
    ["an item", { id: "sprinkler", type: "equipment" }],
    ["a piece of furniture", { id: "oak_chair", type: "equipment" }],
    ["the erase", pickAxe],
  ])("draws the tile of %s over the farmhouse sprite", (_, selectedItem) => {
    const names = drawOnDeck(selectedItem);
    const tile = names.findIndex((name) => name.endsWith(" 31,13"));

    expect(tile).toBeGreaterThan(names.indexOf("farmhouse"));
    expect(names.indexOf("farmhouse")).toBeGreaterThanOrEqual(0);
  });

  it("draws the tile of a floor with the floors, under the farmhouse sprite, as the floor that goes there", () => {
    const names = drawOnDeck({
      id: "flooring",
      skin: "wood_floor",
      type: "equipment",
    });
    const tile = names.findIndex((name) => name.endsWith(" 31,13"));

    expect(tile).toBeGreaterThanOrEqual(0);
    expect(tile).toBeLessThan(names.indexOf("farmhouse"));
  });

  it("draws a green tile for a piece of furniture on the deck, and a red tile for a crop", () => {
    expect(drawOnDeck({ id: "oak_chair", type: "equipment" }).at(-1)).toBe(
      "green 31,13",
    );
    expect(drawOnDeck({ id: "parsnip", type: "crop" }).at(-1)).toBe(
      "red 31,13",
    );
  });
});
