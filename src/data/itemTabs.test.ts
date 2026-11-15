import { isHeldOnlyItem } from "../helpers/holders";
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

  it("puts each held-only object and each hat in the Items tab by its flag, with no line in the table", () => {
    const heldOnlyIds = itemIds.filter(isHeldOnlyItem);

    expect(heldOnlyIds.length).toBeGreaterThan(600);
    expect(heldOnlyIds).toEqual(
      expect.arrayContaining(["cowboy_hat", "party_hat", "hat_92"]),
    );
    expect(
      heldOnlyIds.filter((itemId) => getItemTabId(itemId) !== "items"),
    ).toEqual([]);
    expect(
      heldOnlyIds.filter((itemId) => Object.hasOwn(itemTabIds, itemId)),
    ).toEqual([]);
  });

  it("puts the Tapper and the Heavy Tapper in Items, with the machines and not with the held-only objects", () => {
    expect(["tapper", "heavy_tapper"].map(getItemTabId)).toEqual([
      "items",
      "items",
    ]);
    expect(["tapper", "heavy_tapper"].filter(isHeldOnlyItem)).toEqual([]);
  });

  it("puts the Grass Starter and the Blue Grass Starter in Items, with the floors and not with the held-only objects", () => {
    const starters = ["grass_starter", "blue_grass_starter"];

    expect(starters.map(getItemTabId)).toEqual(["items", "items"]);
    expect(getItemTabId("flooring")).toBe("items");
    expect(starters.filter(isHeldOnlyItem)).toEqual([]);
  });

  it("puts the 4 mannequins in Decorations", () => {
    expect(
      [
        "cursed_mannequin_f",
        "cursed_mannequin_m",
        "mannequin_f",
        "mannequin_m",
      ].map(getItemTabId),
    ).toEqual(Array.from({ length: 4 }, () => "decorations"));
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
