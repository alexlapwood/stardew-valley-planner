import { createRoot, createSignal } from "solid-js";

import { stubIntersections } from "../__mocks__/testIntersections";
import { useIsVisible } from "./useIsVisible";

const disposers: (() => void)[] = [];

function inRoot<T>(make: () => T) {
  return createRoot((dispose) => {
    disposers.push(dispose);

    return make();
  });
}

afterEach(() => {
  disposers.splice(0).forEach((dispose) => {
    dispose();
  });
  vi.unstubAllGlobals();
});

describe("useIsVisible", () => {
  it("is visible while the element is on the screen", () => {
    const screen = stubIntersections();
    const element = document.createElement("canvas");
    const isVisible = inRoot(() => useIsVisible(() => element));

    expect([isVisible(), screen.observed()]).toEqual([false, [element]]);

    screen.setOnScreen(element, true);

    expect(isVisible()).toBe(true);

    screen.setOnScreen(element, false);

    expect(isVisible()).toBe(false);
  });

  it("is not visible, and stops watching, when the element goes or the owner goes", () => {
    const screen = stubIntersections();
    const element = document.createElement("canvas");
    const [watched, setWatched] = createSignal<Element | undefined>(element);
    const isVisible = inRoot(() => useIsVisible(watched));

    screen.setOnScreen(element, true);
    setWatched(undefined);

    expect([isVisible(), screen.observed()]).toEqual([false, []]);

    setWatched(element);
    disposers.splice(0).forEach((dispose) => {
      dispose();
    });

    expect(screen.observed()).toEqual([]);
  });

  it("takes each element as visible where there is no IntersectionObserver", () => {
    const isVisible = inRoot(() => useIsVisible(() => undefined));

    expect(isVisible()).toBe(true);
  });
});
