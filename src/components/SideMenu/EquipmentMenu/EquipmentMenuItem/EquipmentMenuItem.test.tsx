import { fireEvent, render, screen } from "@solidjs/testing-library";
import { type ComponentProps, createSignal } from "solid-js";

import { torchIds } from "../../../../__mocks__/testPlantAndFlames";
import { items } from "../../../../data/game/items.json";
import { pickEquipment, turnItemInHand } from "../../../../helpers/handTurn";
import EquipmentMenuItem from "./EquipmentMenuItem";

type TItemProps = ComponentProps<typeof EquipmentMenuItem>;

// The hand changes as the page changes it, so a test can start with a piece in
// hand.
function renderItem(props: Partial<TItemProps> = {}, inHand?: ISelectedItem) {
  const [isOpen, setIsOpen] = createSignal(false);
  const [selectedItem, setSelectedItem] = createSignal(inHand);
  const selectEquipment = vitest.fn(
    (equipmentId: string, skin: string, text?: string) => {
      setSelectedItem((current) =>
        pickEquipment(current, equipmentId, skin, text),
      );
    },
  );
  const turnEquipment = vitest.fn(() => {
    setSelectedItem(turnItemInHand);
  });

  const result = render(() => (
    <EquipmentMenuItem
      date={0}
      equipmentId="scarecrow"
      isOpen={isOpen()}
      selectEquipment={selectEquipment}
      selectedItem={selectedItem()}
      setIsOpen={setIsOpen}
      turnEquipment={turnEquipment}
      {...props}
    />
  ));

  return { ...result, isOpen, selectedItem, selectEquipment, turnEquipment };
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
    ".sdv-list-item-icon > .FitSprite",
  );

  if (box === null) {
    throw new Error("The row has no fitted icon.");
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

// A mannequin is not furniture, so its row shows its sprite with no fit box.
const iconPosition = () =>
  screen
    .getByTestId("equipment-mannequin_m--mannequin_m")
    .querySelector<HTMLElement>(".sprite")?.style.backgroundPosition;

const spriteOf = (equipmentId: string) =>
  screen
    .getByTestId(`equipment-${equipmentId}--${equipmentId}`)
    .querySelector<HTMLElement>(".sprite");

function shownRow(container: HTMLElement) {
  const row = container.querySelector<HTMLElement>(":scope > div > div");

  if (row === null) {
    throw new Error("The row is not there.");
  }

  return row;
}

function options(container: HTMLElement) {
  return container.querySelectorAll(".margin-left > .sdv-list-item");
}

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
    it("tints the icon of a Prismatic hat in the colours of the game menu, cut to its own pixels (SV › Hat.drawInMenu)", () => {
      renderItem({ equipmentId: "magic_turban" });

      const sprite = spriteOf("magic_turban");
      const position = spritePosition(
        items.magic_turban.skins.magic_turban?.icon,
      );

      expect(sprite?.classList.contains("prismatic")).toBe(true);
      expect(sprite?.style.backgroundPosition).toBe(position);
      expect(sprite?.style.getPropertyValue("mask-image")).toBe(
        sprite?.style.backgroundImage,
      );
      expect(sprite?.style.getPropertyValue("mask-position")).toBe(position);
    });

    it("keeps the icon of a hat that is not Prismatic in its own colours, with no mask", () => {
      renderItem({ equipmentId: "cowboy_hat" });

      const sprite = spriteOf("cowboy_hat");

      expect(sprite?.className).toBe("sprite");
      expect(sprite?.style.getPropertyValue("mask-image")).toBe("");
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
