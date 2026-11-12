import { crops } from "../../data/game/crops.json";
import { items } from "../../data/game/items.json";
import { trees } from "../../data/game/trees.json";
import { getItemTabId, type TItemTabId } from "../../data/itemTabs";
import { getSkinKeys, getSkinName } from "../../helpers/buildingSkins";
import { isInSeedMenu } from "../../helpers/crop";
import { getSeasonName } from "../../helpers/date";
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

const treeMenuIds = Object.keys(trees).toSorted((a, b) =>
  compareNames(trees[a].name, trees[b].name),
);

// The game lets a sapling be planted in any season, so the list does not change
// with the date.
export function searchTreeIds(search: string) {
  return treeMenuIds.filter((treeId) =>
    matchesSearch(trees[treeId].name, search),
  );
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
