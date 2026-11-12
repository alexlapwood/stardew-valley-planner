import { items } from "./game/items.json";

const allSkins = Object.values(items).flatMap((item) =>
  item.skinOrder.map((skin) => item.skins[skin]),
);

const namesOf = (itemId: string) =>
  Object.entries(items).flatMap(([key, item]) =>
    item.skinOrder
      .filter((skin) => item.skins[skin]?.itemId === itemId)
      .map((skin) => `${key} › ${skin} › ${item.skins[skin]?.name}`),
  );

describe("the held-only items of the export", () => {
  it.each([
    ["Artifact Spot", "(O)590"],
    ["Seed Spot", "(O)SeedSpot"],
    ["Stone Base", "(O)449"],
    ["Golden Walnut", "(O)73"],
    ["Qi Gem", "(O)858"],
    ["Gold Coin", "(O)GoldCoin"],
    ["Lost Book", "(O)102"],
    ["Stardrop", "(O)434"],
    ["Pet License", "(O)PetLicense"],
  ])(
    "has no %s, which never goes in the inventory, so no holder gets it",
    (_, itemId) => {
      expect(allSkins.some((skin) => skin?.itemId === itemId)).toBe(false);
    },
  );

  it.each([
    ["(O)DriedFruit", "dried_fruit › dried_fruit › Dried Fruit"],
    [
      "(O)DriedMushrooms",
      "dried_mushrooms › dried_mushrooms › Dried Mushrooms",
    ],
    ["(O)SmokedFish", "smoked_fish › smoked_fish › Smoked Fish"],
    ["(O)685", "bait › bait › Bait"],
    ["(O)SpecificBait", "specific_bait › specific_bait › Specific Bait"],
  ])(
    "gives %s its own row with its full name, not the name of its flavour",
    (itemId, row) => {
      expect(namesOf(itemId)).toEqual([row]);
    },
  );

  it("has no row for the cut names of the flavoured items", () => {
    expect(Object.keys(items)).not.toContain("dried");
    expect(Object.keys(items)).not.toContain("smoked");
  });

  it("names each Party Hat by its colour, and keeps the row and the skin keys", () => {
    const { party_hat: partyHat } = items;

    expect(partyHat.name).toBe("Party Hat");
    expect(
      partyHat.skinOrder.map((skin) => [skin, partyHat.skins[skin]?.name]),
    ).toEqual([
      ["party_hat_57", "Red Party Hat"],
      ["party_hat_58", "Blue Party Hat"],
      ["party_hat_59", "Green Party Hat"],
    ]);
  });
});
