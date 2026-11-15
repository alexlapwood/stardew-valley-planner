import mockImages from "../../__helpers__/images";
import { makeTestFarmMapFile } from "../../__mocks__/testFarmMap";
import { giantCrops } from "../../data/game/giantCrops.json";
import { atlasUrls } from "../../helpers/atlas";
import { decodeFarmMap } from "../../helpers/farmMap";
import { drawPlan } from "./Farm.canvas";

type TDrawImage = CanvasRenderingContext2D["drawImage"];

const drawImage = vi.fn<TDrawImage>();

const mockContext = {
  clearRect: vi.fn(),
  drawImage,
  fillRect: vi.fn(),
  fillStyle: "#000000",
  getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  globalAlpha: 1,
  globalCompositeOperation: "source-over",
  imageSmoothingEnabled: true,
  putImageData: vi.fn(),
  restore: vi.fn(),
  save: vi.fn(),
  scale: vi.fn(),
  translate: vi.fn(),
};

const giantPumpkin: ISelectedItem = { id: "giant_pumpkin", type: "giantCrop" };

const placedPumpkin: IPlantedGiantCrop = {
  datePlanted: 0,
  giantCropId: "giant_pumpkin",
  type: "giantCrop",
  x: 5,
  y: 5,
};

interface IDrawOptions {
  crops?: IFarmCrops;
  date?: number;
  region?: { x1: number; x2: number; y1: number; y2: number };
  selectedItem?: ISelectedItem;
}

// A highlight is its colour and its tile, and a giant crop is its sprite and
// its place.
function drawsOf({ crops = {}, date = 0, region, selectedItem }: IDrawOptions) {
  const names: string[] = [];

  drawImage.mockReset();
  drawImage.mockImplementation((image, ...args) => {
    if (!(image instanceof HTMLImageElement)) {
      return;
    }

    const colour = /highlight-(\w+)\.png/u.exec(image.src)?.[1];
    const place = args.map(Number);

    if (colour !== undefined && place.length === 2) {
      names.push(`${colour} ${place[0] / 16},${place[1] / 16}`);
    }

    if (image.src.includes(atlasUrls.giantCrops)) {
      names.push(`giant crop ${args.join(",")}`);
    }
  });
  drawPlan(document.createElement("canvas"), {
    buildings: [],
    crops,
    date,
    equipment: {},
    highlightedRegion: region,
    images: mockImages,
    pickRandom: () => 0,
    scene: {
      map: decodeFarmMap("giant", makeTestFarmMapFile(20, 20)),
      season: "spring",
      sheets: [document.createElement("canvas")],
    },
    selectedItem,
  });

  return names;
}

const cursorOn = (x: number, y: number) => ({ x1: x, x2: x, y1: y, y2: y });

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => mockContext as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("drawPlan with a giant crop", () => {
  const [sx, sy, width, height] = giantCrops.giant_pumpkin.sprite;
  const drawnAt = [sx, sy, width, height, 5 * 16, 4 * 16, width, height];
  const sprite = `giant crop ${drawnAt.join(",")}`;

  it("draws a giant crop in hand over the 9 green tiles of its footprint, as the plan draws it once it is put down", () => {
    const names = drawsOf({
      region: cursorOn(5, 5),
      selectedItem: giantPumpkin,
    });

    expect(names.filter((name) => name.startsWith("green"))).toEqual(
      [5, 6, 7].flatMap((y) => [5, 6, 7].map((x) => `green ${x},${y}`)),
    );
    expect(names.filter((name) => name.startsWith("giant"))).toEqual([sprite]);
    expect(drawsOf({ crops: { 5: { 5: [placedPumpkin] } } })).toEqual([sprite]);
  });

  it("draws the giant crop of the plan in winter of the next year", () => {
    expect(
      drawsOf({ crops: { 5: { 5: [placedPumpkin] } }, date: 28 * 7 }),
    ).toEqual([sprite]);
  });

  it("shows the whole footprint red for a right-click on its corner", () => {
    const names = drawsOf({
      crops: { 5: { 5: [placedPumpkin] } },
      date: 3,
      region: cursorOn(7, 7),
      selectedItem: { id: "pick-axe", type: "tool" },
    });

    expect(names.filter((name) => name.startsWith("red"))).toEqual(
      [5, 6, 7].flatMap((y) => [5, 6, 7].map((x) => `red ${x},${y}`)),
    );
  });
});
