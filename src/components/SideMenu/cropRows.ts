import { crops } from "../../data/game/crops.json";
import { giantCrops } from "../../data/game/giantCrops.json";
import { isInSeedMenu } from "../../helpers/crop";
import { getSeasonName } from "../../helpers/date";
import {
  giantCropIds,
  isGiantCropId,
  isGiantCropInSeason,
} from "../../helpers/giantCrops";
import { compareNames, matchesSearch } from "./sideMenuItems";

const seedMenuCropIds = Object.keys(crops)
  .filter((cropId) => isInSeedMenu(crops[cropId]))
  .toSorted((a, b) => compareNames(crops[a].name, crops[b].name));

export function getCropIdsInSeason(date: number) {
  const season = getSeasonName(date);

  return seedMenuCropIds.filter((cropId) =>
    crops[cropId].seasons.includes(season),
  );
}

export function searchCropIds(cropIds: readonly string[], search: string) {
  return cropIds.filter((cropId) => matchesSearch(crops[cropId].name, search));
}

export function getGiantCropIdsInSeason(date: number) {
  return giantCropIds.filter((giantCropId) =>
    isGiantCropInSeason(giantCropId, date),
  );
}

export function searchGiantCropIds(ids: readonly string[], search: string) {
  return ids.filter((giantCropId) =>
    matchesSearch(giantCrops[giantCropId].name, search),
  );
}

// A row of the Crops tab is a seed or a giant crop.
export interface ICropRow {
  id: string;
  type: "crop" | "giantCrop";
}

const getCropRowName = ({ id, type }: ICropRow) =>
  type === "crop" ? crops[id].name : giantCrops[id].name;

// The list keeps 1 row object for each thing, so that a new list of the same
// things does not draw the rows again.
const cropRows = new Map<string, ICropRow>();

function toCropRow(type: ICropRow["type"], id: string) {
  const key = `${type} ${id}`;
  const row = cropRows.get(key) ?? { id, type };

  cropRows.set(key, row);

  return row;
}

// The giant crops go A-Z with the seeds, by their names, as "Giant Pumpkin".
export function getCropRows(
  cropIds: readonly string[],
  giantCropIdsShown: readonly string[],
) {
  return [
    ...cropIds.map((cropId) => toCropRow("crop", cropId)),
    ...giantCropIdsShown.map((giantCropId) =>
      toCropRow("giantCrop", giantCropId),
    ),
  ].toSorted((a, b) => compareNames(getCropRowName(a), getCropRowName(b)));
}

// The hand keeps a seed or a giant crop only in the seasons that the Crops
// tab shows it.
export function isInSeasonInHand(item: ISelectedItem, date: number) {
  if (item.type === "crop") {
    return (
      Object.hasOwn(crops, item.id) &&
      crops[item.id].seasons.includes(getSeasonName(date))
    );
  }

  return (
    item.type !== "giantCrop" ||
    (isGiantCropId(item.id) && isGiantCropInSeason(item.id, date))
  );
}
