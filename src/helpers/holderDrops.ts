import type { IDragGap } from "./dragPlacement";
import { isEquipmentHereToday } from "./farm";
import { getEquipmentOn, type ITileItems } from "./furniture";
import { findHolderOn, type THolder } from "./holderFinds";
import { getSlotFor } from "./holders";
import { isFloorItem, isGrassItem } from "./items";
import { isFloorThing, isGrassThing, type TPlanThing } from "./planThings";

type TGroundTest = (thing: TPlanThing) => boolean;

// The test for the floors of a floor in hand, and for the grass of a starter
// in hand.
function getGroundTest({
  equipmentId,
}: IInstalledEquipment): TGroundTest | undefined {
  if (isFloorItem(equipmentId)) {
    return isFloorThing;
  }

  return isGrassItem(equipmentId) ? isGrassThing : undefined;
}

// currentEquipment is the equipment as it shows (shownDays), so a floor that
// a later thing ends is not under the thing after that end.
function hasGroundUnder(
  currentEquipment: IFarmEquipment,
  thing: IInstalledEquipment,
  isGround: TGroundTest,
) {
  return getEquipmentOn(currentEquipment, thing).some(
    (installed) =>
      isGround(installed) &&
      isEquipmentHereToday(installed, thing.dateInstalled),
  );
}

// A drag of a floor lays a path, so it puts the floor under a holder that has
// no floor under it, as under any thing, and in the holder only where the
// path is already. A click is on the holder, so it puts the floor in it. A
// starter paints grass, as a floor lays a path.
function goesUnderHolder(
  thing: IInstalledEquipment,
  currentEquipment: IFarmEquipment,
  isDrag: boolean,
) {
  const isGround = getGroundTest(thing);

  return (
    isDrag &&
    isGround !== undefined &&
    !hasGroundUnder(currentEquipment, thing, isGround)
  );
}

// A thing that a holder can take goes in the holder that shows under it on
// its start day, in the slot that it fits, as the game drops it in a table or
// gives it to a sign (SV › Furniture.performObjectDropInAction,
// Objects.Sign.checkForAction), and each holder takes 1 thing of the drag. A
// held Text Sign is an item, so it has no text. A click is a drag of 1 tile
// (Farm.region), so it has 1 thing. currentItems are the things as they
// show, and holders has the holder of each held thing.
export function putInHolders(
  equipmentToInstallList: readonly IInstalledEquipment[],
  currentItems: ITileItems,
) {
  const isDrag = equipmentToInstallList.length > 1;
  const holders = new Map<TFarmItem, THolder>();
  const filled = new Set<THolder>();
  const candidates = equipmentToInstallList.flatMap((equipmentToInstall) => {
    const holder = findHolderOn(
      currentItems,
      equipmentToInstall,
      equipmentToInstall.dateInstalled,
    );
    const slot =
      holder === undefined ? undefined : getSlotFor(holder, equipmentToInstall);

    if (
      holder === undefined ||
      slot === undefined ||
      goesUnderHolder(equipmentToInstall, currentItems.currentEquipment, isDrag)
    ) {
      return [equipmentToInstall];
    }

    if (filled.has(holder)) {
      return [];
    }

    const { text: _text, ...item } = equipmentToInstall;
    const held = { ...item, slot, x: holder.x, y: holder.y };

    filled.add(holder);
    holders.set(held, holder);

    return [held];
  });

  return { candidates, holders };
}

// The gap keeps the boxes of the things on the ground apart (dragGap), but a
// held thing is off the ground, and each holder takes 1 thing of the drag, so
// a big piece dragged over a row of signs goes in each sign. holders has the
// holder of each held thing.
export function gapOnGround(
  gap: IDragGap<IInstalledEquipment> | undefined,
  holders: ReadonlyMap<TFarmItem, THolder>,
): IDragGap<IInstalledEquipment> | undefined {
  return gap === undefined
    ? undefined
    : {
        add: (thing) => {
          if (!holders.has(thing)) {
            gap.add?.(thing);
          }
        },
        keeps: (thing, placedInDrag) =>
          holders.has(thing) || gap.keeps(thing, placedInDrag),
      };
}
