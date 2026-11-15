import { isOnDay } from "./daySpan";
import { getFarmItemDays, isEquipmentHereToday } from "./farm";
import { getFarmItemsOn, type ITileItems } from "./furniture";
import { canHold, getHolderKind } from "./holders";

type TBoxedItem = Pick<
  IInstalledEquipment,
  "equipmentId" | "skin" | "slot" | "turn"
>;

// A wild tree is a holder too, because the game keeps a tapper on the tile of
// its tree (SV › Object.placementAction).
export type THolder = IInstalledEquipment | IPlantedTree;

const startOf = (farmItem: TFarmItem) => getFarmItemDays(farmItem).firstDay;

// The game gives no way to reach a table that is on a table, so a held thing
// is never a holder.
export function isHolder(farmItem: TFarmItem): farmItem is THolder {
  if (
    farmItem.type === "crop" ||
    farmItem.type === "giantCrop" ||
    farmItem.type === "bush"
  ) {
    return false;
  }

  return (
    (farmItem.type === "tree" || farmItem.slot === undefined) &&
    getHolderKind(farmItem) !== undefined
  );
}

const isHolderOf = (
  farmItem: TFarmItem,
  thing: TBoxedItem,
  date: number,
): farmItem is THolder =>
  isHolder(farmItem) &&
  isOnDay(getFarmItemDays(farmItem), date) &&
  canHold(farmItem, thing);

// The holder that shows under the thing on the date and takes it.
// currentItems are the things as they show.
export function findHolderOn(
  currentItems: ITileItems,
  thing: IInstalledEquipment,
  date: number,
) {
  return getFarmItemsOn(currentItems, thing).find(
    (farmItem): farmItem is THolder => isHolderOf(farmItem, thing, date),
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
    (farmItem): farmItem is THolder => isHolderOf(farmItem, held, date),
  );
}

// The plan keeps a tree with the crops, and the other holders with the
// equipment. currentItems are the things as they show.
export function findTileHolder(
  { currentCrops, currentEquipment }: ITileItems,
  held: IInstalledEquipment,
  date: number,
) {
  return (
    findHolderOf(currentCrops, held, date) ??
    findHolderOf(currentEquipment, held, date)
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
  let found: THolder | undefined;

  tileItems.forEach((farmItem) => {
    if (
      isHolder(farmItem) &&
      farmItem.x === held.x &&
      farmItem.y === held.y &&
      startOf(farmItem) <= held.dateInstalled &&
      (found === undefined || startOf(farmItem) > startOf(found))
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
  holder: THolder,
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
