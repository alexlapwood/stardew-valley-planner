import type { IDragGap } from "./dragPlacement";
import { isEquipmentHereToday } from "./farm";
import { getEquipmentOn } from "./furniture";
import { findHolderOn } from "./holderFinds";
import { getSlotFor } from "./holders";
import { isFloorItem } from "./items";
import { isFloorThing } from "./planThings";

// currentEquipment is the equipment as it shows (shownDays), so a floor that
// a later thing ends is not under the thing after that end.
function hasFloorUnder(
  currentEquipment: IFarmEquipment,
  thing: IInstalledEquipment,
) {
  return getEquipmentOn(currentEquipment, thing).some(
    (installed) =>
      isFloorThing(installed) &&
      isEquipmentHereToday(installed, thing.dateInstalled),
  );
}

// A drag of a floor lays a path, so it puts the floor under a holder that has
// no floor under it, as under any thing, and in the holder only where the
// path is already. A click is on the holder, so it puts the floor in it.
function goesUnderHolder(
  thing: IInstalledEquipment,
  currentEquipment: IFarmEquipment,
  isDrag: boolean,
) {
  return (
    isDrag &&
    isFloorItem(thing.equipmentId) &&
    !hasFloorUnder(currentEquipment, thing)
  );
}

// A thing that a holder can take goes in the holder that shows under it on
// its start day, in the slot that it fits, as the game drops it in a table or
// gives it to a sign (SV › Furniture.performObjectDropInAction,
// Objects.Sign.checkForAction), and each holder takes 1 thing of the drag. A
// held Text Sign is an item, so it has no text. A click is a drag of 1 tile
// (Farm.region), so it has 1 thing. currentEquipment is the equipment as it
// shows, and holders has the holder of each held thing.
export function putInHolders(
  equipmentToInstallList: readonly IInstalledEquipment[],
  currentEquipment: IFarmEquipment,
) {
  const isDrag = equipmentToInstallList.length > 1;
  const holders = new Map<TFarmItem, IInstalledEquipment>();
  const filled = new Set<IInstalledEquipment>();
  const candidates = equipmentToInstallList.flatMap((equipmentToInstall) => {
    const holder = findHolderOn(
      currentEquipment,
      equipmentToInstall,
      equipmentToInstall.dateInstalled,
    );
    const slot =
      holder === undefined ? undefined : getSlotFor(holder, equipmentToInstall);

    if (
      holder === undefined ||
      slot === undefined ||
      goesUnderHolder(equipmentToInstall, currentEquipment, isDrag)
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
  holders: ReadonlyMap<TFarmItem, IInstalledEquipment>,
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
