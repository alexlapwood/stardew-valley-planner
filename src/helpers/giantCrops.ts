import { giantCrops } from "../data/game/giantCrops.json";
import { getSeasonName } from "./date";

export const giantCropIds: readonly string[] = Object.keys(giantCrops);

export function isGiantCropId(value: unknown): value is string {
  return typeof value === "string" && Object.hasOwn(giantCrops, value);
}

export function getGiantCropSize(giantCropId: string) {
  return giantCrops[giantCropId].size;
}

// The game makes a giant crop only from crops that are in season, so the
// menu shows it in the seasons of its crop.
export function isGiantCropInSeason(giantCropId: string, date: number) {
  return giantCrops[giantCropId].seasons.includes(getSeasonName(date));
}

// A giant crop has no day update and no season update, so it stays until the
// player cuts it (SV › GameLocation.seasonUpdate), and the plan ends it only
// with an erase.
export function getGiantCropsLastDay({ dateDestroyed }: IPlantedGiantCrop) {
  return dateDestroyed === undefined ? undefined : dateDestroyed - 1;
}

export function isGiantCropHereToday(
  plantedGiantCrop: IPlantedGiantCrop,
  date: number,
) {
  const lastDay = getGiantCropsLastDay(plantedGiantCrop);

  return (
    date >= plantedGiantCrop.datePlanted &&
    (lastDay === undefined || date <= lastDay)
  );
}
