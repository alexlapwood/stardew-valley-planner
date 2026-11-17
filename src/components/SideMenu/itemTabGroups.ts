import { items } from "../../data/game/items.json";
import { getItemTabId, type TItemTabId } from "../../data/itemTabs";
import { isHeldOnlyItem } from "../../helpers/holders";
import { getItem } from "../../helpers/items";
import { compareNames, getItemName } from "./sideMenuItems";

const kindGroups = [
  "hat",
  "shirt",
  "pants",
  "boots",
  "ring",
  "tool",
  "weapon",
] as const satisfies readonly IItem["kind"][];

type TKindGroup = (typeof kindGroups)[number];

export type TTabGroup = "ground" | "heldOnly" | TKindGroup;

// The held-only objects go after the other items, and the kind groups after
// them, each group A-Z on its own, so that the hundreds of them do not hide
// the items that go on the ground.
const tabGroups: readonly TTabGroup[] = ["ground", "heldOnly", ...kindGroups];

export function getTabGroup(itemId: string): TTabGroup {
  const kind = getItem(itemId)?.kind;
  const kindGroup = kindGroups.find((group) => group === kind);

  if (kindGroup !== undefined) {
    return kindGroup;
  }

  return isHeldOnlyItem(itemId) ? "heldOnly" : "ground";
}

const getTabGroupOrder = (itemId: string) =>
  tabGroups.indexOf(getTabGroup(itemId));

export function getTabItemIds(tabId: TItemTabId) {
  return Object.keys(items)
    .filter((itemId) => getItemTabId(itemId) === tabId)
    .toSorted(
      (a, b) =>
        getTabGroupOrder(a) - getTabGroupOrder(b) ||
        compareNames(getItemName(a), getItemName(b)),
    );
}
