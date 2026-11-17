import { render } from "@solidjs/testing-library";
import { createRoot, createSignal } from "solid-js";

import { drawnBox } from "../../../../../__helpers__/panelIcon";
import { withRealAtlases } from "../../../../../__mocks__/testAtlasAlpha";
import {
  recordCanvases,
  signFrontDraws,
} from "../../../../../__mocks__/testCanvases";
import { thing } from "../../../../../__mocks__/testHolders";
import { items } from "../../../../../data/game/items.json";
import type { TAlphaReader } from "../../../../../helpers/atlasAlpha";
import { iconTargetSize } from "../../../../../helpers/iconFit";
import { createMapClock } from "../../../../../helpers/mapClock";
import { noChange } from "../../../../../helpers/mapFrames";
import { getFrameColour } from "../../../../../helpers/prismaticColour";
import { renderEquipmentToContext } from "../../../../../helpers/renderEquipment";
import { renderHeldToContext } from "../../../../../helpers/renderHeld";
import { setAtlasAlphaReader } from "../../../../../state/atlasAlpha";
import { setFarmClock } from "../../../../../state/farmClock";
import EquipmentIcon from "./EquipmentIcon";

const dye: IDyeColor = { blue: 255, green: 255, red: 0 };
const partClear = [255, 255, 255, 109];
const tile = { x: 2, y: 3 };

function skinOf(equipmentId: string, skinKey: string) {
  const skin = items[equipmentId].skins[skinKey];

  if (skin === undefined) {
    throw new Error(`${equipmentId} has no skin ${skinKey}.`);
  }

  return skin;
}

function renderIcon(
  equipmentId: string,
  skinKey = equipmentId,
  iconDye?: IDyeColor,
) {
  const atlas = document.createElement("canvas");
  const { container } = render(() => (
    <EquipmentIcon
      date={0}
      dye={iconDye}
      equipmentId={equipmentId}
      itemsImage={atlas}
      skin={skinOf(equipmentId, skinKey)}
      skinKey={skinKey}
    />
  ));
  const box = container.firstElementChild;

  if (!(box instanceof HTMLElement)) {
    throw new TypeError("The icon has no box.");
  }

  return { atlas, box };
}

function canvasIn(box: HTMLElement) {
  const canvas = box.querySelector("canvas");

  if (canvas === null) {
    throw new Error("The icon has no canvas.");
  }

  return canvas;
}

const onSign = (equipmentId: string, skin = equipmentId) =>
  thing(equipmentId, { x: 0, y: 0 }, 0, { skin, slot: "held" });

const isSameSource = (icon: unknown[][], sign: unknown[][]) =>
  icon.length === sign.length &&
  icon.every(
    (draw, index) =>
      draw[0] === sign[index]?.[0] &&
      draw.slice(1, 5).join() === sign[index]?.slice(1, 5).join(),
  );

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the size of an icon in the side panel", () => {
  withRealAtlases("items");

  it.each([
    ["a shirt", "shirt", "shirt_1001", undefined, ".sprite"],
    ["a dyed shirt", "backpack_shirt", "backpack_shirt", dye, "canvas"],
    [
      "a prismatic shirt",
      "prismatic_shirt",
      "prismatic_shirt_1223",
      undefined,
      "canvas",
    ],
  ])(
    "draws the 8 px of %s at their own size, in the middle of the slot",
    (_, equipmentId, skinKey, iconDye, drawer) => {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

      const { box } = renderIcon(equipmentId, skinKey, iconDye);

      expect(box.querySelector(`:scope > div ${drawer}`)).not.toBeNull();
      expect(drawnBox(box, [0, 0, 8, 8])).toEqual([4, 4, 8, 8]);
    },
  );

  it("grows the Campfire from its 16 x 17 visible pixels, at the bottom of its 16 x 32 sprite, from half of its slot", () => {
    const { box } = renderIcon("campfire", "campfire_146");
    const [left, top, width, height] = drawnBox(box, [0, 15, 16, 17]);

    expect([left, top]).toEqual([
      expect.closeTo((16 - width) / 2),
      expect.closeTo((16 - iconTargetSize) / 2),
    ]);
    expect([width, height]).toEqual([
      expect.closeTo((16 * iconTargetSize) / 17),
      expect.closeTo(iconTargetSize),
    ]);
  });

  it("keeps the size of the game for a shirt on a sign, 0.75 of its 8 px, and for a Campfire on the map", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    const { atlas } = renderIcon("shirt", "shirt_1001");
    const map: unknown[][] = [];
    const context = {
      drawImage: (...args: unknown[]) => map.push(args),
    } as unknown as CanvasRenderingContext2D;

    renderEquipmentToContext(context, atlas, thing("campfire", tile, 0), {
      date: 0,
    });

    expect(signFrontDraws(atlas, onSign("shirt", "shirt_1001"))).toEqual([
      [atlas, ...skinOf("shirt", "shirt_1001").icon, 5, -5, 6, 6],
    ]);
    expect(map).toEqual([
      [atlas, ...skinOf("campfire", "campfire_146").icon, 32, 32, 16, 32],
    ]);
  });
});

describe("the icon of a seasonal row on a new date", () => {
  afterEach(() => {
    setAtlasAlphaReader(() => undefined);
  });

  it("fits the icon again only when a new season changes its look", () => {
    const readAlpha = vi.fn<TAlphaReader>(() => undefined);
    const [date, setDate] = createSignal(0);
    const skinKey = "seasonal_plant_184";

    setAtlasAlphaReader(readAlpha);
    render(() => (
      <EquipmentIcon
        date={date()}
        equipmentId="seasonal_plant"
        itemsImage={document.createElement("canvas")}
        skin={skinOf("seasonal_plant", skinKey)}
        skinKey={skinKey}
      />
    ));
    readAlpha.mockClear();
    setDate(27);

    expect(readAlpha).not.toHaveBeenCalled();

    setDate(28);

    expect(readAlpha).toHaveBeenCalled();
  });
});

describe("a prismatic piece in the side panel", () => {
  const disposers: (() => void)[] = [];

  function startFarmClock() {
    return createRoot((dispose) => {
      disposers.push(dispose);

      const clock = createMapClock(() => noChange);

      setFarmClock(clock);

      return clock;
    });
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
    vi.unstubAllGlobals();
  });

  it.each([
    [
      "shirt: its plain front, then its mask front",
      "prismatic_shirt",
      "prismatic_shirt_1223",
    ],
    [
      "pants: their sprite before the colour",
      "prismatic_pants",
      "prismatic_pants",
    ],
  ])(
    "draws the %s from the same copies as a sign at the time of the map, so a part-clear pixel has the colour of the sign",
    (_, equipmentId, skinKey) => {
      const canvases = recordCanvases(partClear);

      startFarmClock();
      vi.advanceTimersByTime(4550);

      const { atlas, box } = renderIcon(equipmentId, skinKey);
      const icon = canvases.of(canvasIn(box)).draws;
      const sign = signFrontDraws(atlas, onSign(equipmentId, skinKey), 4550);
      const tint = icon.at(-1)?.[0];

      expect(isSameSource(icon, sign)).toBe(true);
      expect(
        tint instanceof HTMLCanvasElement ? canvases.of(tint).pixels : [],
      ).toEqual([[...getFrameColour(45), 109]]);
    },
  );

  it("changes colour with the clock of the map at each prismatic frame, as a sign does", () => {
    const canvases = recordCanvases();
    const clock = startFarmClock();
    const { atlas, box } = renderIcon("prismatic_pants");
    const isAsSign = () =>
      isSameSource(
        canvases.of(canvasIn(box)).draws,
        signFrontDraws(atlas, onSign("prismatic_pants"), clock.now()),
      );
    const tintColour = () => {
      const tint = canvases.of(canvasIn(box)).draws.at(-1)?.[0];

      return tint instanceof HTMLCanvasElement
        ? canvases.of(tint).pixels.at(-1)?.slice(0, 3)
        : undefined;
    };
    const seen = [99, 1, 4400, 4500].map((step) => {
      vi.advanceTimersByTime(step);

      return [clock.now(), isAsSign(), tintColour()];
    });

    expect(seen).toEqual([
      [99, true, getFrameColour(0)],
      [100, true, getFrameColour(1)],
      [4500, true, getFrameColour(45)],
      [9000, true, getFrameColour(0)],
    ]);
  });

  it("stays in the first colour of the still map, with no timer, while the device asks for reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({
      addEventListener: vi.fn(),
      matches: true,
      removeEventListener: vi.fn(),
    }));

    const canvases = recordCanvases();

    startFarmClock();
    vi.advanceTimersByTime(4500);

    const { atlas, box } = renderIcon("prismatic_pants");

    vi.advanceTimersByTime(3000);

    expect(vi.getTimerCount()).toBe(0);
    expect(
      isSameSource(
        canvases.of(canvasIn(box)).draws,
        signFrontDraws(atlas, onSign("prismatic_pants"), 0),
      ),
    ).toBe(true);
  });

  it.each(["magic_turban", "magic_cowboy_hat"])(
    "draws the %s from the copy that the map tints for it on Rarecrow #126 at the time of the map, so a part-clear pixel has the colour of the map",
    (equipmentId) => {
      const canvases = recordCanvases(partClear);
      const map: unknown[][] = [];
      const context = {
        drawImage: (...args: unknown[]) => map.push(args),
      } as unknown as CanvasRenderingContext2D;

      startFarmClock();
      vi.advanceTimersByTime(4550);

      const { atlas, box } = renderIcon(equipmentId);
      const icon = canvases.of(canvasIn(box)).draws;

      renderHeldToContext(
        context,
        atlas,
        thing(equipmentId, { x: 0, y: 0 }, 0, { slot: "hat" }),
        thing("scarecrow", { x: 0, y: 0 }, 0, { skin: "rarecrow_126" }),
        { date: 0, time: 4550 },
      );

      const tint = map[0]?.[0];

      expect(isSameSource(icon, map)).toBe(true);
      expect(
        tint instanceof HTMLCanvasElement ? canvases.of(tint).pixels : [],
      ).toEqual([[...getFrameColour(45), 109]]);
    },
  );
});
