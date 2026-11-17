import { fireEvent, render, screen } from "@solidjs/testing-library";
import { type ComponentProps, createSignal } from "solid-js";

import {
  recordCanvases,
  signFrontDraws,
} from "../../../../__mocks__/testCanvases";
import { torchIds } from "../../../../__mocks__/testPlantAndFlames";
import { items } from "../../../../data/game/items.json";
import type { TDyeChoice } from "../../../../helpers/clothesDye";
import { pickEquipment, turnItemInHand } from "../../../../helpers/handTurn";
import EquipmentMenuItem from "./EquipmentMenuItem";

type TItemProps = ComponentProps<typeof EquipmentMenuItem>;

const itemsImage = document.createElement("canvas");

// The hand changes as the page changes it, so a test can start with a piece in
// hand.
function renderItem(props: Partial<TItemProps> = {}, inHand?: ISelectedItem) {
  const [isOpen, setIsOpen] = createSignal(false);
  const [selectedItem, setSelectedItem] = createSignal(inHand);
  const [dye, setDye] = createSignal<TDyeChoice>();
  const selectEquipment = vitest.fn(
    (
      equipmentId: string,
      skin: string,
      text?: string,
      dyeColor?: IDyeColor,
    ) => {
      setSelectedItem((current) =>
        pickEquipment(current, equipmentId, skin, text, dyeColor),
      );
    },
  );
  const turnEquipment = vitest.fn(() => {
    setSelectedItem(turnItemInHand);
  });

  const result = render(() => (
    <EquipmentMenuItem
      changeDye={setDye}
      date={0}
      dye={dye()}
      equipmentId="scarecrow"
      isOpen={isOpen()}
      itemsImage={itemsImage}
      selectEquipment={selectEquipment}
      selectedItem={selectedItem()}
      setIsOpen={setIsOpen}
      turnEquipment={turnEquipment}
      {...props}
    />
  ));

  return {
    ...result,
    dye,
    isOpen,
    selectedItem,
    selectEquipment,
    turnEquipment,
  };
}

function trigger() {
  return screen.getByTestId("equipment-dropdown--trigger");
}

function turnButton(equipmentId: string) {
  return screen.queryByTestId(`equipment-turn--${equipmentId}`);
}

function clickTurn(equipmentId: string) {
  const button = turnButton(equipmentId);

  if (button === null) {
    throw new Error(`The ${equipmentId} row has no Turn button.`);
  }

  fireEvent.click(button);
}

function iconBox(container: HTMLElement) {
  const box = shownRow(container).querySelector<HTMLElement>(
    ".sdv-list-item-icon > .PanelIcon",
  );

  if (box === null) {
    throw new Error("The row has no icon slot.");
  }

  return box;
}

function iconSprite(container: HTMLElement) {
  return iconBox(container).querySelector<HTMLElement>(".sprite")?.style
    .backgroundPosition;
}

function spritePosition(rect: TSpriteRect | undefined) {
  return rect
    ?.slice(0, 2)
    .map((position) => `${-position}px`)
    .join(" ");
}

function lookSprite(equipmentId: string, turn: number) {
  return spritePosition(
    items[equipmentId].skins[equipmentId]?.turns?.[turn]?.sprite,
  );
}

const chairInHand = (turn?: number): ISelectedItem => ({
  id: "oak_chair",
  skin: "oak_chair",
  type: "equipment",
  ...(turn === undefined ? {} : { turn }),
});

const mannequinInHand = (turn?: number): ISelectedItem => ({
  id: "mannequin_m",
  skin: "mannequin_m",
  type: "equipment",
  ...(turn === undefined ? {} : { turn }),
});

const iconPosition = () =>
  screen
    .getByTestId("equipment-mannequin_m--mannequin_m")
    .querySelector<HTMLElement>(".sprite")?.style.backgroundPosition;

function shownRow(container: HTMLElement) {
  const row = container.querySelector<HTMLElement>(":scope > div > div");

  if (row === null) {
    throw new Error("The row is not there.");
  }

  return row;
}

function options(container: HTMLElement) {
  return container.querySelectorAll<HTMLElement>(
    ".margin-left > .sdv-list-item",
  );
}

const spritesOf = (equipmentId: string, skin: string) =>
  Array.from(
    screen
      .getByTestId(`equipment-${equipmentId}--${skin}`)
      .querySelectorAll<HTMLElement>(".sdv-list-item-icon .sprite"),
    (sprite) => sprite.style.backgroundPosition,
  );

const signInHand = (skin: string): ISelectedItem => ({
  id: "sign",
  skin,
  type: "equipment",
});

const textField = () =>
  screen.queryByTestId<HTMLInputElement>("sign-text--sign");

function typeText(text: string) {
  const field = textField();

  if (field === null) {
    throw new Error("The row has no text field.");
  }

  fireEvent.input(field, { target: { value: text } });
}

function pickSignSkin(skin: string) {
  fireEvent.click(trigger());
  fireEvent.click(screen.getByTestId(`equipment-sign--${skin}`));
}

const pieceInHand = (equipmentId: string, skin = equipmentId) => ({
  id: equipmentId,
  skin,
  type: "equipment" as const,
});

const dyeMenu = () => screen.queryByTestId("dye-menu");

const dyeSlider = (equipmentId: string, channel: string) =>
  screen.getByTestId<HTMLInputElement>(
    `dye-slider--${equipmentId}--${channel}`,
  );

const noDyeBox = (equipmentId: string) =>
  screen.getByTestId<HTMLInputElement>(`dye-no-dye--${equipmentId}`);

const sliderValues = (equipmentId: string) =>
  ["hue", "saturation", "value"].map(
    (channel) => dyeSlider(equipmentId, channel).value,
  );

function moveDyeSlider(equipmentId: string, channel: string, value: number) {
  fireEvent.input(dyeSlider(equipmentId, channel), { target: { value } });
}

const findDyedIcon = (equipmentId: string) =>
  screen
    .getByTestId(`equipment-${equipmentId}--${equipmentId}`)
    .querySelector("canvas");

function dyedIcon(equipmentId: string) {
  const canvas = findDyedIcon(equipmentId);

  if (canvas === null) {
    throw new Error("The row has no dyed icon.");
  }

  return canvas;
}

describe("<EquipmentMenuItem />", () => {
  it("renders correctly", () => {
    const { container } = renderItem();

    expect(container).toMatchSnapshot();
  });

  it("selects the item when clicked", () => {
    const { selectEquipment } = renderItem();

    fireEvent.click(screen.getByTestId("equipment-scarecrow--scarecrow"));

    expect(selectEquipment).toHaveBeenCalledWith("scarecrow", "scarecrow");
  });

  describe("equipment with multiple skins", () => {
    it("shows extra skins when clicking the dropdown trigger", () => {
      const { container } = renderItem();

      fireEvent.click(trigger());

      expect(container.querySelectorAll(".sdv-list-item")).toHaveLength(
        items.scarecrow.skinOrder.length + 1,
      );
    });

    it("hides extra skins when clicking the dropdown trigger if the dropdown is already open", () => {
      const { container } = renderItem();

      fireEvent.click(trigger());
      fireEvent.click(trigger());

      expect(container.querySelectorAll(".sdv-list-item")).toHaveLength(1);
    });

    it("puts the dropdown trigger at the right end of the row", () => {
      const { container } = renderItem();

      expect(shownRow(container).lastElementChild).toBe(trigger());
    });

    it("has no dropdown trigger for an item with 1 skin", () => {
      renderItem({ equipmentId: "keg" });

      expect(screen.queryByTestId("equipment-dropdown--trigger")).toBeNull();
    });

    it("names the dropdown trigger after the shown skin for a screen reader, and tells if the list is open", () => {
      renderItem({ equipmentId: "fence" });

      expect(trigger().getAttribute("aria-label")).toBe("Skins for Wood Fence");
      expect(trigger().getAttribute("aria-expanded")).toBe("false");

      fireEvent.click(trigger());

      expect(trigger().getAttribute("aria-expanded")).toBe("true");

      fireEvent.click(screen.getByTestId("equipment-fence--stone_fence"));

      expect(trigger().getAttribute("aria-label")).toBe(
        "Skins for Stone Fence",
      );
    });
  });

  describe("Turn button", () => {
    const benchInHand: ISelectedItem = {
      id: "oak_bench",
      skin: "oak_bench",
      turn: 1,
      type: "equipment",
    };

    it.each([
      "oak_chair",
      "oak_bench",
      "mahogany_dining_table",
      "dining_chair",
    ])("is on the row of %s, which turns", (equipmentId) => {
      renderItem({ equipmentId });

      expect(turnButton(equipmentId)).not.toBeNull();
    });

    it.each(["aluminum_can", "oak_table", "decorative_lantern", "scarecrow"])(
      "is not on the row of %s, which has 1 look",
      (equipmentId) => {
        renderItem({ equipmentId });

        expect(turnButton(equipmentId)).toBeNull();
      },
    );

    it("has the name Turn only for a screen reader, and no title", () => {
      const { container } = renderItem({ equipmentId: "oak_chair" });
      const button = turnButton("oak_chair");

      expect(button?.getAttribute("aria-label")).toBe("Turn");
      expect(button?.textContent).toBe("⟳");
      expect(button?.firstElementChild?.getAttribute("aria-hidden")).toBe(
        "true",
      );
      expect(container.querySelectorAll("[title]")).toHaveLength(0);
    });

    it("goes before the dropdown trigger, which stays at the right end of the row", () => {
      const { container } = renderItem({ equipmentId: "dining_chair" });

      expect(shownRow(container).lastElementChild).toBe(trigger());
      expect(trigger().previousElementSibling).toBe(turnButton("dining_chair"));
    });

    it("turns the piece in hand, and does not select the row again", () => {
      const { selectEquipment, selectedItem, turnEquipment } = renderItem(
        { equipmentId: "oak_chair" },
        chairInHand(1),
      );

      clickTurn("oak_chair");

      expect(turnEquipment).toHaveBeenCalledOnce();
      expect(selectEquipment).not.toHaveBeenCalled();
      expect(selectedItem()).toEqual(chairInHand(2));
    });

    it.each([
      ["an empty hand", undefined],
      ["another piece in hand", benchInHand],
    ])(
      "picks the row once and turns it to its first side look, from %s",
      (_, inHand) => {
        const { selectEquipment, selectedItem, turnEquipment } = renderItem(
          { equipmentId: "oak_chair" },
          inHand,
        );

        clickTurn("oak_chair");

        expect(selectEquipment).toHaveBeenCalledExactlyOnceWith(
          "oak_chair",
          "oak_chair",
        );
        expect(turnEquipment).toHaveBeenCalledOnce();
        expect(selectedItem()).toEqual(chairInHand(1));
      },
    );

    it("goes round the looks of the piece, and back to the front", () => {
      const { selectedItem } = renderItem({ equipmentId: "oak_chair" });

      const looks = [1, 2, 3, 4].map(() => {
        clickTurn("oak_chair");

        return selectedItem();
      });

      expect(looks).toEqual([
        chairInHand(1),
        chairInHand(2),
        chairInHand(3),
        chairInHand(),
      ]);
    });

    it("closes the open dropdown of its row when it picks the row, as a row click does", () => {
      const { container, isOpen } = renderItem({ equipmentId: "dining_chair" });

      fireEvent.click(trigger());
      clickTurn("dining_chair");

      expect(isOpen()).toBe(false);
      expect(options(container)).toHaveLength(0);
    });

    it("closes the open dropdown of its row when it turns the piece in hand", () => {
      const { container, isOpen, selectEquipment, turnEquipment } = renderItem(
        { equipmentId: "dining_chair" },
        {
          id: "dining_chair",
          skin: "dining_chair_67",
          turn: 1,
          type: "equipment",
        },
      );

      fireEvent.click(trigger());
      clickTurn("dining_chair");

      expect(isOpen()).toBe(false);
      expect(options(container)).toHaveLength(0);
      expect(turnEquipment).toHaveBeenCalledOnce();
      expect(selectEquipment).not.toHaveBeenCalled();
    });
  });

  describe("torch row", () => {
    const torchRows = torchIds.flatMap((torchId): [string, boolean][] => [
      [torchId, true],
      [torchId, false],
    ]);

    it.each(torchRows)(
      "has no Flame button, because the flame of %s always shows (in hand: %s)",
      (torchId, isInHand) => {
        const { container } = renderItem(
          { equipmentId: torchId },
          isInHand
            ? { id: torchId, skin: torchId, type: "equipment" }
            : undefined,
        );

        expect(screen.queryAllByRole("button")).toEqual([]);
        expect(container.textContent).not.toMatch(/🔥|flame/iu);
      },
    );
  });

  describe("cactus row", () => {
    const skin = items.cactus.skins.cactus;
    const cactusInHand: ISelectedItem = {
      id: "cactus",
      skin: "cactus",
      type: "equipment",
    };
    const partSprites = [
      ...(skin?.plantParts?.bottom ?? []),
      ...(skin?.plantParts?.middle ?? []),
      ...(skin?.plantParts?.top ?? []),
    ].map(spritePosition);

    it.each([
      ["not in hand", undefined],
      ["in hand", cactusInHand],
    ])(
      "shows the icon of the skin, with the whole cactus, not one of its parts, %s",
      (_, inHand) => {
        const { container } = renderItem({ equipmentId: "cactus" }, inHand);
        const [, , , height = 0] = skin?.icon ?? [];
        const fitted = iconBox(container).firstElementChild;

        expect(partSprites).not.toHaveLength(0);
        expect(iconSprite(container)).toBe(spritePosition(skin?.icon));
        expect(partSprites).not.toContain(iconSprite(container));
        expect(height).toBeGreaterThan(16);
        expect(
          fitted instanceof HTMLElement ? fitted.style.transform : undefined,
        ).toBe(`scale(${16 / height})`);
      },
    );
  });

  describe("icon of the piece in hand", () => {
    it("shows the look in hand on the row of the piece in hand", () => {
      const { container } = renderItem(
        { equipmentId: "oak_chair" },
        chairInHand(1),
      );

      expect(iconSprite(container)).toBe(lookSprite("oak_chair", 1));
      expect(iconBox(container).style.transform).toBe("");
    });

    it("mirrors a flipped look", () => {
      const { container } = renderItem(
        { equipmentId: "oak_chair" },
        chairInHand(3),
      );

      expect(items.oak_chair.skins.oak_chair?.turns?.[3]?.flipped).toBe(true);
      expect(iconSprite(container)).toBe(lookSprite("oak_chair", 3));
      expect(iconBox(container).style.transform).toBe("scaleX(-1)");
    });

    it("shows the front on a row that is not in hand", () => {
      const { container } = renderItem(
        { equipmentId: "oak_chair" },
        { id: "oak_bench", skin: "oak_bench", turn: 3, type: "equipment" },
      );

      expect(iconSprite(container)).toBe(
        spritePosition(items.oak_chair.skins.oak_chair?.icon),
      );
      expect(iconBox(container).style.transform).toBe("");
    });

    it("shows the front again when the piece in hand turns back to it", () => {
      const { container } = renderItem(
        { equipmentId: "oak_chair" },
        chairInHand(3),
      );

      clickTurn("oak_chair");

      expect(iconSprite(container)).toBe(
        spritePosition(items.oak_chair.skins.oak_chair?.icon),
      );
      expect(iconBox(container).style.transform).toBe("");
    });

    it.each([
      ["oak_bench", 3],
      ["mahogany_dining_table", 1],
    ])(
      "fits the tall look of %s in the 16 px box, by its longest side as a wide front",
      (equipmentId, turn) => {
        const { container } = renderItem(
          { equipmentId },
          { id: equipmentId, skin: equipmentId, turn, type: "equipment" },
        );
        const [, , width = 0, height = 0] =
          items[equipmentId].skins[equipmentId]?.turns?.[turn]?.sprite ?? [];
        const fitted = iconBox(container).firstElementChild;

        expect(height).toBeGreaterThan(width);
        expect(iconBox(container).style.width).toBe("16px");
        expect(iconBox(container).style.height).toBe("16px");
        expect(
          fitted instanceof HTMLElement ? fitted.style.transform : undefined,
        ).toBe(`scale(${16 / height})`);
      },
    );
  });

  describe("mannequin row", () => {
    const mannequin = items.mannequin_m.skins.mannequin_m;

    it("turns the mannequin through its 4 looks with the Turn button, and back to the front", () => {
      const { selectedItem } = renderItem({ equipmentId: "mannequin_m" });

      const looks = [1, 2, 3, 4].map(() => {
        clickTurn("mannequin_m");

        return selectedItem();
      });

      expect(looks).toEqual([
        mannequinInHand(1),
        mannequinInHand(2),
        mannequinInHand(3),
        mannequinInHand(),
      ]);
    });

    it.each([1, 2, 3])(
      "shows look %s of the mannequin in hand on its row",
      (turn) => {
        renderItem({ equipmentId: "mannequin_m" }, mannequinInHand(turn));

        expect(iconPosition()).toBe(
          spritePosition(mannequin?.turns?.[turn]?.sprite),
        );
      },
    );

    it.each([
      ["at the front in hand", mannequinInHand()],
      ["not in hand", undefined],
    ])("shows the icon of the game for a mannequin %s", (_, inHand) => {
      renderItem({ equipmentId: "mannequin_m" }, inHand);

      expect(iconPosition()).toBe(spritePosition(mannequin?.icon));
    });
  });

  describe("hat row", () => {
    it("draws the icon of a Prismatic hat on a canvas in the colour of the time, as the map does (SV › Hat.drawInMenu)", () => {
      recordCanvases();
      renderItem({ equipmentId: "magic_turban" });

      expect(spritesOf("magic_turban", "magic_turban")).toEqual([]);
      expect(findDyedIcon("magic_turban")).not.toBeNull();
    });

    it("keeps the icon of a hat that is not Prismatic in its own colours, from the items image", () => {
      renderItem({ equipmentId: "cowboy_hat" });

      expect(spritesOf("cowboy_hat", "cowboy_hat")).toEqual([
        spritePosition(items.cowboy_hat.skins.cowboy_hat?.icon),
      ]);
      expect(findDyedIcon("cowboy_hat")).toBeNull();
    });
  });

  describe("clothes rows", () => {
    it('shows the 98 looks of "Shirt" in the skins of 1 row, from "Shirt 1" to "Shirt 98"', () => {
      const { container } = renderItem({ equipmentId: "shirt" });

      expect(screen.getByLabelText("Skins for Shirt 1")).toBeDefined();
      fireEvent.click(trigger());
      expect(options(container)).toHaveLength(98);
      expect(options(container)[97]?.dataset.testid).toBe(
        "equipment-shirt--shirt_1182",
      );
      expect(items.shirt.skins.shirt_1182?.name).toBe("Shirt 98");
    });

    it("draws the 8 px icon of the shirt on the row and of each shirt in its skins at its own size, not grown to the 16 px slot", () => {
      const { container } = renderItem({ equipmentId: "shirt" });

      fireEvent.click(trigger());

      const boxes = Array.from(
        container.querySelectorAll<HTMLElement>(".PanelIcon > div"),
      );

      expect(boxes).toHaveLength(99);
      expect(new Set(boxes.map((box) => box.style.transform))).toEqual(
        new Set(["scale(1)"]),
      );
    });

    it("shows the icon of a shirt, pants and boots in the colours of the game menu", () => {
      renderItem({ equipmentId: "shirt" });
      renderItem({ equipmentId: "baggy_pants" });

      expect(spritesOf("shirt", "shirt_1001")).toEqual([
        spritePosition(items.shirt.skins.shirt_1001?.icon),
      ]);
      expect(spritesOf("baggy_pants", "baggy_pants")).toEqual([
        spritePosition(items.baggy_pants.skins.baggy_pants?.icon),
      ]);
    });
  });

  it("updates the selected equipment when equipment is clicked", () => {
    const { selectEquipment } = renderItem();

    fireEvent.click(trigger());
    fireEvent.click(screen.getByTestId("equipment-scarecrow--rarecrow_110"));

    expect(selectEquipment).toHaveBeenCalledWith("scarecrow", "rarecrow_110");
  });

  describe("closing the dropdown", () => {
    it("closes when the user picks a skin", () => {
      const { container, isOpen } = renderItem();

      fireEvent.click(trigger());
      fireEvent.click(screen.getByTestId("equipment-scarecrow--rarecrow_110"));

      expect(isOpen()).toBe(false);
      expect(options(container)).toHaveLength(0);
      expect(shownRow(container).dataset.testid).toBe(
        "equipment-scarecrow--rarecrow_110",
      );
    });

    it("closes when the user selects the row", () => {
      const { container, isOpen, selectEquipment } = renderItem();

      fireEvent.click(trigger());
      fireEvent.click(shownRow(container));

      expect(isOpen()).toBe(false);
      expect(selectEquipment).toHaveBeenCalledExactlyOnceWith(
        "scarecrow",
        "scarecrow",
      );
    });

    it("closes when the user clicks away from it", () => {
      const { container, isOpen, selectEquipment } = renderItem();

      fireEvent.click(trigger());
      fireEvent.mouseDown(document.body);
      fireEvent.mouseUp(document.body);

      expect(isOpen()).toBe(false);
      expect(options(container)).toHaveLength(0);
      expect(selectEquipment).not.toHaveBeenCalled();
    });

    it("closes with Esc", () => {
      const { container, isOpen, selectEquipment } = renderItem();

      fireEvent.click(trigger());
      fireEvent.keyDown(document, { key: "Escape" });

      expect(isOpen()).toBe(false);
      expect(options(container)).toHaveLength(0);
      expect(selectEquipment).not.toHaveBeenCalled();
    });

    it("does not close another dropdown with Esc when its own is closed", () => {
      const setIsOpen = vitest.fn();
      renderItem({ isOpen: false, setIsOpen });

      fireEvent.keyDown(document, { key: "Escape" });

      expect(setIsOpen).not.toHaveBeenCalled();
    });

    it("stays open when the user presses inside it", () => {
      const { container, isOpen } = renderItem();

      fireEvent.click(trigger());

      const option = options(container)[1];

      fireEvent.mouseDown(option);
      fireEvent.mouseUp(option);

      expect(isOpen()).toBe(true);
    });

    it("does not close another dropdown when the closed row is selected", () => {
      const setIsOpen = vitest.fn();
      const { container } = renderItem({ isOpen: false, setIsOpen });

      fireEvent.click(shownRow(container));

      expect(setIsOpen).not.toHaveBeenCalled();
    });
  });

  describe("the text of a Text Sign", () => {
    it("shows a text field of 60 letters under the row only while the Text Sign is in hand", () => {
      renderItem({ equipmentId: "sign" }, signInHand("wood_sign"));

      expect(textField()).toBeNull();

      pickSignSkin("text_sign");

      expect(textField()?.maxLength).toBe(60);
      expect(textField()?.getAttribute("aria-label")).toBe("Sign text");

      pickSignSkin("stone_sign");

      expect(textField()).toBeNull();
    });

    it("puts the typed text in the Text Sign in hand", () => {
      const { selectedItem, selectEquipment } = renderItem(
        { equipmentId: "sign" },
        signInHand("text_sign"),
      );

      typeText("Melons");

      expect(selectEquipment).toHaveBeenLastCalledWith(
        "sign",
        "text_sign",
        "Melons",
      );
      expect(selectedItem()).toEqual({
        ...signInHand("text_sign"),
        text: "Melons",
      });
    });

    it("keeps the text for the next pick of the Text Sign, and puts no text in another sign", () => {
      const { selectedItem } = renderItem(
        { equipmentId: "sign" },
        signInHand("stone_sign"),
      );

      pickSignSkin("text_sign");
      typeText("Melons");
      pickSignSkin("wood_sign");

      expect(selectedItem()).toEqual(signInHand("wood_sign"));

      pickSignSkin("text_sign");

      expect(selectedItem()).toEqual({
        ...signInHand("text_sign"),
        text: "Melons",
      });
      expect(textField()?.value).toBe("Melons");
    });
  });

  describe("the dye panel", () => {
    // jsdom has no 2D context.
    beforeEach(() => {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each([
      ["a shirt that can be dyed", "backpack_shirt"],
      ["pants that can be dyed", "baggy_pants"],
    ])(
      "opens under the row of %s in hand, as the field of a Text Sign",
      (_, equipmentId) => {
        renderItem({ equipmentId }, pieceInHand(equipmentId));

        expect(dyeMenu()?.previousElementSibling).toBe(
          screen.getByTestId(`equipment-${equipmentId}--${equipmentId}`),
        );
      },
    );

    it.each([
      ["a shirt that cannot be dyed", "shirt", "shirt_1001"],
      [
        "the skin of a row that cannot be dyed",
        "heart_shirt",
        "heart_shirt_1028",
      ],
      ["a prismatic shirt", "prismatic_shirt", "prismatic_shirt_1223"],
      ["prismatic pants", "prismatic_pants", "prismatic_pants"],
      ["boots", "work_boots", "work_boots"],
      ["a hat", "cowboy_hat", "cowboy_hat"],
    ])("does not open for %s in hand", (_, equipmentId, skin) => {
      renderItem({ equipmentId }, pieceInHand(equipmentId, skin));

      expect(dyeMenu()).toBeNull();
    });

    it("does not open on a row that can be dyed and is not in hand", () => {
      renderItem({ equipmentId: "backpack_shirt" }, pieceInHand("baggy_pants"));

      expect(dyeMenu()).toBeNull();
    });

    it('has the label "Dye", a hidden swatch, "No dye" checked and H, S and V sliders from 0 to 100 at the colour of the piece', () => {
      const { selectedItem } = renderItem(
        { equipmentId: "backpack_shirt" },
        pieceInHand("backpack_shirt"),
      );

      expect(screen.getByRole("group").getAttribute("aria-label")).toBe("Dye");
      expect(noDyeBox("backpack_shirt").checked).toBe(true);
      expect(
        screen.getByTestId("dye-swatch--backpack_shirt").classList,
      ).toContain("hidden");
      expect(
        ["hue", "saturation", "value"].map((channel) => {
          const { max, min } = dyeSlider("backpack_shirt", channel);

          return [
            dyeSlider("backpack_shirt", channel).getAttribute("aria-label"),
            min,
            max,
          ];
        }),
      ).toEqual([
        ["Dye hue", "0", "100"],
        ["Dye saturation", "0", "100"],
        ["Dye value", "0", "100"],
      ]);
      expect(sliderValues("backpack_shirt")).toEqual(["0", "100", "100"]);
      expect(selectedItem()).not.toHaveProperty("dye");
    });

    it("puts the colour of the sliders in the hand with the piece from the first move of a slider", () => {
      const { selectedItem } = renderItem(
        { equipmentId: "backpack_shirt" },
        pieceInHand("backpack_shirt"),
      );

      moveDyeSlider("backpack_shirt", "hue", 50);

      expect(selectedItem()).toEqual({
        ...pieceInHand("backpack_shirt"),
        dye: { blue: 255, green: 255, red: 0 },
      });
      expect(noDyeBox("backpack_shirt").checked).toBe(false);
      expect(
        screen.getByTestId("dye-swatch--backpack_shirt").style.backgroundColor,
      ).toBe("rgb(0, 255, 255)");

      moveDyeSlider("backpack_shirt", "value", 50);

      expect(selectedItem()?.dye).toEqual({ blue: 127, green: 127, red: 0 });
    });

    it('gives the piece in hand its own colour with "No dye", and keeps the sliders where the user put them', () => {
      const { selectedItem } = renderItem(
        { equipmentId: "baggy_pants" },
        pieceInHand("baggy_pants"),
      );

      moveDyeSlider("baggy_pants", "hue", 30);
      moveDyeSlider("baggy_pants", "saturation", 70);

      const moved = sliderValues("baggy_pants");

      fireEvent.click(noDyeBox("baggy_pants"));

      expect(selectedItem()).toEqual(pieceInHand("baggy_pants"));
      expect(noDyeBox("baggy_pants").checked).toBe(true);
      expect(moved).toEqual(["30", "70", "100"]);
      expect(sliderValues("baggy_pants")).toEqual(moved);
    });

    it('puts the colour of the sliders back in the hand when "No dye" is unticked, and does not move them', () => {
      const { selectedItem } = renderItem(
        { equipmentId: "baggy_pants" },
        pieceInHand("baggy_pants"),
      );

      moveDyeSlider("baggy_pants", "hue", 30);

      const { dye } = selectedItem() ?? {};
      const moved = sliderValues("baggy_pants");

      fireEvent.click(noDyeBox("baggy_pants"));
      fireEvent.click(noDyeBox("baggy_pants"));

      expect(dye).toBeDefined();
      expect(selectedItem()).toEqual({ ...pieceInHand("baggy_pants"), dye });
      expect(noDyeBox("baggy_pants").checked).toBe(false);
      expect(sliderValues("baggy_pants")).toEqual(moved);
    });

    it("keeps the dye for a skin that can be dyed, and gives none to a skin that cannot", () => {
      const { container, selectedItem } = renderItem(
        { equipmentId: "heart_shirt" },
        pieceInHand("heart_shirt", "heart_shirt_1210"),
      );
      const pickHeartShirt = (skin: string) => {
        fireEvent.click(trigger());
        Array.from(options(container))
          .find(
            (option) =>
              option.dataset.testid === `equipment-heart_shirt--${skin}`,
          )
          ?.click();
      };

      moveDyeSlider("heart_shirt", "hue", 50);

      const { dye } = selectedItem() ?? {};

      pickHeartShirt("heart_shirt_1028");

      expect(selectedItem()).toEqual(
        pieceInHand("heart_shirt", "heart_shirt_1028"),
      );
      expect(dyeMenu()).toBeNull();

      pickHeartShirt("heart_shirt_1210");

      expect(selectedItem()).toEqual({
        ...pieceInHand("heart_shirt", "heart_shirt_1210"),
        dye,
      });
      expect(dyeSlider("heart_shirt", "hue").value).toBe("50");
    });
  });

  describe("the icon of a dyed piece in hand", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each([
      ["a shirt: its plain front, then its mask front", "backpack_shirt"],
      ["pants: their sprite before the colour", "baggy_pants"],
    ])("draws %s in the dye, as a sign draws it", (_, equipmentId) => {
      const canvases = recordCanvases();
      const atlas = document.createElement("canvas");
      const { selectedItem } = renderItem(
        { equipmentId, itemsImage: atlas },
        pieceInHand(equipmentId),
      );

      moveDyeSlider(equipmentId, "hue", 50);

      const dye = selectedItem()?.dye;
      const icon = canvases.of(dyedIcon(equipmentId)).draws;
      const sign = signFrontDraws(atlas, {
        dateInstalled: 0,
        dye,
        equipmentId,
        skin: equipmentId,
        slot: "held",
        type: "equipment",
        x: 0,
        y: 0,
      });
      const tint = icon.at(-1)?.[0];

      expect(dye).toBeDefined();
      expect(icon.map((draw) => draw.slice(1, 5))).toEqual(
        sign.map((draw) => draw.slice(1, 5)),
      );
      expect(icon.every(([image], index) => image === sign[index]?.[0])).toBe(
        true,
      );
      expect(
        tint instanceof HTMLCanvasElement ? canvases.of(tint).pixels : [],
      ).toEqual([[dye?.red, dye?.green, dye?.blue, 255]]);
    });

    it('shows the icon of no dye before a slider moves, and again with "No dye"', () => {
      recordCanvases();
      renderItem(
        { equipmentId: "backpack_shirt" },
        pieceInHand("backpack_shirt"),
      );

      const undyed = [
        spritePosition(items.backpack_shirt.skins.backpack_shirt?.icon),
      ];
      expect(spritesOf("backpack_shirt", "backpack_shirt")).toEqual(undyed);
      expect(findDyedIcon("backpack_shirt")).toBeNull();

      moveDyeSlider("backpack_shirt", "hue", 50);

      expect(spritesOf("backpack_shirt", "backpack_shirt")).toEqual([]);
      expect(findDyedIcon("backpack_shirt")).not.toBeNull();

      fireEvent.click(noDyeBox("backpack_shirt"));

      expect(spritesOf("backpack_shirt", "backpack_shirt")).toEqual(undyed);
      expect(findDyedIcon("backpack_shirt")).toBeNull();
    });

    it("keeps the icons of the other rows, and of the other skins of the row in hand", () => {
      recordCanvases();
      const dyed = {
        ...pieceInHand("heart_shirt", "heart_shirt_1210"),
        dye: { blue: 255, green: 255, red: 0 },
      };
      const { container } = renderItem({ equipmentId: "heart_shirt" }, dyed);

      renderItem({ equipmentId: "baggy_pants" }, dyed);
      fireEvent.click(trigger());

      expect(
        Array.from(options(container), (option) => [
          option.dataset.testid,
          option.querySelector("canvas") !== null,
        ]),
      ).toEqual([
        ["equipment-heart_shirt--heart_shirt_1028", false],
        ["equipment-heart_shirt--heart_shirt_1210", true],
      ]);
      expect(shownRow(container).querySelector("canvas")).toBeNull();
      expect(spritesOf("baggy_pants", "baggy_pants")).toEqual([
        spritePosition(items.baggy_pants.skins.baggy_pants?.icon),
      ]);
    });
  });

  it("shows the sprite of the current season for a seasonal item", () => {
    const summer = 28;
    const summerSprite =
      items.seasonal_plant.skins.seasonal_plant_184?.spritesBySeason?.summer;

    renderItem({ date: summer, equipmentId: "seasonal_plant" });

    const sprite = screen
      .getByTestId("equipment-seasonal_plant--seasonal_plant_184")
      .querySelector<HTMLElement>(".sprite");

    expect(summerSprite).toBeDefined();
    expect(sprite?.style.backgroundPosition).toBe(
      summerSprite
        ?.slice(0, 2)
        .map((position) => `-${position}px`)
        .join(" "),
    );
  });
});
