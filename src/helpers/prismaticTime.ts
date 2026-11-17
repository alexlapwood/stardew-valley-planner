import {
  type Accessor,
  createEffect,
  createRoot,
  createSignal,
  onCleanup,
} from "solid-js";

import { createReducedMotion, type IMapClock } from "./mapClock";
import { prismaticFrameMs } from "./prismaticColour";

const toFrameStart = (time: number) => time - (time % prismaticFrameMs);

export interface IPrismaticTime {
  time: Accessor<number>;
  watch: () => () => void;
}

// The time of the clock of the map at the start of each prismatic frame, so
// that a prismatic piece away from the map changes colour with the map. With
// reduced motion it stays at 0, as the map does.
export function createPrismaticTime(
  clock: Accessor<IMapClock | undefined>,
): IPrismaticTime {
  const [time, setTime] = createSignal(0);
  let watchers = 0;
  let stop: (() => void) | undefined;

  const start = () =>
    createRoot((dispose) => {
      const reducedMotion = createReducedMotion();

      createEffect(() => {
        const now = clock()?.now;

        if (now === undefined || reducedMotion()) {
          setTime(0);
          return;
        }

        let timer: ReturnType<typeof setTimeout> | undefined;

        const tick = () => {
          const current = now();

          setTime(toFrameStart(current));
          timer = setTimeout(
            tick,
            prismaticFrameMs - (current % prismaticFrameMs),
          );
        };

        tick();
        onCleanup(() => {
          clearTimeout(timer);
        });
      });

      return dispose;
    });

  const unwatch = () => {
    watchers -= 1;

    if (watchers === 0) {
      stop?.();
      stop = undefined;
    }
  };

  const watch = () => {
    watchers += 1;

    if (stop === undefined) {
      stop = start();
    }

    return unwatch;
  };

  return { time, watch };
}
