import { createRoot, createSignal } from "solid-js";

import { createFarmClock } from "../components/Farm/Farm.clock";
import { noChange } from "../helpers/mapFrames";
import { usePrismaticTime } from "./usePrismaticTime";

const disposers: (() => void)[] = [];

function inRoot<T>(make: () => T) {
  return createRoot((dispose) => {
    disposers.push(dispose);

    return make();
  });
}

const mountShown = () =>
  createRoot((dispose) => ({
    dispose,
    time: usePrismaticTime(() => true),
  }));

const still = () => noChange;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  inRoot(() => createFarmClock({ build: still, map: still, plan: still }));
});

afterEach(() => {
  disposers.splice(0).forEach((dispose) => {
    dispose();
  });
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("usePrismaticTime", () => {
  it("gives all the shown pieces the time of the ticks of the farm, which a still farm gives them from 1 timer", () => {
    vi.advanceTimersByTime(1234);

    expect(vi.getTimerCount()).toBe(0);

    const times = [1, 2, 3].map(() =>
      inRoot(() => usePrismaticTime(() => true)),
    );

    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(66);

    expect(times.map((time) => time())).toEqual([1300, 1300, 1300]);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("keeps the time of a piece while it is hidden, with no tick of a still farm, so that it does not draw again", () => {
    const [isShown, setIsShown] = createSignal(true);
    const time = inRoot(() => usePrismaticTime(isShown));

    vi.advanceTimersByTime(250);

    expect(time()).toBe(200);

    setIsShown(false);
    vi.advanceTimersByTime(500);

    expect([time(), vi.getTimerCount()]).toEqual([200, 0]);

    setIsShown(true);
    vi.advanceTimersByTime(50);

    expect([time(), vi.getTimerCount()]).toEqual([800, 1]);
  });

  it("sets no timer for a piece that was never shown", () => {
    const time = inRoot(() => usePrismaticTime(() => false));

    vi.advanceTimersByTime(500);

    expect([time(), vi.getTimerCount()]).toEqual([0, 0]);
  });

  it("stops the ticks of a still farm when the last shown piece goes", () => {
    const first = mountShown();
    const second = mountShown();

    first.dispose();
    vi.advanceTimersByTime(150);

    expect([second.time(), vi.getTimerCount()]).toEqual([100, 1]);

    second.dispose();

    expect(vi.getTimerCount()).toBe(0);
  });
});
