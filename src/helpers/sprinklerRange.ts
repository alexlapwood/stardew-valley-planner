import { findHeldIn } from "./holderFinds";
import { findPart, getWaterRange } from "./sprinklerParts";

// A part in a sprinkler can change its range on the days that it is there, so
// the watered tiles (soilMaps) and the gap of a drag (dragGap) read the same
// range. farmItems are the things as they show.
export const getWaterRangeOn = (
  farmItems: IFarmItems<TFarmItem[]>,
  sprinkler: IInstalledEquipment,
  date: number,
) =>
  getWaterRange(
    sprinkler,
    findPart(sprinkler, findHeldIn(farmItems, sprinkler, date)),
  );
