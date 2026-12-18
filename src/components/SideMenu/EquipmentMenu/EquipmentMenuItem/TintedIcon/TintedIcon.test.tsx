import { render } from "@solidjs/testing-library";
import { createRoot } from "solid-js";

import { thing } from "../../../../../__mocks__/testHolders";
import {
  iconRenderer,
  looksOf,
  signFrontSprites,
} from "../../../../../__mocks__/testIcons";
import { stubIntersections } from "../../../../../__mocks__/testIntersections";
import { installTestRenderer } from "../../../../../__mocks__/testRenderer";
import { items } from "../../../../../data/game/items.json";
import { noChange, type TNextChange } from "../../../../../helpers/mapFrames";
import { getFrameColour } from "../../../../../helpers/prismaticColour";
import { setFarmClock } from "../../../../../state/farmClock";
import { createFarmClock } from "../../../../Farm/Farm.clock";
import TintedIcon from "./TintedIcon";

const disposers: (() => void)[] = [];
const renderers = installTestRenderer();
const still = () => noChange;
const every200: TNextChange = (time) => (Math.floor(time / 200) + 1) * 200;

function startFarmClock(map: TNextChange = noChange) {
  return createRoot((dispose) => {
    disposers.push(dispose);

    return createFarmClock({ build: still, map: () => map, plan: still }).clock;
  });
}

function renderIcon(equipmentId: string, skin = equipmentId) {
  const atlas = document.createElement("canvas");
  const sprite = items[equipmentId].skins[skin]?.icon;

  if (sprite === undefined) {
    throw new Error(`${equipmentId} has no skin ${skin}.`);
  }

  const { container, unmount } = render(() => (
    <TintedIcon
      itemsImage={atlas}
      sprite={sprite}
      thing={{ equipmentId, skin }}
    />
  ));
  const canvas = container.querySelector("canvas");

  if (canvas === null) {
    throw new Error("The icon has no canvas.");
  }

  return {
    atlas,
    renderer: iconRenderer(renderers, canvas),
    sprite,
    unmount,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});

afterEach(() => {
  disposers.splice(0).forEach((dispose) => {
    dispose();
  });
  setFarmClock(undefined);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a prismatic icon in the side panel", () => {
  it("has no timer of its own: all the prismatic icons tick with the clock of the farm", () => {
    startFarmClock();
    renderIcon("prismatic_pants");
    renderIcon("prismatic_shirt", "prismatic_shirt_1223");
    renderIcon("magic_turban");
    renderIcon("prismatic_pants");

    expect(vi.getTimerCount()).toBe(1);
  });

  it("draws only on the ticks of a farm that moves each 200 ms, so that it adds no frame of its own", () => {
    const clock = startFarmClock(every200);
    const { renderer } = renderIcon("prismatic_pants");
    const drawnAt: number[] = [];
    const render = renderer.render.bind(renderer);

    vi.spyOn(renderer, "render").mockImplementation((time) => {
      drawnAt.push(clock.time());
      render(time);
    });
    vi.advanceTimersByTime(1000);

    expect(drawnAt).toEqual([200, 400, 600, 800, 1000]);
    expect(renderer.drawn().at(-1)?.colour).toEqual(getFrameColour(10));
  });

  it.each(["prismatic_pants", "magic_turban"])(
    "changes the colour of the %s only while it is on the screen, with no tick of a still farm and no draw while no prismatic icon is",
    (equipmentId) => {
      const screen = stubIntersections();
      const clock = startFarmClock();
      const { atlas, renderer } = renderIcon(equipmentId);
      const signAt = (time: number) =>
        looksOf(
          signFrontSprites(
            atlas,
            thing(equipmentId, { x: 0, y: 0 }, 0, { slot: "held" }),
            time,
          ),
        );
      const renders = () => renderer.callsOf("render").length;

      vi.advanceTimersByTime(250);

      expect(vi.getTimerCount()).toBe(0);
      expect(looksOf(renderer.drawn())).toEqual(signAt(0));

      screen.setOnScreen(renderer.canvas, true);
      vi.advanceTimersByTime(50);

      expect(vi.getTimerCount()).toBe(1);
      expect(looksOf(renderer.drawn())).toEqual(signAt(300));

      screen.setOnScreen(renderer.canvas, false);

      const drawn = renders();

      vi.advanceTimersByTime(1000);

      expect([vi.getTimerCount(), renders()]).toEqual([0, drawn]);

      screen.setOnScreen(renderer.canvas, true);
      vi.advanceTimersByTime(100);

      expect(clock.now()).toBe(1400);
      expect(looksOf(renderer.drawn())).toEqual(signAt(1400));
    },
  );

  it("draws 1 time for each new colour, in the multiply colour of the frame", () => {
    const screen = stubIntersections();

    startFarmClock();

    const { renderer } = renderIcon("prismatic_pants");

    screen.setOnScreen(renderer.canvas, true);

    const drawn = renderer.callsOf("render").length;
    const colours = [99, 1, 100, 100].map((step) => {
      vi.advanceTimersByTime(step);

      return renderer.drawn().at(-1)?.colour;
    });

    expect(colours).toEqual([
      getFrameColour(0),
      getFrameColour(1),
      getFrameColour(2),
      getFrameColour(3),
    ]);
    expect(renderer.callsOf("render")).toHaveLength(drawn + 3);
  });

  it("keeps a Prismatic hat in the first colour of the still map, with no timer, while the device asks for reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({
      addEventListener: vi.fn(),
      matches: true,
      removeEventListener: vi.fn(),
    }));

    startFarmClock();
    vi.advanceTimersByTime(4500);

    const { atlas, renderer } = renderIcon("magic_turban");
    const hat = thing("magic_turban", { x: 0, y: 0 }, 0, { slot: "held" });

    vi.advanceTimersByTime(3000);

    expect(vi.getTimerCount()).toBe(0);
    expect(looksOf(renderer.drawn())).toEqual(
      looksOf(signFrontSprites(atlas, hat, 0)),
    );
  });

  it("does not watch the screen for a dyed piece that is not prismatic", () => {
    const screen = stubIntersections();

    startFarmClock();
    renderIcon("backpack_shirt");

    expect([screen.observed(), vi.getTimerCount()]).toEqual([[], 0]);
  });

  it("draws on a canvas of 1 pixel for each pixel of its sprite, with no map", () => {
    startFarmClock();

    const { renderer, sprite } = renderIcon("magic_turban");
    const [scene] = renderer.callsOf("setScene");

    expect(renderer.callsOf("setView").at(-1)?.view).toEqual({
      height: sprite[3],
      width: sprite[2],
    });
    expect(scene?.sprites.map.sprites).toEqual([]);
  });

  it("lets go of its renderer when it leaves the panel", () => {
    startFarmClock();

    const { renderer, unmount } = renderIcon("magic_turban");

    unmount();

    expect(renderer.callsOf("dispose")).toHaveLength(1);
  });
});
