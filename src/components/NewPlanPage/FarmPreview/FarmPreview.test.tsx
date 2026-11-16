import { render, screen } from "@solidjs/testing-library";

import mockImages from "../../../__helpers__/images";
import { wildTree } from "../../../__helpers__/trees";
import {
  makeTestFarmMapFile,
  mockFarmMapFetch,
} from "../../../__mocks__/testFarmMap";
import { bushes as bushKinds } from "../../../data/game/bushes.json";
import { grass as grassData } from "../../../data/game/grass.json";
import { findAtlas, type TAtlas } from "../../../helpers/atlas";
import FarmPreview from "./FarmPreview";

const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();

beforeEach(() => {
  drawImage.mockClear();

  // jsdom has no 2D context, so the preview would not draw.
  const context = {
    clearRect: vi.fn(),
    drawImage,
    fillRect: vi.fn(),
    fillStyle: "#000000",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
    restore: vi.fn(),
    save: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    (() => context) as unknown as HTMLCanvasElement["getContext"],
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function previewCanvas() {
  return screen.getByTestId<HTMLCanvasElement>("farm-preview-beach");
}

function sizedCopies(width: number, height: number) {
  return drawImage.mock.calls.filter(
    ([, ...rect]) => rect.join() === `0,0,${width},${height}`,
  );
}

function spritesFrom(atlas: TAtlas) {
  return drawImage.mock.calls
    .filter(([source]) => source === findAtlas(mockImages, atlas))
    .map(([, ...rect]) => rect.slice(0, 4));
}

describe("<FarmPreview />", () => {
  it("loads the farm map only when it shows, and draws the map at a quarter of its size", async () => {
    const fetch = mockFarmMapFetch({ beach: makeTestFarmMapFile(110, 100) });

    expect(fetch).not.toHaveBeenCalled();

    render(() => <FarmPreview farm="beach" images={mockImages} />);

    await vi.waitFor(() => {
      expect([previewCanvas().width, previewCanvas().height]).toEqual([
        440, 400,
      ]);
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      `${import.meta.env.BASE_URL}data/game/farms/beach.json`,
    );

    const copies = sizedCopies(440, 400);

    expect(copies).toHaveLength(2);
    copies.forEach(([source]) => {
      expect(source).toBeInstanceOf(HTMLCanvasElement);
      expect(source).toMatchObject({ height: 1600, width: 1760 });
    });
  });

  // The random tree is beside a full-grown map tree, so it stays small.
  it("draws the map trees, the map grass and the map bushes that a new plan of the farm starts with, in spring", async () => {
    const file = makeTestFarmMapFile();
    file.farm.trees = { oak_tree: [[10, 10]], random: [[11, 10]] };
    file.farm.randomTrees = ["oak_tree"];
    file.farm.grass = { grass: [[20, 20]] };
    file.farm.bushes = [{ destroyable: false, size: "small", x: 30, y: 30 }];
    mockFarmMapFetch({ forest: file });

    render(() => <FarmPreview farm="forest" images={mockImages} />);

    await vi.waitFor(() => {
      expect(sizedCopies(320, 260)).toHaveLength(2);
    });

    const oak = wildTree("oak_tree").sprites.seasons.spring;
    const springBlades = grassData.types.grass.seasons.spring ?? [];
    const blades = spritesFrom("grass");

    expect(spritesFrom("trees")).toEqual(
      expect.arrayContaining([oak?.mature, oak?.small]),
    );
    expect(blades).toHaveLength(4);
    blades.forEach((blade) => {
      expect(springBlades).toContainEqual(blade);
    });
    expect(spritesFrom("bushes")).toContainEqual(
      bushKinds.small.sprite.seasons?.spring,
    );
  });

  it("draws a young tree of the map with its own type, small beside a full-grown map tree, as a new plan has it", async () => {
    const file = makeTestFarmMapFile();
    file.farm.trees = { oak_tree: [[10, 10]] };
    file.farm.randomTrees = ["oak_tree"];
    file.farm.youngTrees = { maple_tree: [[11, 10]] };
    mockFarmMapFetch({ hilltop: file });

    render(() => <FarmPreview farm="hilltop" images={mockImages} />);

    await vi.waitFor(() => {
      expect(sizedCopies(320, 260)).toHaveLength(2);
    });

    const oak = wildTree("oak_tree").sprites.seasons.spring;
    const maple = wildTree("maple_tree").sprites.seasons.spring;
    const sprites = spritesFrom("trees");

    expect(sprites).toEqual(
      expect.arrayContaining([oak?.mature, maple?.small]),
    );
    expect(sprites).not.toContainEqual(maple?.mature);
  });

  it("logs the error and draws nothing when the farm map does not load", async () => {
    mockFarmMapFetch({});
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    render(() => <FarmPreview farm="riverland" images={mockImages} />);

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        "Could not load the riverland farm map for its preview.",
        expect.any(Error),
      );
    });
    expect(drawImage).not.toHaveBeenCalled();
  });
});
