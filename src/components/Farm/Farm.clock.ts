import { type Accessor, onCleanup } from "solid-js";

import { createFrameTime, createMapClock } from "../../helpers/mapClock";
import { earliestChange, type TNextChange } from "../../helpers/mapFrames";
import { withPrismaticFrames } from "../../helpers/prismaticTime";
import { farmClock, setFarmClock } from "../../state/farmClock";
import { prismaticTime } from "../../state/prismaticTime";

interface IFarmChanges {
  build: Accessor<TNextChange>;
  map: Accessor<TNextChange>;
  plan: Accessor<TNextChange>;
}

export function createFarmClock(changes: IFarmChanges) {
  const clock = createMapClock(() => {
    const nextChange = earliestChange([changes.map(), changes.plan()]);

    return prismaticTime.isWatched()
      ? withPrismaticFrames(nextChange)
      : nextChange;
  }, changes.build);

  setFarmClock(clock);
  onCleanup(() => {
    if (farmClock() === clock) {
      setFarmClock(undefined);
    }
  });

  const mapTime = createFrameTime(clock.motionTime, changes.map);
  const planTime = createFrameTime(clock.motionTime, changes.plan);
  const buildTime = createFrameTime(clock.time, changes.build);

  return { buildTime, clock, mapTime, planTime };
}
