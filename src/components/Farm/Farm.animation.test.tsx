import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";

import mockImages from "../../__helpers__/images";
import {
  makeTestFarmMapFile,
  mockFarmMapFetch,
} from "../../__mocks__/testFarmMap";
import { testFlame, torchIds } from "../../__mocks__/testPlantAndFlames";
import { installTestRenderer } from "../../__mocks__/testRenderer";
import { drawCallsOf } from "../../__mocks__/testSprites";
import type { TFarmRendererFactory } from "../../gpu/farmRenderer";
import { atlasUrls } from "../../helpers/atlas";
import { loadFarmScene, type TFarmId } from "../../helpers/farmMapLoader";
import {
  getCurseAct,
  getNextCurseStart,
  getUpdateTime,
  updatesPerTenMinutes,
} from "../../helpers/mannequinCurse";
import { type TSpriteClock, tickSprites } from "../../helpers/sprites";
import {
  buildings,
  houseUpgrades,
  setBuildings,
  setCrops,
  setEquipment,
  setHouseUpgrades,
} from "../../state/farm";
import { farmClock } from "../../state/farmClock";
import { setFarmRendererFactory } from "../../state/farmRenderer";
import Farm from "./Farm";

vi.mock("../../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../data/game/items.json")>();
  const { withPlantAndFlames } =
    await import("../../__mocks__/testPlantAndFlames");

  return { ...original, items: withPlantAndFlames(original.items) };
});

// A test can make a tick find no room for a moving part.
vi.mock("../../helpers/sprites", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../helpers/sprites")>();

  return { ...original, tickSprites: vi.fn(original.tickSprites) };
});

const renderers = installTestRenderer();

class LoadingImage {
  onload?: () => void;
  private url = "";

  get src() {
    return this.url;
  }

  set src(url: string) {
    this.url = url;
    queueMicrotask(() => {
      this.onload?.();
    });
  }
}

const size = 4;
const backFrameGid = 17;
const frontFrameGid = 18;

function makeFarmFile(animated: boolean) {
  const file = makeTestFarmMapFile(size, size);
  file.farm.tilesheets = [
    {
      columns: 4,
      firstGid: 1,
      id: "sheet",
      images: { fall: "f", spring: "s", summer: "s", winter: "w" },
      rows: 4,
      seasonal: true,
      tileHeight: 16,
      tileWidth: 16,
    },
  ];
  file.farm.animations = [
    { frames: [2, 3], gid: backFrameGid, interval: 500 },
    { frames: [4, 5], gid: frontFrameGid, interval: 300 },
  ];
  file.farm.layers = [
    {
      group: "Back",
      id: "Back",
      tiles: [animated ? backFrameGid : 1, ...Array<number>(15).fill(1)],
    },
    {
      group: "Front",
      id: "Front",
      tiles: [-5, animated ? frontFrameGid : 6, -10],
    },
  ];

  return file;
}

const farmCanvas = () => screen.getByTestId<HTMLCanvasElement>("farm-canvas");

// A tick that changes no sprites gives the renderer nothing, so each
// updateMoving is a tick of the clock of its parts.
function countDraws() {
  const renderer = renderers.last();
  const ticksOf = (clock: TSpriteClock) =>
    renderer
      .callsOf("updateMoving")
      .filter(({ parts }) => parts.some((part) => part.clock === clock)).length;

  return {
    mapTicks: ticksOf("map"),
    planTicks: ticksOf("plan"),
    renders: renderer.callsOf("render").length,
  };
}

// Each list that the farm builds goes to the renderer in a new scene.
function countBuilds() {
  const scenes = renderers.last().callsOf("setScene");

  return {
    map: new Set(scenes.map(({ sprites }) => sprites.map)).size,
    plan: new Set(scenes.map(({ sprites }) => sprites.plan)).size,
  };
}

const drawnCalls = () => drawCallsOf(renderers.last().drawn());

const methodsOf = () => renderers.last().calls.map(({ method }) => method);

function renderFarm(currentFarm: TFarmId, date = 0) {
  return render(() => (
    <Farm currentFarm={currentFarm} date={date} images={mockImages} zoom={1} />
  ));
}

let hidden = false;

function setHidden(value: boolean) {
  hidden = value;
  document.dispatchEvent(new Event("visibilitychange"));
}

function stubReducedMotion() {
  vi.stubGlobal("matchMedia", () => ({
    addEventListener: vi.fn(),
    matches: true,
    removeEventListener: vi.fn(),
  }));
}

let standardScene: IFarmScene;

beforeAll(async () => {
  vi.stubGlobal("Image", LoadingImage);
  mockFarmMapFetch({
    forest: makeFarmFile(false),
    riverland: makeTestFarmMapFile(),
    standard: makeFarmFile(true),
  });
  [standardScene] = await Promise.all([
    loadFarmScene("standard", "spring"),
    loadFarmScene("forest", "spring"),
    loadFarmScene("riverland", "spring"),
  ]);
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.spyOn(
    HTMLCanvasElement.prototype,
    "getBoundingClientRect",
  ).mockImplementation(function (this: HTMLCanvasElement) {
    return new DOMRect(0, 0, this.width, this.height);
  });
  setBuildings([]);
  setCrops({});
  setEquipment({});
  setHouseUpgrades([]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("drawing the farm with the renderer", () => {
  it("makes 1 renderer for the farm canvas, and gives it the size, the map list, the plan list and 1 render", () => {
    renderFarm("standard");

    const renderer = renderers.last();
    const [{ sprites }] = renderer.callsOf("setScene");

    expect(renderers.renderers).toHaveLength(1);
    expect(renderer.canvas).toBe(farmCanvas());
    expect(document.querySelectorAll(".Farm canvas")).toHaveLength(1);
    expect(methodsOf()).toEqual(["setView", "setScene", "render"]);
    expect(renderer.callsOf("setView")[0].view).toEqual({
      height: size * 16,
      width: size * 16,
    });
    expect(sprites.sheets).toBe(standardScene.sheets);
    expect(sprites.map.moving.map(({ clock }) => clock)).toEqual(["map"]);
    expect(sprites.plan.moving.map(({ clock }) => clock)).toEqual(["plan"]);
  });

  it("gives the renderer the size of each new farm map, and builds the map list again for each new scene", () => {
    const [farm, setFarm] = createSignal<TFarmId>("standard");
    const [date, setDate] = createSignal(0);

    render(() => (
      <Farm currentFarm={farm()} date={date()} images={mockImages} zoom={1} />
    ));

    setDate(28);

    expect(countBuilds().map).toBe(2);

    setFarm("forest");
    setFarm("riverland");

    expect(renderers.renderers).toHaveLength(1);
    expect(countBuilds().map).toBe(4);
    expect(
      renderers
        .last()
        .callsOf("setView")
        .map(({ view }) => view),
    ).toEqual([
      { height: 64, width: 64 },
      { height: 64, width: 64 },
      { height: 65 * 16, width: 80 * 16 },
    ]);
  });

  it("builds only the plan list again for a change of the plan", () => {
    renderFarm("forest");
    setPlanPieces([placed("keg")]);

    expect(countBuilds()).toEqual({ map: 1, plan: 2 });
    expect(countDraws().renders).toBe(2);
  });

  it("does not make the renderer again when the renderer factory changes", () => {
    renderFarm("forest");

    const factory = vi.fn<TFarmRendererFactory>();

    setFarmRendererFactory(factory);
    setPlanPieces([placed("keg")]);

    expect(factory).not.toHaveBeenCalled();
    expect(renderers.renderers).toHaveLength(1);
    expect(countDraws().renders).toBe(2);
  });

  it("disposes of the renderer when the farm goes, and draws no more", () => {
    const { unmount } = renderFarm("standard");

    unmount();

    expect(renderers.last().calls.at(-1)).toEqual({ method: "dispose" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not draw again for a zoom or a pan, because CSS scales and moves the canvas", () => {
    const [zoom, setZoom] = createSignal(1);

    render(() => (
      <Farm currentFarm="forest" date={0} images={mockImages} zoom={zoom()} />
    ));

    setZoom(2);
    fireEvent.scroll(farmCanvas().closest(".Farm") ?? document);

    expect(farmCanvas().parentElement?.style.transform).toBe("scale(2)");
    expect(methodsOf()).toEqual(["setView", "setScene", "render"]);
  });
});

describe("animating the farm map", () => {
  it("ticks only the clock whose tiles change frame, and renders 1 time for each frame", () => {
    renderFarm("standard");

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 0, renders: 1 });

    vi.advanceTimersByTime(300);

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 1, renders: 2 });

    vi.advanceTimersByTime(200);

    expect(countDraws()).toEqual({ mapTicks: 1, planTicks: 1, renders: 3 });

    vi.advanceTimersByTime(100);

    expect(countDraws()).toEqual({ mapTicks: 1, planTicks: 2, renders: 4 });
  });

  it("ticks both clocks and renders 1 time when the tiles of both change at the same time, and builds no list again", () => {
    renderFarm("standard");

    // The map changes at 500, 1000 and 1500 ms, and the plan each 300 ms.
    vi.advanceTimersByTime(1500);

    expect(countDraws()).toEqual({ mapTicks: 3, planTicks: 5, renders: 8 });
    expect(countBuilds()).toEqual({ map: 1, plan: 1 });
    expect(renderers.last().callsOf("render").at(-1)?.time).toBe(1500);
  });

  it("builds a list again when a tick finds no room for a moving part", () => {
    renderFarm("standard");
    vi.mocked(tickSprites).mockReturnValueOnce("rebuild");
    vi.advanceTimersByTime(300);

    expect(countBuilds()).toEqual({ map: 1, plan: 2 });
    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 0, renders: 2 });
  });

  it("sets no timer for a map with no animated tiles", () => {
    renderFarm("forest");

    vi.advanceTimersByTime(5000);

    expect(vi.getTimerCount()).toBe(0);
    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 0, renders: 1 });
  });

  it("draws no frames while the page is hidden", () => {
    renderFarm("standard");

    setHidden(true);
    vi.advanceTimersByTime(5000);

    expect(vi.getTimerCount()).toBe(0);
    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 0, renders: 1 });

    setHidden(false);
    vi.advanceTimersByTime(300);

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 1, renders: 2 });
  });

  it("shows a still map when the device asks for reduced motion", () => {
    stubReducedMotion();

    renderFarm("standard");

    vi.advanceTimersByTime(5000);

    expect(vi.getTimerCount()).toBe(0);
    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 0, renders: 1 });
  });

  it("shares its clock with the side panel, so that a prismatic icon there changes colour with the map", () => {
    renderFarm("standard");
    vi.advanceTimersByTime(1234);

    expect(farmClock()?.now()).toBe(1234);
    expect(farmClock()?.motionTime()).toBe(1200);
  });
});

function renderWithBuilding(buildingId: string) {
  setBuildings([{ buildingId, datePlaced: 0, x: 10, y: 10 }]);
  renderFarm("riverland", 1);
}

describe("animating the buildings", () => {
  const millTop = 1856;
  const millFrameTop = 3303;

  // The source of the mill sails that the last render shows.
  const millFrames = () =>
    drawnCalls().flatMap(([image, sx, sy, width]) =>
      image instanceof HTMLImageElement &&
      image.src.includes(atlasUrls.buildings) &&
      width === 64 &&
      (sy === millTop || sy === millFrameTop)
        ? [`${sx},${sy}`]
        : [],
    );

  it("ticks the plan at each 90 ms frame of a mill, with the frame of the time", () => {
    renderWithBuilding("mill");

    expect(countDraws().renders).toBe(1);
    expect(millFrames()).toEqual(["0,1856"]);

    vi.advanceTimersByTime(89);

    expect(countDraws().renders).toBe(1);

    vi.advanceTimersByTime(1);

    expect(countDraws().renders).toBe(2);
    expect(millFrames()).toEqual(["0,3303"]);

    vi.advanceTimersByTime(90);

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 2, renders: 3 });
    expect(millFrames()).toEqual(["64,3303"]);
  });

  it("ticks the plan when the water of a fish pond changes frame", () => {
    renderWithBuilding("fish_pond");

    vi.advanceTimersByTime(199);

    expect(countDraws().renders).toBe(1);

    vi.advanceTimersByTime(1);

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 1, renders: 2 });
  });

  it("shows a still mill when the device asks for reduced motion", () => {
    stubReducedMotion();

    renderWithBuilding("mill");

    vi.advanceTimersByTime(5000);

    expect(vi.getTimerCount()).toBe(0);
    expect(countDraws().renders).toBe(1);
    expect(millFrames()).toEqual(["0,1856"]);
  });
});

function placed(
  equipmentId: string,
  fields: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin: equipmentId,
    type: "equipment",
    x: 1,
    y: 2,
    ...fields,
  };
}

const torch = (fields: Partial<IInstalledEquipment> = {}) =>
  placed("plain_torch", fields);

const torchInHand: ISelectedItem = {
  id: "plain_torch",
  skin: "plain_torch",
  type: "equipment",
};

const onTile1x1 = { clientX: 24, clientY: 24 };

// The frame of each flame that the last render shows, in draw order.
const flameFrames = () =>
  drawnCalls().flatMap(([image, ...rect]) => {
    const frame = testFlame.frames.findIndex(
      (frameRect) => frameRect.join() === rect.slice(0, 4).join(),
    );

    return image instanceof HTMLImageElement &&
      image.src.includes(atlasUrls.items) &&
      frame !== -1
      ? [frame]
      : [];
  });

const redTiles = () =>
  drawnCalls().flatMap(([image, , , , , x, y]) =>
    image instanceof HTMLImageElement && image.src.includes("highlight-red")
      ? [[x / 16, y / 16]]
      : [],
  );

function setPlanPieces(pieces: IInstalledEquipment[]) {
  const byTile: IFarmEquipment = {};

  pieces.forEach((piece) => {
    byTile[piece.y] = { ...byTile[piece.y], [piece.x]: [piece] };
  });
  setEquipment(byTile);
}

function renderWithTorches(pieces: IInstalledEquipment[]) {
  setPlanPieces(pieces);
  renderFarm("forest");
}

function renderWithTorchInHand(pieces: IInstalledEquipment[] = []) {
  setPlanPieces(pieces);
  render(() => (
    <Farm
      currentFarm="forest"
      date={0}
      images={mockImages}
      selectedItem={torchInHand}
      zoom={1}
    />
  ));

  return farmCanvas();
}

describe("animating the flames of the torches", () => {
  it("ticks the plan at each 100 ms frame of a torch, with the frame of the time, and all flames in step", () => {
    renderWithTorches([torch(), torch({ x: 3 })]);

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 0, renders: 1 });
    expect(flameFrames()).toEqual([0, 0]);

    vi.advanceTimersByTime(99);

    expect(countDraws().renders).toBe(1);

    vi.advanceTimersByTime(1);

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 1, renders: 2 });
    expect(flameFrames()).toEqual([1, 1]);

    vi.advanceTimersByTime(300);

    expect(countDraws()).toEqual({ mapTicks: 0, planTicks: 4, renders: 5 });
    expect(flameFrames()).toEqual([0, 0]);
    expect(countBuilds()).toEqual({ map: 1, plan: 1 });
    expect(vi.getTimerCount()).toBe(1);
  });

  it("draws a flame on each torch of the plan, of each kind, all at the frame of the map clock", () => {
    renderWithTorches(
      torchIds.map((torchId, index) => placed(torchId, { x: index })),
    );

    expect(flameFrames()).toEqual([0, 0, 0]);

    [1, 2, 3, 0].forEach((frame) => {
      vi.advanceTimersByTime(100);

      expect(flameFrames()).toEqual([frame, frame, frame]);
    });
  });

  it("builds a torch that goes on the plan later at the frame of the clock, in step with the torches already there", () => {
    renderWithTorches([torch()]);

    vi.advanceTimersByTime(250);
    setPlanPieces([torch(), torch({ x: 3 })]);

    expect(flameFrames()).toEqual([2, 2]);
  });

  it("sets no timer for a torch that is not on the farm on the date, or for a thing with no flame", () => {
    renderWithTorches([torch({ dateInstalled: 5 }), placed("keg", { x: 3 })]);

    vi.advanceTimersByTime(5000);

    expect(vi.getTimerCount()).toBe(0);
    expect(countDraws().renders).toBe(1);
    expect(flameFrames()).toEqual([]);
  });

  it("shows a still flame at its first frame when the device asks for reduced motion", () => {
    stubReducedMotion();

    renderWithTorches([torch()]);

    vi.advanceTimersByTime(5000);

    expect(vi.getTimerCount()).toBe(0);
    expect(countDraws().renders).toBe(1);
    expect(flameFrames()).toEqual([0]);
  });

  it("plays the flame of a torch in hand while the cursor is on the farm", () => {
    const canvas = renderWithTorchInHand();

    expect(vi.getTimerCount()).toBe(0);

    fireEvent.mouseMove(canvas, onTile1x1);

    expect(flameFrames()).toEqual([0]);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(100);

    expect(flameFrames()).toEqual([1]);

    fireEvent.mouseOut(canvas);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("draws the flame of a torch in hand at the frame of the map clock, in step with the torches on the plan", () => {
    const canvas = renderWithTorchInHand([torch({ x: 3 })]);

    vi.advanceTimersByTime(250);
    fireEvent.mouseMove(canvas, onTile1x1);

    expect(flameFrames()).toEqual([2, 2]);

    vi.advanceTimersByTime(50);

    expect(flameFrames()).toEqual([3, 3]);
  });

  it("shows a still flame on a torch in hand when the device asks for reduced motion", () => {
    stubReducedMotion();

    const canvas = renderWithTorchInHand();

    fireEvent.mouseMove(canvas, onTile1x1);
    vi.advanceTimersByTime(5000);

    expect(vi.getTimerCount()).toBe(0);
    expect(flameFrames()).toEqual([0]);
  });

  it("draws no flame and sets no timer for a torch in hand on a red tile", () => {
    const canvas = renderWithTorchInHand([placed("keg", { y: 1 })]);

    fireEvent.mouseMove(canvas, onTile1x1);
    vi.advanceTimersByTime(5000);

    expect(redTiles()).toContainEqual([1, 1]);
    expect(flameFrames()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the timer of a torch on the plan while the torch in hand is on a red tile", () => {
    const canvas = renderWithTorchInHand([
      placed("keg", { y: 1 }),
      torch({ x: 3 }),
    ]);

    fireEvent.mouseMove(canvas, onTile1x1);

    expect(flameFrames()).toEqual([0]);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(100);

    expect(flameFrames()).toEqual([1]);
  });
});

const nextCurseStart = (time: number) =>
  getUpdateTime(getNextCurseStart({ x: 1, y: 2 }, time));

describe("animating the curse of a cursed mannequin", () => {
  const firstAct = getCurseAct({ x: 1, y: 2 }, nextCurseStart(0));
  const start = getUpdateTime(firstAct?.start ?? 0);
  const end = getUpdateTime(firstAct?.end ?? 0);

  // On the tile at 1, 2, the game shakes the mannequin at 773 ten minutes,
  // before its first eyes at 2205.
  it("renders again only when the eyes of a cursed mannequin show, change and go, and not for a shake of the game", () => {
    renderWithTorches([placed("cursed_mannequin_m")]);

    expect(firstAct?.start).toBe(2205 * updatesPerTenMinutes);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(start - 1);

    expect(countDraws().renders).toBe(1);

    vi.advanceTimersByTime(1);

    expect(countDraws().renders).toBe(2);

    vi.advanceTimersByTime(end - start);
    const afterAct = countDraws().renders;

    expect(afterAct).toBeGreaterThan(3);

    vi.advanceTimersByTime(nextCurseStart(end) - end - 1);

    expect(countDraws().renders).toBe(afterAct);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(1);

    expect(countDraws().renders).toBe(afterAct + 1);
  });

  it("sets no timer for a mannequin that is not cursed", () => {
    renderWithTorches([placed("mannequin_m")]);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps a cursed mannequin still when the device asks for reduced motion", () => {
    stubReducedMotion();

    renderWithTorches([placed("cursed_mannequin_m")]);

    vi.advanceTimersByTime(end);

    expect(vi.getTimerCount()).toBe(0);
    expect(countDraws().renders).toBe(1);
  });
});

const barnItem: ISelectedItem = { id: "barn", type: "building" };
const swing = 750;

// The farmhouse of the test farm covers x 59-67 and y 12-16.
const onHouse: [number, number] = [62, 14];

// Robin's frames are 16 by 32, and her shadow is smaller.
const countRobins = () =>
  drawnCalls().filter(
    ([image, , , width, height]) =>
      image instanceof HTMLImageElement &&
      image.src.includes(atlasUrls.robin) &&
      width === 16 &&
      height === 32,
  ).length;

function renderBuildFarm(selectedItem?: ISelectedItem, startDate = 1) {
  const [date, setDate] = createSignal(startDate);
  const [item, setItem] = createSignal(selectedItem);

  render(() => (
    <Farm
      currentFarm="riverland"
      date={date()}
      images={mockImages}
      selectedItem={item()}
      zoom={1}
    />
  ));

  return { canvas: farmCanvas(), setDate, setItem };
}

function clickTile(canvas: HTMLElement, [x, y]: [number, number], button = 0) {
  const point = { clientX: x * 16 + 8, clientY: y * 16 + 8 };

  fireEvent.mouseDown(canvas, { ...point, button });
  fireEvent.mouseUp(canvas, { ...point, button });
}

describe("the build animation", () => {
  it("puts the building in the plan at once, and plays the site with Robin's hammer, 1 swing for each stage", () => {
    const farm = renderBuildFarm(barnItem);

    clickTile(farm.canvas, [10, 10]);

    expect(buildings()).toEqual([
      { buildingId: "barn", datePlaced: 1, x: 10, y: 10 },
    ]);
    expect(countRobins()).toBeGreaterThan(0);

    const renders = countDraws().renders;

    vi.advanceTimersByTime(74);

    expect(countDraws().renders).toBe(renders);

    vi.advanceTimersByTime(1);

    expect(countDraws().renders).toBe(renders + 1);

    vi.advanceTimersByTime(2 * swing - 76);

    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(1);

    expect(countRobins()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("builds the plan list again at each frame change of Robin's swings: 24, 25, 26, 27 and again, and keeps the map list", () => {
    const farm = renderBuildFarm(barnItem);

    clickTile(farm.canvas, [10, 10]);

    const renders = countDraws().renders;
    const planBuilds = countBuilds().plan;

    [75, 75, 300, 300, 75].forEach((step) => {
      vi.advanceTimersByTime(step);
    });

    expect(countDraws().renders).toBe(renders + 5);
    expect(countBuilds()).toEqual({ map: 1, plan: planBuilds + 5 });
  });

  it("plays also when the device asks for reduced motion", () => {
    stubReducedMotion();
    const farm = renderBuildFarm(barnItem);

    clickTile(farm.canvas, [10, 10]);

    const renders = countDraws().renders;

    vi.advanceTimersByTime(75);

    expect(countDraws().renders).toBe(renders + 1);

    vi.advanceTimersByTime(2 * swing);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("plays the 2 site stages and 1 stage for each upgrade of a chain on grass", () => {
    const farm = renderBuildFarm({ id: "deluxe_barn", type: "building" });

    clickTile(farm.canvas, [10, 10]);
    vi.advanceTimersByTime(4 * swing - 1);

    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(1);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("plays 1 stage with no Robin for an upgrade click", () => {
    setBuildings([{ buildingId: "barn", datePlaced: 0, x: 10, y: 10 }]);
    const farm = renderBuildFarm({ id: "big_barn", type: "building" });

    clickTile(farm.canvas, [12, 12]);

    expect(buildings()[0].upgrades).toEqual([
      { buildingId: "big_barn", datePlaced: 1 },
    ]);
    expect(countRobins()).toBe(0);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(swing);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("plays Robin at the house wall for each level of a house upgrade", () => {
    const farm = renderBuildFarm({ id: "2", type: "houseUpgrade" });

    clickTile(farm.canvas, onHouse);

    expect(houseUpgrades()).toEqual([
      { datePlaced: 1, level: 1 },
      { datePlaced: 1, level: 2 },
    ]);
    expect(countRobins()).toBeGreaterThan(0);

    vi.advanceTimersByTime(2 * swing);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("plays no animation for a building with no site", () => {
    const farm = renderBuildFarm({ id: "junimo_hut", type: "building" });

    clickTile(farm.canvas, [10, 10]);

    expect(buildings()).toHaveLength(1);
    expect(countRobins()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("plays many animations at the same time, each with its own Robin", () => {
    const farm = renderBuildFarm(barnItem);

    clickTile(farm.canvas, [10, 10]);
    vi.advanceTimersByTime(100);
    clickTile(farm.canvas, [40, 30]);
    vi.advanceTimersByTime(50);

    expect(buildings()).toHaveLength(2);
    expect(countRobins()).toBe(2);
  });

  it("does not play when a plan opens, or when the date changes", () => {
    setBuildings([{ buildingId: "barn", datePlaced: 1, x: 10, y: 10 }]);
    setHouseUpgrades([{ datePlaced: 1, level: 1 }]);
    const farm = renderBuildFarm();

    expect(vi.getTimerCount()).toBe(0);
    expect(countRobins()).toBe(0);

    farm.setDate(2);

    expect(vi.getTimerCount()).toBe(0);
    expect(countRobins()).toBe(0);
  });

  it("stops at once when the date changes, and does not come back with the date", () => {
    const farm = renderBuildFarm(barnItem);

    clickTile(farm.canvas, [10, 10]);
    vi.advanceTimersByTime(100);
    farm.setDate(2);
    farm.setDate(1);

    expect(countRobins()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops at once when the building is erased", () => {
    const farm = renderBuildFarm(barnItem);

    clickTile(farm.canvas, [10, 10]);
    vi.advanceTimersByTime(100);
    farm.setItem({ id: "pick-axe", type: "tool" });
    clickTile(farm.canvas, [12, 12]);
    fireEvent.mouseMove(farm.canvas, { clientX: 8, clientY: 8 });

    expect(buildings()).toEqual([]);
    expect(countRobins()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
