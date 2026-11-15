import { crops } from "../../data/game/crops.json";
import { giantCrops } from "../../data/game/giantCrops.json";
import { items } from "../../data/game/items.json";
import { trees } from "../../data/game/trees.json";
import { getItemTabId, type TItemTabId } from "../../data/itemTabs";
import { getSkinKeys, getSkinName } from "../../helpers/buildingSkins";
import { isInSeedMenu } from "../../helpers/crop";
import { getSeasonName } from "../../helpers/date";
import {
  giantCropIds,
  isGiantCropId,
  isGiantCropInSeason,
} from "../../helpers/giantCrops";
import { isHeldOnlyItem } from "../../helpers/holders";
import { isHatItem } from "../../helpers/items";

// The game gives secret items names like "??HMTGF??", which would sort before
// "A", so they go last to keep the real names at the top of the list.
export function compareNames(a: string, b: string) {
  const isASecret = a.startsWith("?");
  const isBSecret = b.startsWith("?");

  if (isASecret !== isBSecret) {
    return isASecret ? 1 : -1;
  }

  return a.replaceAll("?", "").localeCompare(b.replaceAll("?", ""));
}

const seedMenuCropIds = Object.keys(crops)
  .filter((cropId) => isInSeedMenu(crops[cropId]))
  .toSorted((a, b) => compareNames(crops[a].name, crops[b].name));

export function matchesSearch(name: string, search: string) {
  return name.toLowerCase().includes(search.trim().toLowerCase());
}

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

function getTreeLook(treeId: string) {
  const tree = trees[treeId];

  return tree.type === "wildTree" ? tree.look : undefined;
}

// The Mossy Seed grows 1 of 3 trees, so the 3 trees are the looks of 1 row.
// Every other tree is a row with 1 look.
function getTreeRowKey(treeId: string) {
  return getTreeLook(treeId)?.group ?? treeId;
}

const treeIds = Object.keys(trees);

const treeLooks: Readonly<Record<string, readonly string[]>> =
  Object.fromEntries(
    [...new Set(treeIds.map(getTreeRowKey))].map(
      (rowKey): [string, string[]] => [
        rowKey,
        treeIds
          .filter((treeId) => getTreeRowKey(treeId) === rowKey)
          .toSorted(
            (a, b) =>
              (getTreeLook(a)?.order ?? 0) - (getTreeLook(b)?.order ?? 0),
          ),
      ],
    ),
  );

export function getTreeLooks(rowKey: string) {
  return treeLooks[rowKey] ?? [];
}

function getTreeRowName(rowKey: string) {
  const [treeId] = getTreeLooks(rowKey);

  return treeId === undefined ? "" : trees[treeId].name;
}

export function getTreeLookName(treeId: string) {
  return getTreeLook(treeId)?.name ?? trees[treeId].name;
}

export const treeRowKeys: readonly string[] = Object.keys(treeLooks).toSorted(
  (a, b) => compareNames(getTreeRowName(a), getTreeRowName(b)),
);

// A look has only a short name, such as "Fern", so a search for the name of
// the row finds all of its looks.
export function getMatchingTreeLooks(rowKey: string, search: string) {
  const looks = getTreeLooks(rowKey);

  return matchesSearch(getTreeRowName(rowKey), search)
    ? looks
    : looks.filter((treeId) => matchesSearch(getTreeLookName(treeId), search));
}

// The game lets a sapling or a seed be planted in any season, so the list does
// not change with the date.
export function searchTreeRowKeys(search: string) {
  return treeRowKeys.filter(
    (rowKey) => getMatchingTreeLooks(rowKey, search).length > 0,
  );
}

export function getShownTreeLook(
  rowKey: string,
  pickedTreeId: string,
  search: string,
) {
  return pickShownSkin(getMatchingTreeLooks(rowKey, search), pickedTreeId);
}

export function getItemName(itemId: string) {
  const item = items[itemId];

  return item.skins[item.skinOrder[0]]?.name ?? item.name;
}

// A row can show any skin of its item, so a search for the name of a skin
// finds the row.
function getSkinNames(itemId: string) {
  const item = items[itemId];

  return item.skinOrder.flatMap((skinKey) => item.skins[skinKey]?.name ?? []);
}

export function searchItemIds(itemIds: readonly string[], search: string) {
  return itemIds.filter((itemId) =>
    [getItemName(itemId), ...getSkinNames(itemId)].some((name) =>
      matchesSearch(name, search),
    ),
  );
}

export function getMatchingSkins(itemId: string, search: string) {
  const item = items[itemId];

  return item.skinOrder.filter((skinKey) => {
    const name = item.skins[skinKey]?.name;

    return name !== undefined && matchesSearch(name, search);
  });
}

function pickShownSkin(matchingSkins: readonly string[], pickedSkin: string) {
  return matchingSkins.includes(pickedSkin)
    ? pickedSkin
    : (matchingSkins[0] ?? pickedSkin);
}

export function getShownSkin(
  itemId: string,
  pickedSkin: string,
  search: string,
) {
  return pickShownSkin(getMatchingSkins(itemId, search), pickedSkin);
}

export function getShownBuildingSkin(
  buildingId: string,
  pickedSkin: string,
  search: string,
) {
  return pickShownSkin(
    getSkinKeys(buildingId).filter((skin) =>
      matchesSearch(getSkinName(buildingId, skin), search),
    ),
    pickedSkin,
  );
}

export type TTabGroup = "ground" | "hat" | "heldOnly";

// The held-only objects go after the other items, and the hats after them,
// each group A-Z on its own, so that the hundreds of them do not hide the
// items that go on the ground.
const tabGroupOrder: Record<TTabGroup, number> = {
  ground: 0,
  hat: 2,
  heldOnly: 1,
};

export function getTabGroup(itemId: string): TTabGroup {
  if (isHatItem(itemId)) {
    return "hat";
  }

  return isHeldOnlyItem(itemId) ? "heldOnly" : "ground";
}

export function getTabItemIds(tabId: TItemTabId) {
  return Object.keys(items)
    .filter((itemId) => getItemTabId(itemId) === tabId)
    .toSorted(
      (a, b) =>
        tabGroupOrder[getTabGroup(a)] - tabGroupOrder[getTabGroup(b)] ||
        compareNames(getItemName(a), getItemName(b)),
    );
}
