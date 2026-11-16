import { planOf, thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import { water as strip } from "../data/game/water.json";
import {
  getCrabPotsNextChange,
  getShownBobbingPots,
  isBobbingPot,
  toBobbingPot,
} from "./crabPotClock";

const water: IFarmWater = {
  crabPotOffsets: [{ offset: [0, 8], x: 3, y: 4 }],
  tints: {},
};

const splash = items.crab_pot.skins.crab_pot?.splash;

describe("getShownBobbingPots", () => {
  const byTheShore = thing("crab_pot", { x: 3, y: 4 }, 0);
  const onOpenWater = thing("crab_pot", { x: 6, y: 4 }, 0);

  it("gives the crab pots on the ground on the date, and not a crab pot on a table", () => {
    const table = thing("oak_table", { x: 7, y: 7 }, 0);
    const plan = planOf(
      byTheShore,
      thing("crab_pot", { x: 5, y: 4 }, 0, { dateDestroyed: 2 }),
      onOpenWater,
      table,
      thing("crab_pot", { x: 7, y: 7 }, 0, { slot: "held" }),
    );

    expect(getShownBobbingPots(plan, 4)).toEqual([byTheShore, onOpenWater]);
  });

  it("gives each pot of the clock the top of the pot with no bob and its splash", () => {
    expect(splash).toBeDefined();
    expect(
      [byTheShore, onOpenWater].map((pot) => toBobbingPot(pot, water)),
    ).toEqual([
      { column: 3, splash, top: 72 },
      { column: 6, splash, top: 64 },
    ]);
  });

  it("bobs only a crab pot on the ground", () => {
    const pot = thing("crab_pot", { x: 1, y: 1 }, 0);

    expect(isBobbingPot(pot)).toBe(true);
    expect(isBobbingPot({ ...pot, slot: "held" })).toBe(false);
    expect(isBobbingPot(thing("keg", { x: 1, y: 1 }, 0))).toBe(false);
  });
});

describe("getCrabPotsNextChange", () => {
  it("changes when a pot gets to the next canvas pixel, or at the next frame of the water over it", () => {
    const nextChange = getCrabPotsNextChange([{ column: 0, top: 320 }], strip);

    expect(nextChange(0)).toBe(Math.ceil(500 * Math.asin(0.25)));
    expect(nextChange(127)).toBe(strip.frameInterval);
  });

  // In column 0, the bob gets to its top at 2356.2 ms, and the splash starts
  // on the update nearest it, update 141 at 2350 ms. Its next frame is 10
  // updates later, after the water frame at 2400 ms.
  it("changes when the splash of a pot starts, and when it changes frame", () => {
    const nextChange = getCrabPotsNextChange(
      [{ column: 0, splash, top: 320 }],
      strip,
    );

    expect(nextChange(2349)).toBe(2350);
    expect(nextChange(2400)).toBe(Math.ceil((151 * 1000) / 60));
  });

  it("does not change with no crab pot", () => {
    expect(getCrabPotsNextChange([])(0)).toBe(Infinity);
  });
});
