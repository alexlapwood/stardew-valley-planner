import { water as waterStrip } from "../data/game/water.json";
import { getNextBobStep, type IBobbingPot } from "./crabPotBob";
import { getUnbobbedTop } from "./crabPotLook";
import { isCrabPot } from "./crabPots";
import { getCrabPotSplash, getSplashNextChange } from "./crabPotSplash";
import { isOnDay } from "./daySpan";
import { forEachFarmItem } from "./farm";
import type { TNextChange } from "./mapFrames";
import { getShownDays, type IPlanThings } from "./shownDays";

type TPotThing = Pick<
  IInstalledEquipment,
  "equipmentId" | "skin" | "slot" | "x" | "y"
>;

// A pot that bobs, with the splash that it starts at the top of each bob.
export interface IClockPot extends IBobbingPot {
  splash?: IItemSplash;
}

// A crab pot in a holder does not bob (SV › Objects.Furniture.draw).
export const isBobbingPot = (thing: TPotThing) =>
  thing.slot === undefined && isCrabPot(thing);

export const toBobbingPot = (pot: TPotThing, water: IFarmWater): IClockPot => ({
  column: pot.x,
  splash: getCrabPotSplash(pot),
  top: getUnbobbedTop(pot, water),
});

export function getShownBobbingPots(
  plan: IPlanThings,
  date: number,
  water: IFarmWater,
) {
  const pots: IClockPot[] = [];

  forEachFarmItem<IInstalledEquipment>(plan.currentEquipment, (piece) => {
    if (isBobbingPot(piece) && isOnDay(getShownDays(plan, piece), date)) {
      pots.push(toBobbingPot(piece, water));
    }
  });

  return pots;
}

// The look changes when a pot gets to the next canvas pixel, when the water
// frame of the strip over it changes (crabPotLook), and when its splash
// changes (crabPotSplash). Floating-point rounding can put a time just before
// the step, and then the clock asks again just after it.
export function getCrabPotsNextChange(
  pots: readonly IClockPot[],
  strip: IWaterStrip = waterStrip,
): TNextChange {
  if (pots.length === 0) {
    return () => Infinity;
  }

  return (time) => {
    const nextFrame =
      (Math.floor(time / strip.frameInterval) + 1) * strip.frameInterval;
    const nextStep = Math.min(...pots.map((pot) => getNextBobStep(pot, time)));
    const nextSplash = Math.min(
      ...pots.map(({ column, splash }) =>
        splash === undefined
          ? Infinity
          : getSplashNextChange(splash, column, time),
      ),
    );

    return Math.min(
      nextFrame,
      Math.max(time + 1, Math.ceil(nextStep)),
      nextSplash,
    );
  };
}
