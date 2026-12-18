import { isOnDay } from "./daySpan";
import { forEachFarmItem } from "./farm";
import { getDefaultSkin, getItemSkin } from "./items";
import { noChange, type TNextChange } from "./mapFrames";
import { getPrismaticTint, prismaticFrameMs } from "./prismaticColour";
import { getShownDays, type IPlanThings } from "./shownDays";

type TSkinnedThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

export const isPrismatic = ({ equipmentId, skin }: TSkinnedThing) =>
  getItemSkin(equipmentId, skin)?.prismatic === true;

// SV › Objects.Hat.drawInMenu, Hat.draw, FarmerRenderer.drawHairAndAccesories
// and Object.draw for Rarecrow #126 draw a Prismatic hat in the colour of the
// time, not in the colour that they are given. time is the time of the map
// clock.
export const getPrismaticTintOf = (thing: TSkinnedThing, time?: number) =>
  isPrismatic(thing) ? getPrismaticTint(time) : undefined;

export function isPrismaticInHand(item: ISelectedItem | undefined) {
  return (
    item?.type === "equipment" &&
    isPrismatic({
      equipmentId: item.id,
      skin: item.skin ?? getDefaultSkin(item.id),
    })
  );
}

export function hasShownPrismatic(plan: IPlanThings, date: number) {
  let shown = false;

  forEachFarmItem<IInstalledEquipment>(plan.currentEquipment, (piece) => {
    if (
      !shown &&
      isPrismatic(piece) &&
      isOnDay(getShownDays(plan, piece), date)
    ) {
      shown = true;
    }
  });

  return shown;
}

export function getPrismaticNextChange(isShown: boolean): TNextChange {
  return isShown
    ? (time) => (Math.floor(time / prismaticFrameMs) + 1) * prismaticFrameMs
    : noChange;
}
