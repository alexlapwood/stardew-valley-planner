import { createRoot } from "solid-js";

import { noChange } from "../../helpers/mapFrames";
import { farmClock } from "../../state/farmClock";
import { createFarmClock } from "./Farm.clock";

const still = () => noChange;

function startFarm() {
  return createRoot((dispose) => {
    const { clock } = createFarmClock({
      build: still,
      map: still,
      plan: still,
    });

    return { clock, dispose };
  });
}

describe("the clock of the farm", () => {
  it("is the clock of the side panel until the farm goes", () => {
    const farm = startFarm();

    expect(farmClock()).toBe(farm.clock);

    farm.dispose();

    expect(farmClock()).toBeUndefined();
  });

  it("leaves the clock of a newer farm to the side panel when an older farm goes", () => {
    const older = startFarm();
    const newer = startFarm();

    older.dispose();

    expect(farmClock()).toBe(newer.clock);

    newer.dispose();

    expect(farmClock()).toBeUndefined();
  });
});
