import { thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import { getSignCopy, getSignPlantDisplays, hasFaintBack } from "./signCopies";

// The sign at 10, 20 has its top-left pixel at 160, 320.
const signTile = { x: 10, y: 20 };
const heldOn = (equipmentId: string, more: Partial<IInstalledEquipment> = {}) =>
  thing(equipmentId, signTile, 5, { slot: "held", ...more });

describe("getSignCopy", () => {
  it("gives a chest in a colour as the plain chest, the first skin of the same game item (SV › Item.getOne)", () => {
    expect(items.chest.skins.blue_chest?.itemId).toBe(
      items.chest.skins.chest?.itemId,
    );
    expect(getSignCopy(heldOn("chest", { skin: "blue_chest" }))).toEqual(
      heldOn("chest", { skin: "chest" }),
    );
    expect(
      getSignCopy(heldOn("big_chest", { skin: "red_big_chest" })).skin,
    ).toBe("big_chest");
  });

  it("keeps every other item as it is, also a skin that is another game item", () => {
    const wine = heldOn("wine");
    const stoneSign = heldOn("sign", { skin: "stone_sign" });
    const blueHat = heldOn("party_hat", { skin: "party_hat_58" });

    expect(getSignCopy(wine)).toEqual(wine);
    expect(getSignCopy(stoneSign)).toEqual(stoneSign);
    expect(getSignCopy(blueHat)).toEqual(blueHat);
  });
});

describe("hasFaintBack", () => {
  it.each([
    ["Wine", "wine", true],
    ["Dried Fruit", "dried_fruit", true],
    ["Smoked Fish", "smoked_fish", true],
    ["Specific Bait", "specific_bait", true],
    ["Free Cactus", "cactus", true],
    ["Parsnip", "parsnip", false],
    ["Bait", "bait", false],
    ["Oak Chair", "oak_chair", false],
    ["Cowboy Hat", "cowboy_hat", false],
    ["Magic Cowboy Hat", "magic_cowboy_hat", true],
    ["Magic Turban", "magic_turban", true],
  ])("gives %s a faint copy: %s", (_, equipmentId, faint) => {
    expect(hasFaintBack(heldOn(equipmentId))).toBe(faint);
  });
});

describe("getSignPlantDisplays", () => {
  const plantParts = items.cactus.skins.cactus?.plantParts;
  const parts = { bottom: 2, middle: 5, top: 7 };

  it("draws the parts of the plant at 1.5 × 0.75 screen pixels for each sprite pixel, from the middle of the menu box down (SV › RandomizedPlantFurniture.drawInMenu)", () => {
    expect(getSignPlantDisplays(heldOn("cactus", { parts }), signTile)).toEqual(
      [
        {
          back: { height: 5, width: 5, x: 166, y: 319 },
          front: { height: 5, width: 5, x: 166, y: 318 },
          sprite: plantParts?.bottom[2],
        },
        {
          back: { height: 5, width: 5, x: 165, y: 317 },
          front: { height: 5, width: 5, x: 165, y: 316 },
          sprite: plantParts?.middle[5],
        },
        {
          back: { height: 5, width: 5, x: 165, y: 312 },
          front: { height: 5, width: 5, x: 165, y: 311 },
          sprite: plantParts?.top[7],
        },
      ],
    );
  });

  it("draws the first part of each kind for a plant with no parts, and nothing for an item that is not a plant", () => {
    const sprites = getSignPlantDisplays(heldOn("cactus"), signTile)?.map(
      ({ sprite }) => sprite,
    );

    expect(sprites).toEqual([
      plantParts?.bottom[0],
      plantParts?.middle[0],
      plantParts?.top[0],
    ]);
    expect(getSignPlantDisplays(heldOn("oak_chair"), signTile)).toBeUndefined();
  });
});
