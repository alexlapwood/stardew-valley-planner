import { createComputed, createRoot } from "solid-js";

import { noChange, type TNextChange } from "../../helpers/mapFrames";
import { farmClock } from "../../state/farmClock";
import { prismaticTime } from "../../state/prismaticTime";
import { createFarmClock } from "./Farm.clock";

const still = () => noChange;
const every200: TNextChange = (time) => (Math.floor(time / 200) + 1) * 200;

function startFarm(map: TNextChange = noChange) {
  return createRoot((dispose) => {
    const { clock } = createFarmClock({
      build: still,
      map: () => map,
      plan: still,
    });
    const ticks: number[] = [];

    createComputed(() => {
      ticks.push(clock.time());
    });

    return { clock, dispose, ticks: () => ticks.slice(1) };
  });
}

describe("the clock of the farm", () => {
  it("is the clock of the side panel until the farm goes", () => {
    const farm = startFarm();

    expect(farmClock()).toBe(farm.clock);

    farm.dispose();

    expect(farmClock()).toBeUndefined();
  });

  it("leaves the clock of a newer farm to the side panel when an older farm goes", () => {
    const older = startFarm();
    const newer = startFarm();

    older.dispose();

    expect(farmClock()).toBe(newer.clock);

    newer.dispose();

    expect(farmClock()).toBeUndefined();
  });
});

describe("the ticks of the farm for the prismatic pieces of the side panel", () => {
  const disposers: (() => void)[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  });

  afterEach(() => {
    disposers.splice(0).forEach((dispose) => {
      dispose();
    });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("tick a still farm at each prismatic frame only while a piece watches", () => {
    const farm = startFarm();

    disposers.push(farm.dispose);
    vi.advanceTimersByTime(250);

    const unwatch = prismaticTime.watch();

    vi.advanceTimersByTime(300);
    unwatch();
    vi.advanceTimersByTime(500);

    expect(farm.ticks()).toEqual([300, 400, 500]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("are the ticks of a farm that moves each 200 ms, so that the pieces add no tick of their own", () => {
    const farm = startFarm(every200);
    const times: number[] = [];

    disposers.push(farm.dispose, prismaticTime.watch());
    createRoot((dispose) => {
      disposers.push(dispose);
      createComputed(() => {
        times.push(prismaticTime.time());
      });
    });
    vi.advanceTimersByTime(1000);

    expect(farm.ticks()).toEqual([200, 400, 600, 800, 1000]);
    expect(times).toEqual([0, 200, 400, 600, 800, 1000]);
  });
});
