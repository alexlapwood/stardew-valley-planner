import { createRoot, createSignal } from "solid-js";

import { createMapClock, type IMapClock } from "./mapClock";
import { noChange } from "./mapFrames";
import { createPrismaticTime } from "./prismaticTime";

const disposers: (() => void)[] = [];

const startMapClock = () =>
  createRoot((dispose) => {
    disposers.push(dispose);

    return createMapClock(() => noChange);
  });

function keepWatching(watch: () => () => void) {
  disposers.push(watch());
}

type TQueryListener = (event: { matches: boolean }) => void;

function stubReducedMotion(matches: boolean) {
  const listeners = new Set<TQueryListener>();
  const query = {
    addEventListener: (_: string, listener: TQueryListener) => {
      listeners.add(listener);
    },
    matches,
    removeEventListener: (_: string, listener: TQueryListener) => {
      listeners.delete(listener);
    },
  };

  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );

  return (value: boolean) => {
    query.matches = value;
    listeners.forEach((listener) => {
      listener({ matches: value });
    });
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
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("createPrismaticTime", () => {
  it("follows the clock of the map from the start of each prismatic frame, with 1 timer for all the pieces that watch it", () => {
    const clock = startMapClock();

    vi.advanceTimersByTime(1234);

    const { time, watch } = createPrismaticTime(() => clock);

    keepWatching(watch);
    keepWatching(watch);
    keepWatching(watch);

    expect(time()).toBe(1200);
    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(65);

    expect(time()).toBe(1200);

    vi.advanceTimersByTime(1);

    expect(time()).toBe(1300);

    vi.advanceTimersByTime(250);

    expect([clock.now(), time()]).toEqual([1550, 1500]);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("has no timer while no piece watches it, and stops when the last piece stops", () => {
    const clock = startMapClock();
    const { time, watch } = createPrismaticTime(() => clock);

    vi.advanceTimersByTime(500);

    expect([time(), vi.getTimerCount()]).toEqual([0, 0]);

    const unwatchFirst = watch();
    const unwatchSecond = watch();

    unwatchFirst();

    expect([time(), vi.getTimerCount()]).toEqual([500, 1]);

    unwatchSecond();
    vi.advanceTimersByTime(500);

    expect([time(), vi.getTimerCount()]).toEqual([500, 0]);

    keepWatching(watch);

    expect([time(), vi.getTimerCount()]).toEqual([1000, 1]);
  });

  it("stays at 0, the time of the still map, with no timer, while the device asks for reduced motion", () => {
    const setReducedMotion = stubReducedMotion(true);
    const clock = startMapClock();

    vi.advanceTimersByTime(4500);

    const { time, watch } = createPrismaticTime(() => clock);

    keepWatching(watch);

    expect([time(), vi.getTimerCount()]).toEqual([0, 0]);

    setReducedMotion(false);

    expect([time(), vi.getTimerCount()]).toEqual([4500, 1]);

    setReducedMotion(true);

    expect([time(), vi.getTimerCount()]).toEqual([0, 0]);
  });

  it("stays at 0 with no timer until there is a map", () => {
    const [clock, setClock] = createSignal<IMapClock>();
    const { time, watch } = createPrismaticTime(clock);

    keepWatching(watch);
    vi.advanceTimersByTime(500);

    expect([time(), vi.getTimerCount()]).toEqual([0, 0]);

    const mapClock = startMapClock();

    vi.advanceTimersByTime(300);
    setClock(mapClock);

    expect([time(), vi.getTimerCount()]).toEqual([300, 1]);
  });
});
