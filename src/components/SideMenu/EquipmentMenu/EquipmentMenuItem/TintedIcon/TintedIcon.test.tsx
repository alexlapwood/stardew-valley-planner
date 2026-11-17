import { render } from "@solidjs/testing-library";
import { createRoot } from "solid-js";

import {
  recordCanvases,
  signFrontDraws,
} from "../../../../../__mocks__/testCanvases";
import { thing } from "../../../../../__mocks__/testHolders";
import { stubIntersections } from "../../../../../__mocks__/testIntersections";
import { items } from "../../../../../data/game/items.json";
import { createMapClock } from "../../../../../helpers/mapClock";
import { noChange } from "../../../../../helpers/mapFrames";
import { setFarmClock } from "../../../../../state/farmClock";
import TintedIcon from "./TintedIcon";

const disposers: (() => void)[] = [];

function isSameDraws(icon: unknown[][], sign: unknown[][]) {
  return (
    icon.length === sign.length &&
    icon.every(
      (draw, index) =>
        draw[0] === sign[index]?.[0] &&
        draw.slice(1, 5).join() === sign[index]?.slice(1, 5).join(),
    )
  );
}

function startFarmClock() {
  return createRoot((dispose) => {
    disposers.push(dispose);

    const clock = createMapClock(() => noChange);

    setFarmClock(clock);

    return clock;
  });
}

function renderIcon(equipmentId: string, skin = equipmentId) {
  const atlas = document.createElement("canvas");
  const sprite = items[equipmentId].skins[skin]?.icon;

  if (sprite === undefined) {
    throw new Error(`${equipmentId} has no skin ${skin}.`);
  }

  const { container } = render(() => (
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

  return { atlas, canvas };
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
  it("shares 1 timer with all the other prismatic icons", () => {
    recordCanvases();
    startFarmClock();
    renderIcon("prismatic_pants");
    renderIcon("prismatic_shirt", "prismatic_shirt_1223");
    renderIcon("magic_turban");
    renderIcon("prismatic_pants");

    expect(vi.getTimerCount()).toBe(1);
  });

  it.each(["prismatic_pants", "magic_turban"])(
    "changes the colour of the %s only while it is on the screen, with no timer while no prismatic icon is",
    (equipmentId) => {
      const screen = stubIntersections();
      const canvases = recordCanvases();
      const clock = startFarmClock();
      const { atlas, canvas } = renderIcon(equipmentId);
      const isAsSign = (time: number) =>
        isSameDraws(
          canvases.of(canvas).draws,
          signFrontDraws(
            atlas,
            thing(equipmentId, { x: 0, y: 0 }, 0, { slot: "held" }),
            time,
          ),
        );

      vi.advanceTimersByTime(250);

      expect([vi.getTimerCount(), isAsSign(0)]).toEqual([0, true]);

      screen.setOnScreen(canvas, true);

      expect([vi.getTimerCount(), isAsSign(200)]).toEqual([1, true]);

      screen.setOnScreen(canvas, false);

      const drawn = canvases.of(canvas).draws;

      vi.advanceTimersByTime(1000);

      expect(vi.getTimerCount()).toBe(0);
      expect(canvases.of(canvas).draws).toBe(drawn);

      screen.setOnScreen(canvas, true);

      expect([clock.now(), isAsSign(1200)]).toEqual([1250, true]);
    },
  );

  it("keeps a Prismatic hat in the first colour of the still map, with no timer, while the device asks for reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({
      addEventListener: vi.fn(),
      matches: true,
      removeEventListener: vi.fn(),
    }));

    const canvases = recordCanvases();

    startFarmClock();
    vi.advanceTimersByTime(4500);

    const { atlas, canvas } = renderIcon("magic_turban");
    const hat = thing("magic_turban", { x: 0, y: 0 }, 0, { slot: "held" });

    vi.advanceTimersByTime(3000);

    expect(vi.getTimerCount()).toBe(0);
    expect(
      isSameDraws(canvases.of(canvas).draws, signFrontDraws(atlas, hat, 0)),
    ).toBe(true);
  });

  it("does not watch the screen for a dyed piece that is not prismatic", () => {
    const screen = stubIntersections();

    recordCanvases();
    startFarmClock();
    renderIcon("backpack_shirt");

    expect([screen.observed(), vi.getTimerCount()]).toEqual([[], 0]);
  });
});
