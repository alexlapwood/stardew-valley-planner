import type { Accessor } from "solid-js";

import { createFrameTime, createMapClock } from "../../helpers/mapClock";
import { earliestChange, type TNextChange } from "../../helpers/mapFrames";
import { setFarmClock } from "../../state/farmClock";

interface IFarmChanges {
  build: Accessor<TNextChange>;
  map: Accessor<TNextChange>;
  plan: Accessor<TNextChange>;
}

export function createFarmClock(changes: IFarmChanges) {
  const clock = createMapClock(
    () => earliestChange([changes.map(), changes.plan()]),
    changes.build,
  );

  setFarmClock(clock);

  const mapTime = createFrameTime(clock.motionTime, changes.map);
  const planTime = createFrameTime(clock.motionTime, changes.plan);
  const buildTime = createFrameTime(clock.time, changes.build);

  return { buildTime, clock, mapTime, planTime };
}
