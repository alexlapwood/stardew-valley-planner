import { items } from "./game/items.json";
import { getItemTabId, itemTabIds, type TItemTabId } from "./itemTabs";

const tabIds: readonly TItemTabId[] = ["items", "decorations", "furniture"];

const itemIds = Object.keys(items);

const tabbedItemIds = tabIds.flatMap((tabId) =>
  itemIds.filter((itemId) => getItemTabId(itemId) === tabId),
);

describe("getItemTabId", () => {
  it("puts every item in a tab", () => {
    expect(itemIds.filter((itemId) => !tabbedItemIds.includes(itemId))).toEqual(
      [],
    );
  });

  it("puts each item in only 1 tab", () => {
    expect(
      tabbedItemIds.filter(
        (itemId, index) => tabbedItemIds.indexOf(itemId) !== index,
      ),
    ).toEqual([]);
  });

  it("puts all furniture, and nothing else, in the furniture tab", () => {
    expect(
      itemIds.filter(
        (itemId) =>
          (getItemTabId(itemId) === "furniture") !==
          (items[itemId].kind === "furniture"),
      ),
    ).toEqual([]);
  });

  it("has no tab for an id that is not an item", () => {
    expect(getItemTabId("not_an_item")).toBeUndefined();
    expect(getItemTabId("toString")).toBeUndefined();
  });
});

describe("itemTabIds", () => {
  it("has only items from the game data, and no furniture", () => {
    expect(
      Object.keys(itemTabIds).filter(
        (itemId) =>
          !Object.hasOwn(items, itemId) || items[itemId].kind === "furniture",
      ),
    ).toEqual([]);
  });

  it("puts Flooring and the Jack-O-Lantern in Items, and the Mini-Jukebox and the Mini-Obelisk in Decorations", () => {
    expect({
      flooring: itemTabIds.flooring,
      jack_o_lantern: itemTabIds.jack_o_lantern,
      mini_jukebox: itemTabIds.mini_jukebox,
      mini_obelisk: itemTabIds.mini_obelisk,
    }).toEqual({
      flooring: "items",
      jack_o_lantern: "items",
      mini_jukebox: "decorations",
      mini_obelisk: "decorations",
    });
  });
});
