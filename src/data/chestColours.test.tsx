import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";

import { testFarmMap } from "../__mocks__/testFarmMap";
import { thing } from "../__mocks__/testHolders";
import EquipmentMenuItem from "../components/SideMenu/EquipmentMenu/EquipmentMenuItem/EquipmentMenuItem";
import { equipmentForRegion } from "../helpers/equipmentPlacement";
import { canHold } from "../helpers/holders";
import { canInstallAt } from "../helpers/placementRules";
import { items } from "./game/items.json";

// The picker of the game in its order (SV › Menus.DiscreteColorPicker), after
// "no colour", which is the plain chest.
const colourNames = [
  "Blue",
  "Light Blue",
  "Teal",
  "Aquamarine",
  "Green",
  "Lime",
  "Yellow",
  "Amber",
  "Orange",
  "Red",
  "Maroon",
  "Light Pink",
  "Pink",
  "Magenta",
  "Purple",
  "Dark Purple",
  "Dark Grey",
  "Grey",
  "Light Grey",
  "White",
];

// The plain chests as the planner had them before the colours, so a plan of
// an older version shows the same chests.
const plainChests: Record<string, Omit<IItemSkin, "icon">> = {
  big_chest: {
    itemId: "(BC)BigChest",
    name: "Big Chest",
    sprite: [272, 0, 16, 32],
  },
  big_stone_chest: {
    itemId: "(BC)BigStoneChest",
    name: "Big Stone Chest",
    sprite: [320, 0, 16, 32],
  },
  chest: { itemId: "(BC)130", name: "Chest", sprite: [640, 0, 16, 32] },
  stone_chest: {
    itemId: "(BC)232",
    name: "Stone Chest",
    sprite: [176, 96, 16, 32],
  },
};

const chestIds = Object.keys(plainChests);

const colourSkinsOf = (chestId: string) =>
  items[chestId].skinOrder.slice(1).flatMap((key) => {
    const skin = items[chestId].skins[key];

    return skin === undefined ? [] : [skin];
  });

const heldChest = (skin: string) =>
  thing("chest", { x: 10, y: 10 }, 5, { skin, slot: "held" });

function renderChestRow() {
  const [isOpen, setIsOpen] = createSignal(false);
  const selectEquipment = vitest.fn();
  const itemsImage = document.createElement("canvas");

  render(() => (
    <EquipmentMenuItem
      changeDye={vitest.fn()}
      date={0}
      equipmentId="chest"
      isOpen={isOpen()}
      itemsImage={itemsImage}
      selectEquipment={selectEquipment}
      setIsOpen={setIsOpen}
      turnEquipment={vitest.fn()}
    />
  ));

  return { selectEquipment };
}

describe("the chest colours of the game data", () => {
  it.each(chestIds)(
    "gives %s the plain look first, then the 20 colours of the picker in its order",
    (chestId) => {
      const { name } = plainChests[chestId];
      const item = items[chestId];

      expect(item.skinOrder[0]).toBe(chestId);
      expect(item.skinOrder.map((key) => item.skins[key]?.name)).toEqual([
        name,
        ...colourNames.map((colour) => `${colour} ${name}`),
      ]);
    },
  );

  it.each(chestIds)("keeps the plain %s as it was", (chestId) => {
    const { sprite } = plainChests[chestId];

    expect(items[chestId].skins[chestId]).toEqual({
      ...plainChests[chestId],
      icon: sprite,
      onPedestal: true,
    });
  });

  it("gives each colour its own sprite, which is also its icon, on the item of its chest, and no pedestal", () => {
    const colourSkins = chestIds.flatMap((chestId) =>
      colourSkinsOf(chestId).map((skin) => ({ chestId, skin })),
    );
    const sprites = new Set(colourSkins.map(({ skin }) => skin.sprite?.join()));

    expect(colourSkins).toHaveLength(80);
    expect(sprites.size).toBe(80);
    colourSkins.forEach(({ chestId, skin }) => {
      expect(skin).toEqual({
        icon: skin.sprite,
        itemId: plainChests[chestId].itemId,
        name: skin.name,
        sprite: [expect.any(Number), expect.any(Number), 16, 32],
      });
    });
  });

  it("gives the Junimo Chest no colours, because the game has no picker for it", () => {
    expect(items.junimo_chest.skinOrder).toEqual(["junimo_chest"]);
  });
});

describe("a chest colour in the plan", () => {
  it("shows the 21 skins in the dropdown of the Chest row, each with its own icon, and puts the picked colour in hand", () => {
    const { selectEquipment } = renderChestRow();

    fireEvent.click(screen.getByTestId("equipment-dropdown--trigger"));

    const optionIds = screen
      .getAllByTestId(/^equipment-chest--/u)
      .slice(1)
      .map((option) => option.dataset.testid);
    const blue = screen.getByTestId("equipment-chest--blue_chest");
    const [x, y] = items.chest.skins.blue_chest?.icon ?? [];

    expect(optionIds).toEqual(
      items.chest.skinOrder.map((key) => `equipment-chest--${key}`),
    );
    expect(
      blue.querySelector<HTMLElement>(".sprite")?.style.backgroundPosition,
    ).toBe(`-${x}px -${y}px`);

    fireEvent.click(blue);

    expect(selectEquipment).toHaveBeenCalledWith("chest", "blue_chest");
  });

  it("puts a coloured chest down with its colour, on the tiles that take the plain chest", () => {
    const [chest] = equipmentForRegion(
      { id: "chest", skin: "red_chest", type: "equipment" },
      { x1: 30, x2: 30, y1: 30, y2: 30 },
      5,
    );
    const tiles = [
      [30, 30],
      [64, 17],
      [60, 14],
    ];

    expect(chest).toMatchObject({ equipmentId: "chest", skin: "red_chest" });
    expect(
      tiles.map(([x, y]) => canInstallAt(testFarmMap, chest, x, y)),
    ).toEqual([true, false, false]);
    expect(
      tiles.map(([x, y]) => canInstallAt(testFarmMap, chest, x, y)),
    ).toEqual(
      tiles.map(([x, y]) =>
        canInstallAt(
          testFarmMap,
          { equipmentId: "chest", skin: "chest" },
          x,
          y,
        ),
      ),
    );
  });

  it("takes only the plain chest on the Item Pedestal, because the game never gives a coloured chest as an item", () => {
    const pedestal = thing("item_pedestal", { x: 10, y: 10 }, 0);

    expect([
      canHold(pedestal, heldChest("chest")),
      canHold(pedestal, heldChest("blue_chest")),
    ]).toEqual([true, false]);
  });
});
