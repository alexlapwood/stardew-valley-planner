import { fireEvent, render, screen } from "@solidjs/testing-library";

import mockImages from "../../../__helpers__/images";
import { wildTree } from "../../../__helpers__/trees";
import {
  makeTestFarmMapFile,
  mockFarmMapFetch,
} from "../../../__mocks__/testFarmMap";
import {
  installTestRenderer,
  type ITestRenderer,
} from "../../../__mocks__/testRenderer";
import { drawCallsOf } from "../../../__mocks__/testSprites";
import { bushes as bushKinds } from "../../../data/game/bushes.json";
import { grass as grassData } from "../../../data/game/grass.json";
import { findAtlas, findImage, type TAtlas } from "../../../helpers/atlas";
import { deviceSizeWait, type IPixelSize } from "../../../helpers/deviceSize";
import { waterImageUrl } from "../../../helpers/water";
import FarmPreview from "./FarmPreview";

const renderers = installTestRenderer();

// The rect of each preview box, with the transforms around it.
let boxRect: IPixelSize = { height: 112, width: 160 };

const isBox = (element: Element) => element.classList.contains("FarmPreview");

beforeEach(() => {
  boxRect = { height: 112, width: 160 };

  // jsdom has no layout, so each preview box is as on the New plan page.
  const computedStyle = window.getComputedStyle.bind(window);

  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const { height, width } = isBox(this) ? boxRect : { height: 0, width: 0 };

      return { height, width, x: 0, y: 0 } as DOMRect;
    },
  );
  vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
    isBox(element)
      ? ({ width: "160px" } as CSSStyleDeclaration)
      : computedStyle(element, pseudo),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function drawnPreview() {
  await vi.waitFor(() => {
    expect(renderers.last().callsOf("render")).not.toEqual([]);
  });

  return renderers.last();
}

function sceneOf(renderer: ITestRenderer) {
  const [call] = renderer.callsOf("setScene");

  if (call === undefined) {
    throw new Error("The preview gave the renderer no scene.");
  }

  return call.sprites;
}

const sizesDrawn = (renderer: ITestRenderer) =>
  renderer.callsOf("setView").map(({ canvasSize }) => canvasSize);

function waitAfterChange(time = deviceSizeWait) {
  vi.advanceTimersByTime(time);
}

// The canvas is 1 CSS pixel for each of its pixels, and its own scale makes
// each of them 1 device pixel.
function shownSize(canvas: HTMLElement) {
  const { height, transform, width } = canvas.style;
  const scale = /^translate\(-50%, -50%\) scale\((?<scale>[\d.]+)\)$/u.exec(
    transform,
  )?.groups?.scale;

  return { height, scale: Number(scale), width };
}

// The test farm is 80 × 65 tiles, so it fills the height of the box.
async function drawnStandardPreview() {
  mockFarmMapFetch({ standard: makeTestFarmMapFile() });

  const { unmount } = render(() => (
    <div>
      <div data-testid="other" />
      <div data-testid="farm">
        <FarmPreview farm="standard" images={mockImages} />
      </div>
    </div>
  ));
  const renderer = await drawnPreview();

  vi.useFakeTimers();

  return { renderer, unmount };
}

function endTransition(testId: string) {
  fireEvent(
    screen.getByTestId(testId),
    new Event("transitionend", { bubbles: true }),
  );
}

function spritesFrom(renderer: ITestRenderer, atlas: TAtlas) {
  return drawCallsOf(renderer.drawn())
    .filter(([image]) => image === findAtlas(mockImages, atlas))
    .map(([, ...rect]) => rect.slice(0, 4));
}

describe("<FarmPreview />", () => {
  // The Beach Farm is 110 × 100 tiles, so it fills the height of the box.
  it("loads the farm map only when it shows, and draws the farm 1 time, from full size to the device pixels of the farm in its box", async () => {
    const fetch = mockFarmMapFetch({ beach: makeTestFarmMapFile(110, 100) });

    expect(fetch).not.toHaveBeenCalled();

    render(() => <FarmPreview farm="beach" images={mockImages} />);

    const renderer = await drawnPreview();
    const canvas = screen.getByTestId("farm-preview-beach");

    expect(renderer.canvas).toBe(canvas);
    expect(renderer.calls.map(({ method }) => method)).toEqual([
      "setScene",
      "setView",
      "render",
    ]);
    expect(renderer.callsOf("setView")).toEqual([
      {
        canvasSize: { height: 112, width: 123 },
        method: "setView",
        view: { height: 1600, width: 1760 },
      },
    ]);
    expect(shownSize(canvas)).toEqual({
      height: "112px",
      scale: 1,
      width: "123px",
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      `${import.meta.env.BASE_URL}data/game/farms/beach.json`,
    );
  });

  // A pond of 3 × 2 tiles, which is 6 water sprites when the water does not
  // slide.
  it("draws the water and the flame of a torch as at 0 ms, with no moving parts, so that nothing waits for a tick", async () => {
    const file = makeTestFarmMapFile();
    file.farm.rules.planes[0] = file.farm.rules.planes[0].map((row, y) =>
      y === 40 || y === 41 ? `444${row.slice(3)}` : row,
    );
    file.farm.start.items = [{ item: "torch", skin: "torch", x: 20, y: 20 }];
    mockFarmMapFetch({ standard: file });

    render(() => <FarmPreview farm="standard" images={mockImages} />);

    const renderer = await drawnPreview();
    const { map, plan } = sceneOf(renderer);
    const water = findImage(mockImages, waterImageUrl);

    expect(map.moving).toEqual([]);
    expect(plan.moving).toEqual([]);
    expect(
      renderer
        .drawn()
        .filter(({ colour, image }) => image === water && colour !== undefined),
    ).toHaveLength(6);
    expect(spritesFrom(renderer, "items")).toContainEqual([48, 1224, 8, 8]);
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

    const renderer = await drawnPreview();
    const oak = wildTree("oak_tree").sprites.seasons.spring;
    const springBlades = grassData.types.grass.seasons.spring ?? [];
    const blades = spritesFrom(renderer, "grass");

    expect(spritesFrom(renderer, "trees")).toEqual(
      expect.arrayContaining([oak?.mature, oak?.small]),
    );
    expect(blades).toHaveLength(4);
    blades.forEach((blade) => {
      expect(springBlades).toContainEqual(blade);
    });
    expect(spritesFrom(renderer, "bushes")).toContainEqual(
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

    const renderer = await drawnPreview();
    const oak = wildTree("oak_tree").sprites.seasons.spring;
    const maple = wildTree("maple_tree").sprites.seasons.spring;
    const sprites = spritesFrom(renderer, "trees");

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
    expect(renderers.last().calls).toEqual([]);
  });

  it("lets its renderer go when the preview goes", () => {
    vi.spyOn(globalThis, "fetch").mockReturnValue(
      new Promise<Response>(() => {}),
    );

    const { unmount } = render(() => (
      <FarmPreview farm="wilderness" images={mockImages} />
    ));

    unmount();

    expect(renderers.last().calls).toEqual([{ method: "dispose" }]);
  });

  describe("size on screen", () => {
    it("draws again only when a change gives the farm other device pixels, and not before the changes stop", async () => {
      const { renderer } = await drawnStandardPreview();
      const canvas = screen.getByTestId("farm-preview-standard");

      expect(sizesDrawn(renderer)).toEqual([{ height: 112, width: 138 }]);

      boxRect = { height: 112.2, width: 160.2 };
      window.dispatchEvent(new Event("resize"));
      waitAfterChange();

      expect(renderer.callsOf("render")).toHaveLength(1);
      expect(shownSize(canvas).scale).toBeCloseTo(160 / 160.2, 9);

      vi.stubGlobal("devicePixelRatio", 2);
      window.dispatchEvent(new Event("resize"));
      waitAfterChange(deviceSizeWait - 1);

      expect(renderer.callsOf("render")).toHaveLength(1);

      waitAfterChange(1);

      expect(sizesDrawn(renderer)).toEqual([
        { height: 112, width: 138 },
        { height: 224, width: 276 },
      ]);
      expect(renderer.calls.slice(-2).map(({ method }) => method)).toEqual([
        "setView",
        "render",
      ]);
      expect(shownSize(canvas).width).toBe("276px");
      expect(shownSize(canvas).scale).toBeCloseTo(160 / 320.4, 9);
    });

    it("draws again at its grown size when the transition of the selected farm ends", async () => {
      const { renderer } = await drawnStandardPreview();

      boxRect = { height: 112 * 1.1, width: 160 * 1.1 };
      endTransition("other");
      waitAfterChange();

      expect(renderer.callsOf("render")).toHaveLength(1);

      endTransition("farm");
      waitAfterChange();

      expect(sizesDrawn(renderer).at(-1)).toEqual({ height: 123, width: 152 });
      expect(
        shownSize(screen.getByTestId("farm-preview-standard")).scale,
      ).toBeCloseTo(1 / 1.1, 9);
    });

    it("does not draw for a change just before the preview goes", async () => {
      const { renderer, unmount } = await drawnStandardPreview();

      boxRect = { height: 224, width: 320 };
      window.dispatchEvent(new Event("resize"));
      unmount();
      waitAfterChange();

      expect(renderer.calls.at(-1)).toEqual({ method: "dispose" });
      expect(renderer.callsOf("render")).toHaveLength(1);
    });
  });
});
