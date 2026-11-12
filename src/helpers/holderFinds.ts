import { isEquipmentHereToday } from "./farm";
import { getEquipmentOn } from "./furniture";
import { canHold, getHolderKind } from "./holders";

type TBoxedItem = Pick<
  IInstalledEquipment,
  "equipmentId" | "skin" | "slot" | "turn"
>;

// The game gives no way to reach a table that is on a table, so a held thing
// is never a holder.
export function isHolder(farmItem: TFarmItem): farmItem is IInstalledEquipment {
  return (
    farmItem.type === "equipment" &&
    farmItem.slot === undefined &&
    getHolderKind(farmItem) !== undefined
  );
}

const isHolderOf = (
  farmItem: TFarmItem,
  thing: TBoxedItem,
  date: number,
): farmItem is IInstalledEquipment =>
  isHolder(farmItem) &&
  isEquipmentHereToday(farmItem, date) &&
  canHold(farmItem, thing);

// The holder that shows under the thing on the date and takes it.
// currentEquipment is the equipment as it shows.
export function findHolderOn(
  currentEquipment: IFarmEquipment,
  thing: IInstalledEquipment,
  date: number,
) {
  return getEquipmentOn(currentEquipment, thing).find((installed) =>
    isHolderOf(installed, thing, date),
  );
}

// A held thing shows only on the days of its holder (shownDays), so on a day
// that it shows, its holder is the holder on its tile. farmItems are the
// things as they show.
export function findHolderOf(
  farmItems: IFarmItems<TFarmItem[]>,
  held: IInstalledEquipment,
  date: number,
) {
  return (farmItems[held.y]?.[held.x] ?? []).find(
    (farmItem): farmItem is IInstalledEquipment =>
      isHolderOf(farmItem, held, date),
  );
}

// The holder that a held thing went in is the last holder on its tile that
// starts by the start day of the thing, whatever its end. A thing that this
// holder does not take has no holder. tileItems are the stored things on the
// tile.
export function findStoredHolder(
  tileItems: readonly TFarmItem[],
  held: IInstalledEquipment,
) {
  let found: IInstalledEquipment | undefined;

  tileItems.forEach((farmItem) => {
    if (
      isHolder(farmItem) &&
      farmItem.x === held.x &&
      farmItem.y === held.y &&
      farmItem.dateInstalled <= held.dateInstalled &&
      (found === undefined || farmItem.dateInstalled > found.dateInstalled)
    ) {
      found = farmItem;
    }
  });

  return found !== undefined && canHold(found, held) ? found : undefined;
}

// The things that a holder holds on the date, of all its slots. farmItems are
// the things as they show.
export function findHeldIn(
  farmItems: IFarmItems<TFarmItem[]>,
  holder: IInstalledEquipment,
  date: number,
) {
  return (farmItems[holder.y]?.[holder.x] ?? []).filter(
    (farmItem): farmItem is IInstalledEquipment =>
      farmItem.type === "equipment" &&
      farmItem.slot !== undefined &&
      isEquipmentHereToday(farmItem, date) &&
      findHolderOf(farmItems, farmItem, date) === holder,
  );
}
