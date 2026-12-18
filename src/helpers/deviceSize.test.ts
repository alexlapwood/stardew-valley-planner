import { createRoot } from "solid-js";

import {
  createDeviceSize,
  deviceSizeWait,
  type IPixelSize,
  measureDeviceSize,
} from "./deviceSize";

class FakeResizeObserver {
  static observers: FakeResizeObserver[] = [];

  readonly targets = new Set<Element>();

  constructor(readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.observers.push(this);
  }

  disconnect() {
    this.targets.clear();
  }

  observe(target: Element) {
    this.targets.add(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }
}

interface IFakeQuery {
  listeners: Set<() => void>;
  media: string;
}

let queries: IFakeQuery[] = [];
let rect: IPixelSize = { height: 112, width: 160 };

function stubScreen(ratio: number) {
  queries = [];
  FakeResizeObserver.observers = [];
  vi.stubGlobal("devicePixelRatio", ratio);
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal("matchMedia", (media: string) => {
    const listeners = new Set<() => void>();
    const query = {
      addEventListener: (_: string, listener: () => void) => {
        listeners.add(listener);
      },
      listeners,
      media,
      removeEventListener: (_: string, listener: () => void) => {
        listeners.delete(listener);
      },
    };

    queries.push(query);

    return query;
  });
}

function makeBox(parent: Element = document.body) {
  const box = document.createElement("div");

  box.style.width = "160px";
  parent.append(box);

  const measure = vi
    .spyOn(box, "getBoundingClientRect")
    .mockImplementation(() => ({ ...rect, x: 0, y: 0 }) as DOMRect);

  return { box, measure };
}

const roots: (() => void)[] = [];

function watch(box: Element | undefined) {
  return createRoot((dispose) => {
    roots.push(dispose);

    return { dispose, size: createDeviceSize(() => box) };
  });
}

function resizeBox() {
  for (const observer of FakeResizeObserver.observers) {
    observer.callback([], observer);
  }
}

beforeEach(() => {
  rect = { height: 112, width: 160 };
  stubScreen(1);
  vi.useFakeTimers();
});

afterEach(() => {
  roots.splice(0).forEach((dispose) => {
    dispose();
  });
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("measureDeviceSize", () => {
  it.each([
    [1, { height: 112, scale: 1, width: 160 }],
    [1.25, { height: 140, scale: 1.25, width: 200 }],
    [1.5, { height: 168, scale: 1.5, width: 240 }],
    [2, { height: 224, scale: 2, width: 320 }],
  ])("gives the size on screen at a pixel ratio of %d", (ratio, size) => {
    const { box } = makeBox();

    vi.stubGlobal("devicePixelRatio", ratio);

    expect(measureDeviceSize(box)).toEqual(size);
  });

  it("has the transforms around the element, as the rect has them, and the computed width has not", () => {
    const { box } = makeBox();

    rect = { height: 112 * 1.6 * 1.1, width: 160 * 1.6 * 1.1 };
    vi.stubGlobal("devicePixelRatio", 1.25);

    const size = measureDeviceSize(box);

    expect(size?.width).toBeCloseTo(352, 9);
    expect(size?.height).toBeCloseTo(246.4, 9);
    expect(size?.scale).toBeCloseTo(2.2, 9);
  });

  it("gives no size for an element that is not on screen", () => {
    const { box } = makeBox();

    box.style.width = "";

    expect(measureDeviceSize(box)).toBeUndefined();

    box.style.width = "160px";
    rect = { height: 0, width: 0 };

    expect(measureDeviceSize(box)).toBeUndefined();
  });
});

describe("createDeviceSize", () => {
  it("measures the element when it mounts", () => {
    const { box } = makeBox();

    vi.stubGlobal("devicePixelRatio", 1.5);

    expect(watch(box).size()).toEqual({ height: 168, scale: 1.5, width: 240 });
  });

  it("changes only when nothing changed for a while, with the size at that time", () => {
    const { box, measure } = makeBox();
    const { size } = watch(box);

    for (const width of [200, 240, 280]) {
      rect = { height: 112, width };
      window.dispatchEvent(new Event("resize"));
      vi.advanceTimersByTime(deviceSizeWait - 1);
    }

    expect(size()).toEqual({ height: 112, scale: 1, width: 160 });
    expect(measure).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);

    expect(size()).toEqual({ height: 112, scale: 1.75, width: 280 });
    expect(measure).toHaveBeenCalledTimes(2);
  });

  it("keeps the same size object when a change gives the same size", () => {
    const { box } = makeBox();
    const { size } = watch(box);
    const first = size();

    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(deviceSizeWait);

    expect(size()).toBe(first);
  });

  it("measures again when the box resizes", () => {
    const { box } = makeBox();
    const { size } = watch(box);

    expect(FakeResizeObserver.observers[0]?.targets).toEqual(new Set([box]));

    rect = { height: 50, width: 60 };
    box.style.width = "60px";
    resizeBox();
    vi.advanceTimersByTime(deviceSizeWait);

    expect(size()).toEqual({ height: 50, scale: 1, width: 60 });
  });

  it("measures again after a transition of an element around it ends, and not of another element", () => {
    const farm = document.createElement("div");
    const other = document.createElement("div");

    document.body.append(farm, other);

    const { box, measure } = makeBox(farm);
    const { size } = watch(box);

    rect = { height: 112 * 1.1, width: 160 * 1.1 };
    other.dispatchEvent(new Event("transitionend", { bubbles: true }));
    vi.advanceTimersByTime(deviceSizeWait);

    expect(measure).toHaveBeenCalledTimes(1);

    farm.dispatchEvent(new Event("transitionend", { bubbles: true }));
    vi.advanceTimersByTime(deviceSizeWait);

    expect(size()?.width).toBeCloseTo(176, 9);
    expect(size()?.height).toBeCloseTo(123.2, 9);
    expect(size()?.scale).toBeCloseTo(1.1, 9);
  });

  it("measures again when the pixel ratio changes, and then watches the new ratio", () => {
    const { box } = makeBox();
    const { size } = watch(box);

    expect(queries.map(({ media }) => media)).toEqual(["(resolution: 1dppx)"]);

    vi.stubGlobal("devicePixelRatio", 1.25);
    queries[0]?.listeners.forEach((listener) => {
      listener();
    });
    vi.advanceTimersByTime(deviceSizeWait);

    expect(size()).toEqual({ height: 140, scale: 1.25, width: 200 });
    expect(queries.map(({ media }) => media)).toEqual([
      "(resolution: 1dppx)",
      "(resolution: 1.25dppx)",
    ]);
    expect(queries.map(({ listeners }) => listeners.size)).toEqual([0, 1]);
  });

  it("stops all its watches and its wait when it goes", () => {
    const { box, measure } = makeBox();
    const { dispose } = watch(box);

    window.dispatchEvent(new Event("resize"));
    dispose();
    vi.advanceTimersByTime(deviceSizeWait);

    window.dispatchEvent(new Event("resize"));
    box.dispatchEvent(new Event("transitionend", { bubbles: true }));
    vi.advanceTimersByTime(deviceSizeWait);

    expect(measure).toHaveBeenCalledTimes(1);
    expect(FakeResizeObserver.observers[0]?.targets.size).toBe(0);
    expect(queries[0]?.listeners.size).toBe(0);
  });

  it("measures nothing when there is no element", () => {
    const { size } = watch(undefined);

    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(deviceSizeWait);

    expect(size()).toBeUndefined();
  });
});
