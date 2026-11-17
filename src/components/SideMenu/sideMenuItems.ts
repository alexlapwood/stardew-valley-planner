import { items } from "../../data/game/items.json";
import { getSkinKeys, getSkinName } from "../../helpers/buildingSkins";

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

export function matchesSearch(name: string, search: string) {
  return name.toLowerCase().includes(search.trim().toLowerCase());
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

export function pickShownSkin(
  matchingSkins: readonly string[],
  pickedSkin: string,
) {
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
