import { type Accessor, createSignal, onCleanup, onMount } from "solid-js";

export interface IPixelSize {
  height: number;
  width: number;
}

// In device pixels, with the CSS transforms around the element. scale is the
// device pixels in 1 CSS pixel of the element.
export interface IDeviceSize extends IPixelSize {
  scale: number;
}

// A drag of the window edge gives a resize on each frame, and a new size can
// draw a whole farm again, so a size shows only after this many ms with no
// change.
export const deviceSizeWait = 100;

export const isSameSize = (
  a: IPixelSize | undefined,
  b: IPixelSize | undefined,
) => a?.height === b?.height && a?.width === b?.width;

const isSameDeviceSize = (
  a: IDeviceSize | undefined,
  b: IDeviceSize | undefined,
) => isSameSize(a, b) && a?.scale === b?.scale;

// The rect has the transforms of the element and of all the elements around
// it, and the computed width has none. An element that is not on screen has
// no size.
export function measureDeviceSize(element: Element): IDeviceSize | undefined {
  const { height, width } = element.getBoundingClientRect();
  const cssWidth = Number(
    window.getComputedStyle(element).width.replace(/px$/u, ""),
  );
  const ratio = window.devicePixelRatio;

  return width > 0 && cssWidth > 0
    ? {
        height: height * ratio,
        scale: (width * ratio) / cssWidth,
        width: width * ratio,
      }
    : undefined;
}

// A change of a transform gives no resize, so the end of a transition around
// the element (the selected farm grows) measures it again. A new pixel ratio
// (a zoom, or a move to another screen) does not give a resize on all
// browsers.
function watchScreenChanges(element: Element, change: () => void) {
  let ratioQuery: MediaQueryList | undefined;

  const onTransitionEnd = ({ target }: Event) => {
    if (target instanceof Node && target.contains(element)) {
      change();
    }
  };

  const watchRatio = () => {
    ratioQuery?.removeEventListener("change", onRatioChange);
    ratioQuery = window.matchMedia(
      `(resolution: ${window.devicePixelRatio}dppx)`,
    );
    ratioQuery.addEventListener("change", onRatioChange);
  };

  function onRatioChange() {
    watchRatio();
    change();
  }

  window.addEventListener("resize", change);
  document.addEventListener("transitionend", onTransitionEnd);
  onCleanup(() => {
    window.removeEventListener("resize", change);
    document.removeEventListener("transitionend", onTransitionEnd);
    ratioQuery?.removeEventListener("change", onRatioChange);
  });

  // jsdom has no matchMedia and no ResizeObserver.
  if ((window as Partial<Window>).matchMedia !== undefined) {
    watchRatio();
  }

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(change);

    observer.observe(element);
    onCleanup(() => {
      observer.disconnect();
    });
  }
}

// The size of the element on screen. undefined until the element mounts, and
// while it is not on screen.
export function createDeviceSize(
  element: () => Element | undefined,
): Accessor<IDeviceSize | undefined> {
  const [size, setSize] = createSignal<IDeviceSize | undefined>(undefined, {
    equals: isSameDeviceSize,
  });

  onMount(() => {
    const target = element();

    if (target === undefined) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const measure = () => {
      setSize(measureDeviceSize(target));
    };

    watchScreenChanges(target, () => {
      clearTimeout(timer);
      timer = setTimeout(measure, deviceSizeWait);
    });
    onCleanup(() => {
      clearTimeout(timer);
    });
    measure();
  });

  return size;
}
