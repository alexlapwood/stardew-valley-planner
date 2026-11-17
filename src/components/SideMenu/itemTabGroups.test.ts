import { items } from "../../data/game/items.json";
import { getItemTabId, type TItemTabId } from "../../data/itemTabs";
import { isRugItem } from "../../helpers/furniture";
import { isHeldOnlyItem } from "../../helpers/holders";
import { getTabGroup, getTabItemIds, type TTabGroup } from "./itemTabGroups";
import { getItemName, getMatchingSkins, searchItemIds } from "./sideMenuItems";

const tabGroups: readonly TTabGroup[] = [
  "ground",
  "heldOnly",
  "hat",
  "shirt",
  "pants",
  "boots",
  "ring",
  "tool",
  "weapon",
];

function itemNames(tabId: TItemTabId) {
  return getTabItemIds(tabId).map(getItemName);
}

function namesOfGroup(group: TTabGroup) {
  const groups = getTabItemIds("items").map(getTabGroup);

  return itemNames("items").filter((_, index) => groups[index] === group);
}

describe("getTabItemIds", () => {
  it.each(["items", "decorations", "furniture"] as const)(
    "sorts the %s A-Z by the name the user sees, the held-only objects and the hats each on their own",
    (tabId) => {
      tabGroups.forEach((group) => {
        const names = getTabItemIds(tabId)
          .filter((itemId) => getTabGroup(itemId) === group)
          .map(getItemName)
          .filter((name) => !name.startsWith("?"));

        expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)));
      });
    },
  );

  it("puts the held-only objects in the Items tab, after all the other items", () => {
    const itemIds = getTabItemIds("items");
    const firstHeld = itemIds.findIndex(isHeldOnlyItem);

    expect(firstHeld).toBeGreaterThan(itemIds.indexOf("keg"));
    expect(itemIds.slice(firstHeld).every(isHeldOnlyItem)).toBe(true);
    expect(itemIds).toEqual(expect.arrayContaining(["wine", "parsnip_seeds"]));
    expect(itemNames("items")).toContain("Wine");
  });

  it("puts the hats in the Items tab as 1 group, after the held-only objects", () => {
    const groups = getTabItemIds("items").map(getTabGroup);
    const firstHat = groups.indexOf("hat");
    const lastHat = groups.lastIndexOf("hat");

    expect(firstHat).toBeGreaterThan(groups.lastIndexOf("heldOnly"));
    expect(
      groups.slice(firstHat, lastHat + 1).every((group) => group === "hat"),
    ).toBe(true);
    expect(groups.filter((group) => group === "hat")).toHaveLength(120);
    expect(itemNames("items")).toEqual(
      expect.arrayContaining(["Cowboy Hat", "Red Party Hat"]),
    );
  });

  it("ends the Items tab with the hats, the shirts, the pants, the boots, the rings, the tools and the weapons, each as 1 group", () => {
    const groups = getTabItemIds("items").map(getTabGroup);
    const runs = groups.filter((group, index) => group !== groups[index - 1]);

    expect(runs).toEqual(tabGroups);
    expect(
      ["shirt", "pants", "boots", "ring", "tool", "weapon"].map(
        (kind) => groups.filter((group) => group === kind).length,
      ),
    ).toEqual([195, 18, 18, 30, 32, 67]);
  });

  it("puts the shirts, the pants and the boots A-Z, each in its own group", () => {
    expect(namesOfGroup("shirt").slice(0, 3)).toEqual([
      '"Good Grief" Shirt',
      "80's Shirt (F)",
      "80's Shirt (M)",
    ]);
    expect(namesOfGroup("pants").slice(0, 2)).toEqual([
      "Baggy Pants",
      "Dinosaur Pants",
    ]);
    expect(namesOfGroup("boots").slice(0, 2)).toEqual([
      "Cinderclown Shoes",
      "Combat Boots",
    ]);
    expect(namesOfGroup("boots").at(-1)).toBe("Work Boots");
  });

  it('has the 98 looks of "Shirt" as 1 row with a skin for each look, "Shirt 1" to "Shirt 98", and the 3 Sailor Shirts as 1 row', () => {
    const shirtNames = items.shirt.skinOrder.map(
      (skin) => items.shirt.skins[skin]?.name,
    );

    expect(getTabItemIds("items")).toContain("shirt");
    expect(getItemName("shirt")).toBe("Shirt 1");
    expect(shirtNames).toEqual(
      Array.from({ length: 98 }, (_, index) => `Shirt ${index + 1}`),
    );
    expect(getMatchingSkins("sailor_shirt", "")).toHaveLength(3);
  });

  it("finds a shirt, pants and boots of the Items tab by their names, and a look of a shirt by its number", () => {
    const itemIds = getTabItemIds("items");

    expect(searchItemIds(itemIds, "sailor shirt")).toEqual(["sailor_shirt"]);
    expect(searchItemIds(itemIds, "baggy")).toEqual(["baggy_pants"]);
    expect(searchItemIds(itemIds, "work boots")).toEqual(["work_boots"]);
    expect(searchItemIds(itemIds, "shirt 98")).toEqual(["shirt"]);
    expect(getMatchingSkins("shirt", "shirt 98")).toEqual(["shirt_1182"]);
  });

  it("puts the rings, the tools and the weapons A-Z, with the scythes in the weapons", () => {
    const names = itemNames("items");

    expect(namesOfGroup("ring").slice(0, 2)).toEqual([
      "Amethyst Ring",
      "Aquamarine Ring",
    ]);
    expect(namesOfGroup("tool").slice(0, 2)).toEqual([
      "Advanced Iridium Rod",
      "Axe",
    ]);
    expect(names.at(-1)).toBe("Yeti Tooth");
    expect(
      ["scythe", "golden_scythe", "iridium_scythe"].map(getTabGroup),
    ).toEqual(["weapon", "weapon", "weapon"]);
  });

  it("finds a ring, a tool and a weapon of the Items tab by its name", () => {
    const itemIds = getTabItemIds("items");

    expect(searchItemIds(itemIds, "ring of yoba")).toEqual(["ring_of_yoba"]);
    expect(searchItemIds(itemIds, "copper pan")).toEqual([
      "copper_pan",
      "copper_pan_tool",
    ]);
    expect(searchItemIds(itemIds, "slingshot")).toEqual([
      "galaxy_slingshot",
      "master_slingshot",
      "slingshot",
    ]);
  });

  it('puts the names that start with "?" after all other names, A-Z without the "?"', () => {
    const names = itemNames("decorations");
    const secretNames = names.filter((name) => name.startsWith("?"));

    expect(secretNames).toEqual([
      "??Foroguemon??",
      "??HMTGF??",
      "??Pinky Lemon??",
    ]);
    expect(names.slice(-secretNames.length)).toEqual(secretNames);
  });

  it("lists only the items of the tab", () => {
    expect(getTabItemIds("items")).toContain("keg");
    expect(getTabItemIds("items")).not.toContain("wood_chair");
    expect(getTabItemIds("decorations")).toContain("wood_chair");
    expect(getTabItemIds("decorations")).not.toContain("keg");
    expect(getTabItemIds("furniture")).toContain("oak_chair");
    expect(getTabItemIds("decorations")).not.toContain("oak_chair");
  });

  it("lists each item in exactly 1 tab", () => {
    expect(
      [
        ...getTabItemIds("items"),
        ...getTabItemIds("decorations"),
        ...getTabItemIds("furniture"),
      ].toSorted(),
    ).toEqual(Object.keys(items).toSorted());
  });

  it("lists the rugs in the furniture tab, A-Z with the other pieces", () => {
    const rugIds = Object.keys(items).filter(isRugItem);
    const furnitureIds = getTabItemIds("furniture");

    expect(rugIds).not.toEqual([]);
    expect(rugIds.every((itemId) => getItemTabId(itemId) === "furniture")).toBe(
      true,
    );
    expect(furnitureIds).toEqual(expect.arrayContaining(rugIds));
    expect(furnitureIds.indexOf("wrapper")).toBeGreaterThan(
      furnitureIds.indexOf("oak_chair"),
    );
    expect(furnitureIds.indexOf("aluminum_can")).toBeLessThan(
      furnitureIds.indexOf("oak_chair"),
    );
  });
});
