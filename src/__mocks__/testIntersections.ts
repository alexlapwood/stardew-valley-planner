type TIntersectionCallback = (
  entries: Pick<IntersectionObserverEntry, "isIntersecting">[],
) => void;

interface IObserverRecord {
  callback: TIntersectionCallback;
  targets: Set<Element>;
}

// jsdom has no IntersectionObserver and no layout, so the test says which
// elements are on the screen.
export function stubIntersections() {
  const records = new Set<IObserverRecord>();

  class TestIntersectionObserver {
    readonly #record: IObserverRecord;

    constructor(callback: TIntersectionCallback) {
      this.#record = { callback, targets: new Set() };
      records.add(this.#record);
    }

    disconnect() {
      records.delete(this.#record);
    }

    observe(target: Element) {
      this.#record.targets.add(target);
    }

    unobserve(target: Element) {
      this.#record.targets.delete(target);
    }
  }

  vi.stubGlobal("IntersectionObserver", TestIntersectionObserver);

  return {
    observed: () => [...records].flatMap(({ targets }) => [...targets]),
    setOnScreen(element: Element, isIntersecting: boolean) {
      records.forEach(({ callback, targets }) => {
        if (targets.has(element)) {
          callback([{ isIntersecting }]);
        }
      });
    },
  };
}
