import { createRoot, createSignal } from "solid-js";

import { createMapClock, type IMapClock } from "./mapClock";
import { noChange, type TNextChange } from "./mapFrames";
import { createPrismaticTime, withPrismaticFrames } from "./prismaticTime";

const disposers: (() => void)[] = [];

const every =
  (interval: number): TNextChange =>
  (time) =>
    (Math.floor(time / interval) + 1) * interval;

function inRoot<T>(make: () => T) {
  return createRoot((dispose) => {
    disposers.push(dispose);

    return make();
  });
}

const startMapClock = (nextChange: TNextChange) =>
  inRoot(() => createMapClock(() => nextChange));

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
  it("gives the start of the prismatic frame of the last tick of the clock of the map, with no timer of its own", () => {
    const clock = startMapClock(every(250));
    const { time, watch } = inRoot(() => createPrismaticTime(() => clock));

    disposers.push(watch());

    expect([time(), vi.getTimerCount()]).toEqual([0, 1]);

    const seen = [249, 1, 250, 250].map((step) => {
      vi.advanceTimersByTime(step);

      return time();
    });

    expect(seen).toEqual([0, 200, 500, 700]);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("says while a piece watches it", () => {
    const { isWatched, watch } = inRoot(() =>
      createPrismaticTime(() => undefined),
    );

    expect(isWatched()).toBe(false);

    const unwatchFirst = watch();
    const unwatchSecond = watch();

    unwatchFirst();

    expect(isWatched()).toBe(true);

    unwatchSecond();

    expect(isWatched()).toBe(false);
  });

  it("stays at 0, the time of the still map, while the device asks for reduced motion", () => {
    const setReducedMotion = stubReducedMotion(true);
    const clock = startMapClock(every(250));
    const { time } = inRoot(() => createPrismaticTime(() => clock));

    vi.advanceTimersByTime(4500);

    expect([time(), vi.getTimerCount()]).toEqual([0, 0]);

    setReducedMotion(false);
    vi.advanceTimersByTime(250);

    expect(time()).toBe(4700);

    setReducedMotion(true);

    expect([time(), vi.getTimerCount()]).toEqual([0, 0]);
  });

  it("stays at 0 until there is a map", () => {
    const [clock, setClock] = createSignal<IMapClock>();
    const { time } = inRoot(() => createPrismaticTime(clock));

    vi.advanceTimersByTime(500);

    expect(time()).toBe(0);

    setClock(startMapClock(every(250)));
    vi.advanceTimersByTime(300);

    expect(time()).toBe(200);
  });
});

describe("withPrismaticFrames", () => {
  it("ticks at each prismatic frame on a still map", () => {
    const nextChange = withPrismaticFrames(noChange);

    expect([0, 150, 1299].map(nextChange)).toEqual([100, 200, 1300]);
  });

  it("waits for a map that ticks before the frame after the next one ends", () => {
    const nextChange = withPrismaticFrames(every(200));

    expect([0, 250, 333].map(nextChange)).toEqual([200, 400, 400]);
  });

  it("ticks for the pieces when the map would leave them 2 frames behind", () => {
    const nextChange = withPrismaticFrames(every(300));

    expect([0, 100, 300].map(nextChange)).toEqual([100, 300, 400]);
  });
});
