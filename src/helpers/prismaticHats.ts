import { isOnDay } from "./daySpan";
import { forEachFarmItem } from "./farm";
import { getDefaultSkin, getItemSkin } from "./items";
import { noChange, type TNextChange } from "./mapFrames";
import { prismaticFrameMs } from "./prismaticColour";
import { getShownDays, type IPlanThings } from "./shownDays";

type TSkinnedThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

export const isPrismatic = ({ equipmentId, skin }: TSkinnedThing) =>
  getItemSkin(equipmentId, skin)?.prismatic === true;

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
