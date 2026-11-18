import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { type ComponentProps, createSignal } from "solid-js";

import { readTooltip } from "../../../__helpers__/tooltip";
import { wildTree } from "../../../__helpers__/trees";
import { bushes as bushKinds } from "../../../data/game/bushes.json";
import { bushRow, treeRowKeys } from "../treeRows";
import TreeMenu from "./TreeMenu";

type TMenuProps = ComponentProps<typeof TreeMenu>;

const spring = 0;
const fall = 56;
const winter = 84;

const fontCharacterWidth = 8;
const fontFirstCode = 32;

const greenRainLooks = [
  "green_rain_tree_bushy",
  "green_rain_tree_leafy",
  "green_rain_tree_fern",
];

// The hand changes as the page changes it.
function renderTreeMenu(props: Partial<TMenuProps> = {}) {
  const [openDropdownId, setOpenDropdownId] = createSignal<string>();
  const [selectedItem, setSelectedItem] = createSignal<ISelectedItem>();
  const selectTree = vitest.fn((treeId: string) => {
    setSelectedItem({ id: treeId, type: "tree" });
  });
  const selectBush = vitest.fn(() => {
    setSelectedItem({ id: "bush", type: "bush" });
  });

  const result = render(() => (
    <TreeMenu
      date={spring}
      openDropdownId={openDropdownId()}
      selectBush={selectBush}
      selectTree={selectTree}
      selectedItem={selectedItem()}
      setOpenDropdownId={setOpenDropdownId}
      {...props}
    />
  ));

  return { ...result, selectBush, selectedItem, selectTree };
}

function tooltip(treeId: string, date: number) {
  renderTreeMenu({ date });

  return readTooltip(screen.getByTestId(`tree--${treeId}`));
}

function rows() {
  return Array.from(
    document.querySelectorAll<HTMLElement>(".TreeMenu > div > .sdv-list-item"),
  );
}

function greenRainRow() {
  const row = rows().find(
    (candidate) =>
      candidate.dataset.testid?.startsWith("tree--green_rain_tree_") === true,
  );

  if (row === undefined) {
    throw new Error("There is no Green Rain Tree row.");
  }

  return row;
}

function bushRowOf() {
  return screen.getByTestId(`tree--${bushRow.key}`);
}

function openLooks() {
  fireEvent.click(within(greenRainRow()).getByTestId("tree-dropdown--trigger"));
}

function lookRows() {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      ".TreeMenu .margin-left > .sdv-list-item",
    ),
  );
}

function lookRow(treeId: string) {
  const row = lookRows().find(
    (candidate) => candidate.dataset.testid === `tree--${treeId}`,
  );

  if (row === undefined) {
    throw new Error(`The ▾ has no ${treeId} look.`);
  }

  return row;
}

// BigText draws each character as a sprite of the font, in code order.
function readName(row: HTMLElement) {
  return Array.from(
    row.querySelectorAll<HTMLElement>(".BigText .sprite"),
    (sprite) =>
      String.fromCodePoint(
        Math.abs(Number(sprite.style.backgroundPosition.split("px")[0])) /
          fontCharacterWidth +
          fontFirstCode,
      ),
  ).join("");
}

function iconPosition(row: HTMLElement) {
  return row.querySelector<HTMLElement>(".sdv-list-item-icon .sprite")?.style
    .backgroundPosition;
}

function spritePosition([x, y]: TSpriteRect) {
  return `${-x}px ${-y}px`;
}

describe("<TreeMenu />", () => {
  it("shows the cost, sell price and income of a fruit tree", () => {
    expect(tooltip("apple", spring)).toBe(
      "Cost: 4000g\nSell: 100g\nIncome: 2800g\nIncome/day: 33.33g",
    );
  });

  it("shows no income for a fruit tree that cannot be mature in its season", () => {
    expect(tooltip("apple", fall)).toBe(
      "Cost: 4000g\nSell: 100g\nIncome: 0g\nIncome/day: 0g",
    );
  });

  it("shows no cost when the sapling is only a random offer", () => {
    expect(tooltip("tea_bush", spring)).toBe(
      "Sell: 50g\nIncome: 1050g\nIncome/day: 12.5g",
    );
  });

  it("shows the trade as the cost", () => {
    expect(tooltip("banana", spring)).toBe(
      "Cost: Dragon Tooth ×5\nSell: 150g\nIncome: 4200g\nIncome/day: 75g",
    );
  });

  it("draws the game icon of the trade item on the cost line", () => {
    renderTreeMenu();

    fireEvent.focusIn(screen.getByTestId("tree--banana"));

    const [costLine] = screen.getByRole("tooltip").children;
    const style =
      costLine.querySelector<HTMLElement>(".FitSprite .sprite")?.style;

    expect([style?.backgroundImage, style?.backgroundPosition]).toEqual([
      'url("images/game/materials.png")',
      "-304px 0px",
    ]);
  });

  it("lists the fruit trees, the tea bush and the wild trees as 1 A-Z list, with no heading", () => {
    renderTreeMenu();

    const names = rows().map(readName);

    expect(names).toEqual([
      "Apple",
      "Apricot",
      "Banana",
      "Cherry",
      "Green Rain Tree",
      "Mahogany Tree",
      "Mango",
      "Maple Tree",
      "Mushroom Tree",
      "Mystic Tree",
      "Oak Tree",
      "Orange",
      "Peach",
      "Pine Tree",
      "Pomegranate",
      "Tea Bush",
    ]);
    expect(rows()).toHaveLength(treeRowKeys.length);
    expect(screen.queryAllByRole("heading", { hidden: true })).toEqual([]);
  });

  it.each(["oak_tree", "green_rain_tree_bushy"])(
    "shows the %s row with the icon of its seed and no tooltip",
    (treeId) => {
      renderTreeMenu();

      const row = screen.getByTestId(`tree--${treeId}`);

      expect(iconPosition(row)).toBe(
        spritePosition(wildTree(treeId).sprites.seed),
      );
      expect(readTooltip(row)).toBeNull();
    },
  );

  describe("Bush", () => {
    it("has no row on a farm with no bush that the game can cut", () => {
      renderTreeMenu();

      expect(screen.queryByTestId(`tree--${bushRow.key}`)).toBeNull();
    });

    it("has a row A-Z with the trees, with the icon of a medium bush in the season, and no tooltip", () => {
      renderTreeMenu({ date: fall, hasBushRow: true });

      expect(rows().map(readName).slice(2, 5)).toEqual([
        "Banana",
        "Bush",
        "Cherry",
      ]);
      expect(iconPosition(bushRowOf())).toBe(
        spritePosition(bushKinds.medium.sprite.seasons?.fall ?? [0, 0, 0, 0]),
      );
      expect(readTooltip(bushRowOf())).toBeNull();
    });

    it("puts the bush in hand, and shows the row picked while it is in hand", () => {
      const { selectBush, selectedItem } = renderTreeMenu({ hasBushRow: true });

      fireEvent.click(bushRowOf());

      expect(selectBush).toHaveBeenCalledOnce();
      expect(selectedItem()).toEqual({ id: "bush", type: "bush" });
      expect(bushRowOf().classList).toContain("selected");

      fireEvent.click(screen.getByTestId("tree--apple"));

      expect(bushRowOf().classList).not.toContain("selected");
    });

    it("hides its row when the search does not find it", () => {
      renderTreeMenu({
        hasBushRow: true,
        shownRowKeys: new Set(["apple"]),
      });

      expect(bushRowOf().parentElement?.classList).toContain("hidden");
    });
  });

  it("never shows profit", () => {
    renderTreeMenu();
    openLooks();

    expect(
      [...rows(), ...lookRows()].filter(
        (row) => readTooltip(row)?.includes("Profit") === true,
      ),
    ).toEqual([]);
  });

  describe("Green Rain Tree", () => {
    it("has the ▾ only on its row, which opens the Bushy, Leafy and Fern looks", () => {
      renderTreeMenu();

      expect(
        rows()
          .filter(
            (row) =>
              within(row).queryByTestId("tree-dropdown--trigger") !== null,
          )
          .map(readName),
      ).toEqual(["Green Rain Tree"]);
      expect(lookRows()).toEqual([]);

      openLooks();

      expect(lookRows().map((row) => row.dataset.testid)).toEqual(
        greenRainLooks.map((treeId) => `tree--${treeId}`),
      );
      expect(lookRows().map(readName)).toEqual(["Bushy", "Leafy", "Fern"]);
    });

    it("shows each look as its full-grown tree in the season, shrunk to fit, or its stump in a season that it is a stump", () => {
      renderTreeMenu({ date: winter });
      openLooks();

      const fern = wildTree("green_rain_tree_fern").sprites.seasons.winter;
      const bushy = wildTree("green_rain_tree_bushy").sprites.seasons.winter;

      expect(fern?.stump).toBeDefined();
      expect(bushy?.mature).toBeDefined();
      expect(iconPosition(lookRow("green_rain_tree_fern"))).toBe(
        spritePosition(fern?.stump ?? [0, 0, 0, 0]),
      );
      expect(iconPosition(lookRow("green_rain_tree_bushy"))).toBe(
        spritePosition(bushy?.mature ?? [0, 0, 0, 0]),
      );
      expect(
        lookRows().map(
          (row) =>
            row.querySelector<HTMLElement>(".sdv-list-item-icon > .PanelIcon")
              ?.style.width,
        ),
      ).toEqual(["16px", "16px", "16px"]);
    });

    it("picks the first look with its row before a look is picked", () => {
      const { selectTree, selectedItem } = renderTreeMenu();

      fireEvent.click(greenRainRow());

      expect(selectTree).toHaveBeenCalledExactlyOnceWith(
        "green_rain_tree_bushy",
      );
      expect(selectedItem()).toEqual({
        id: "green_rain_tree_bushy",
        type: "tree",
      });
      expect(greenRainRow().classList).toContain("selected");
    });

    it("puts the picked look in hand, closes the ▾, and picks that look again with its row", () => {
      const { selectTree } = renderTreeMenu();

      openLooks();
      fireEvent.click(lookRow("green_rain_tree_fern"));

      expect(lookRows()).toEqual([]);
      expect(greenRainRow().dataset.testid).toBe("tree--green_rain_tree_fern");
      expect(greenRainRow().classList).toContain("selected");

      openLooks();

      expect(
        lookRows()
          .filter((row) => row.classList.contains("selected"))
          .map((row) => row.dataset.testid),
      ).toEqual(["tree--green_rain_tree_fern"]);

      fireEvent.click(greenRainRow());

      expect(selectTree.mock.calls).toEqual([
        ["green_rain_tree_fern"],
        ["green_rain_tree_fern"],
      ]);
    });

    it("closes the ▾ with Esc", () => {
      renderTreeMenu();

      openLooks();
      fireEvent.keyDown(document, { key: "Escape" });

      expect(lookRows()).toEqual([]);
    });

    it("shows only the looks whose name matches, and all the looks when the name of the row matches", () => {
      const [search, setSearch] = createSignal("FERN");

      renderTreeMenu({
        get search() {
          return search();
        },
      });
      openLooks();

      expect(greenRainRow().dataset.testid).toBe("tree--green_rain_tree_fern");
      expect(lookRows().map((row) => row.dataset.testid)).toEqual([
        "tree--green_rain_tree_fern",
      ]);

      setSearch("green rain");

      expect(lookRows().map((row) => row.dataset.testid)).toEqual(
        greenRainLooks.map((treeId) => `tree--${treeId}`),
      );
    });

    it("hides its row and keeps the picked look when the search does not find it", () => {
      const [shownRowKeys, setShownRowKeys] = createSignal<ReadonlySet<string>>(
        new Set(treeRowKeys),
      );

      renderTreeMenu({
        get shownRowKeys() {
          return shownRowKeys();
        },
      });
      openLooks();
      fireEvent.click(lookRow("green_rain_tree_leafy"));
      setShownRowKeys(new Set(["apple"]));

      expect(greenRainRow().parentElement?.classList).toContain("hidden");

      setShownRowKeys(new Set(treeRowKeys));

      expect(greenRainRow().parentElement?.classList).not.toContain("hidden");
      expect(greenRainRow().dataset.testid).toBe("tree--green_rain_tree_leafy");
    });
  });
});
