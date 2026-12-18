import { type Accessor, createMemo, createSignal } from "solid-js";

import type { IMapClock } from "./mapClock";
import type { TNextChange } from "./mapFrames";
import { prismaticFrameMs } from "./prismaticColour";

const toFrameStart = (time: number) => time - (time % prismaticFrameMs);

export interface IPrismaticTime {
  isWatched: Accessor<boolean>;
  time: Accessor<number>;
  watch: () => () => void;
}

// Each frame that the page shows has a cost, also for a small canvas, so a
// prismatic piece away from the map changes colour only on a tick of the
// clock of the map, in the same frame as the map. With reduced motion it stays
// at 0, as the map does.
export function createPrismaticTime(
  clock: Accessor<IMapClock | undefined>,
): IPrismaticTime {
  const [watchers, setWatchers] = createSignal(0);
  const isWatched = createMemo(() => watchers() > 0);
  const time = createMemo(() => toFrameStart(clock()?.motionTime() ?? 0));

  const watch = () => {
    setWatchers((count) => count + 1);

    return () => {
      setWatchers((count) => count - 1);
    };
  };

  return { isWatched, time, watch };
}

// The clock ticks for the prismatic pieces alone only when the map would
// leave them more than 1 frame behind, so that a map that moves often gives
// them all their ticks, and a still map does not stop them.
export function withPrismaticFrames(nextChange: TNextChange): TNextChange {
  return (time) => {
    const next = nextChange(time);
    const nextFrame = toFrameStart(time) + prismaticFrameMs;

    return next <= nextFrame + prismaticFrameMs ? next : nextFrame;
  };
}
