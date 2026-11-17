import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";

import { readTooltip } from "../../__helpers__/tooltip";
import { wildTree } from "../../__helpers__/trees";
import { crops } from "../../data/game/crops.json";
import { items } from "../../data/game/items.json";
import { getLookCount, isRugItem } from "../../helpers/furniture";
import { pickEquipment, turnItemInHand } from "../../helpers/handTurn";
import { getTabGroup, type TTabGroup } from "./itemTabGroups";
import SideMenu from "./SideMenu";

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

const itemsImage = document.createElement("canvas");

const spring = 0;
const summer = 28;

const winter = 84;

function renderSideMenu(date = spring) {
  return render(() => (
    <SideMenu
      date={date}
      itemsImage={itemsImage}
      selectBuilding={vitest.fn()}
      selectCrop={vitest.fn()}
      selectEquipment={vitest.fn()}
      selectItem={vitest.fn()}
      selectTree={vitest.fn()}
      turnEquipment={vitest.fn()}
    />
  ));
}

function list(tabId: string) {
  return screen.getByTestId(`side-menu--list-${tabId}`);
}

function shownCropIds() {
  return Array.from(
    list("crops").querySelectorAll<HTMLElement>("[data-testid^='seed--']"),
    (row) => row.dataset.testid?.replace("seed--", "") ?? "",
  );
}

function treeRows() {
  return Array.from(
    list("trees").querySelectorAll<HTMLElement>(
      ".TreeMenu > div > .sdv-list-item",
    ),
  );
}

function shownTreeIds() {
  return treeRows()
    .filter((row) => row.parentElement?.classList.contains("hidden") !== true)
    .map((row) => row.dataset.testid?.replace("tree--", "") ?? "");
}

function greenRainRow() {
  const row = treeRows().find(
    (candidate) =>
      candidate.dataset.testid?.startsWith("tree--green_rain_tree_") === true,
  );

  if (row === undefined) {
    throw new Error("There is no Green Rain Tree row.");
  }

  return row;
}

function openTreeLooks() {
  fireEvent.click(within(greenRainRow()).getByTestId("tree-dropdown--trigger"));
}

function treeLookRows() {
  return Array.from(
    list("trees").querySelectorAll<HTMLElement>(
      ".margin-left > .sdv-list-item",
    ),
  );
}

function treeLooks() {
  return treeLookRows().map((row) => row.dataset.testid?.replace("tree--", ""));
}

function clickTreeLook(treeId: string) {
  const row = treeLookRows().find(
    (candidate) => candidate.dataset.testid === `tree--${treeId}`,
  );

  if (row === undefined) {
    throw new Error(`The Green Rain Tree ▾ does not have ${treeId}.`);
  }

  fireEvent.click(row);
}

function headings(element: HTMLElement) {
  return within(element).queryAllByRole("heading", { hidden: true });
}

function shownRows(tabId: string) {
  return Array.from(
    list(tabId).querySelectorAll<HTMLElement>(
      ".EquipmentMenu > div > .sdv-list-item",
    ),
  );
}

function shownSkins(tabId: string) {
  return shownRows(tabId).map((row) => {
    const [itemId = "", skinKey = ""] =
      row.dataset.testid?.replace("equipment-", "").split("--") ?? [];

    return { itemId, skinKey };
  });
}

function shownItemIds(tabId: string) {
  return shownSkins(tabId).map(({ itemId }) => itemId);
}

// BigText draws the name as sprites, so the name on a row comes from its skin.
function shownItemNames(tabId: string) {
  return shownSkins(tabId).map(
    ({ itemId, skinKey }) => items[itemId].skins[skinKey]?.name,
  );
}

function visibleRows(tabId: string) {
  return shownRows(tabId)
    .filter((row) => row.parentElement?.classList.contains("hidden") !== true)
    .map((row) => row.dataset.testid);
}

function visibleItemIds(tabId: string) {
  return visibleRows(tabId).map(
    (testId) => testId?.replace("equipment-", "").split("--")[0],
  );
}

function searchBox() {
  return screen.getByTestId<HTMLInputElement>("side-menu--search");
}

function search(text: string) {
  fireEvent.input(searchBox(), { target: { value: text } });
}

function buildingRows() {
  return Array.from(
    list("buildings").querySelectorAll<HTMLElement>(
      "[data-testid^='building--']",
    ),
  );
}

function visibleBuildingIds() {
  return buildingRows()
    .filter((row) => row.parentElement?.classList.contains("hidden") !== true)
    .map((row) => row.dataset.testid?.replace("building--", ""));
}

function allBuildingMenuRows() {
  return Array.from(
    list("buildings").querySelectorAll<HTMLElement>(
      ".BuildingMenu > div > .sdv-list-item",
    ),
  );
}

function visibleRowKeys() {
  return allBuildingMenuRows()
    .filter((row) => row.parentElement?.classList.contains("hidden") !== true)
    .map((row) => row.dataset.testid);
}

function indentedRowKeys() {
  return allBuildingMenuRows()
    .filter(
      (row) => row.parentElement?.classList.contains("margin-left") === true,
    )
    .map((row) => row.dataset.testid);
}

const tabIds = [
  "crops",
  "trees",
  "items",
  "decorations",
  "furniture",
  "buildings",
];

function fadedTabIds() {
  return tabIds.filter((tabId) =>
    screen.getByTestId(`${tabId}-tab`).classList.contains("no-matches"),
  );
}

function openTab(tabId: string) {
  fireEvent.click(screen.getByTestId(`${tabId}-tab`));
}

function shownRow(itemId: string, tabId = "items") {
  const row = shownRows(tabId).find(
    (candidate) =>
      candidate.dataset.testid?.startsWith(`equipment-${itemId}--`) === true,
  );

  if (row === undefined) {
    throw new Error(`The ${itemId} row is not in the ${tabId} tab.`);
  }

  return row;
}

function openDropdown(itemId: string, tabId = "items") {
  fireEvent.click(
    within(shownRow(itemId, tabId)).getByTestId("equipment-dropdown--trigger"),
  );
}

function dropdownOptions(itemId: string, tabId = "items") {
  return Array.from(
    shownRow(itemId, tabId).parentElement?.querySelectorAll<HTMLElement>(
      ".margin-left > .sdv-list-item",
    ) ?? [],
  );
}

function dropdownSkins(itemId: string, tabId = "items") {
  return dropdownOptions(itemId, tabId).map(
    (option) => option.dataset.testid?.split("--")[1],
  );
}

function clickAt(element: Element) {
  fireEvent.mouseDown(element);
  fireEvent.mouseUp(element);
  fireEvent.click(element);
}

function renderWithBuildingSelect() {
  const selectBuilding = vitest.fn();

  render(() => (
    <SideMenu
      date={spring}
      itemsImage={itemsImage}
      selectBuilding={selectBuilding}
      selectCrop={vitest.fn()}
      selectEquipment={vitest.fn()}
      selectItem={vitest.fn()}
      selectTree={vitest.fn()}
      turnEquipment={vitest.fn()}
    />
  ));

  return selectBuilding;
}

// The hand changes as the page changes it.
function renderWithHand() {
  const [selectedItem, setSelectedItem] = createSignal<ISelectedItem>();

  render(() => (
    <SideMenu
      date={spring}
      itemsImage={itemsImage}
      selectBuilding={vitest.fn()}
      selectCrop={vitest.fn()}
      selectEquipment={(id, skin, text, dye) => {
        setSelectedItem(pickEquipment(selectedItem(), id, skin, text, dye));
      }}
      selectItem={vitest.fn()}
      selectTree={vitest.fn()}
      selectedItem={selectedItem()}
      turnEquipment={() => {
        setSelectedItem(turnItemInHand);
      }}
    />
  ));

  return selectedItem;
}

function pick(itemId: string) {
  fireEvent.click(screen.getByTestId(`equipment-${itemId}--${itemId}`));
}

const sliders = (itemId: string) =>
  ["hue", "saturation", "value"].map(
    (channel) =>
      screen.getByTestId<HTMLInputElement>(`dye-slider--${itemId}--${channel}`)
        .value,
  );

const noDyeBox = (itemId: string) =>
  screen.getByTestId<HTMLInputElement>(`dye-no-dye--${itemId}`);

function turnButtonRows(tabId: string) {
  return shownRows(tabId)
    .filter((row) => row.querySelector("[aria-label='Turn']") !== null)
    .map((row) => row.dataset.testid);
}

function clickTurn(itemId: string) {
  fireEvent.click(
    within(shownRow(itemId, "furniture")).getByTestId(
      `equipment-turn--${itemId}`,
    ),
  );
}

function rowIcon(itemId: string) {
  const icon = shownRow(itemId, "furniture").querySelector<HTMLElement>(
    ".sdv-list-item-icon > .PanelIcon",
  );

  return {
    mirror: icon?.style.transform,
    sprite:
      icon?.querySelector<HTMLElement>(".sprite")?.style.backgroundPosition,
  };
}

function frontIcon(itemId: string) {
  return {
    mirror: "",
    sprite: spritePosition(items[itemId].skins[itemId]?.icon),
  };
}

function lookIcon(itemId: string, turn: number) {
  const look = items[itemId].skins[itemId]?.turns?.[turn];

  return {
    mirror: look?.flipped === true ? "scaleX(-1)" : "",
    sprite: spritePosition(look?.sprite),
  };
}

function spritePosition(rect: TSpriteRect | undefined) {
  return rect
    ?.slice(0, 2)
    .map((position) => `-${position}px`)
    .join(" ");
}

function shownSkin(buildingId: string) {
  return screen.getByTestId(`building--${buildingId}`).dataset.skin;
}

function stepSkin(buildingId: string, direction: "next" | "previous") {
  fireEvent.click(
    screen.getByTestId(`building-skin--${buildingId}--${direction}`),
  );
}

function pickSkin(itemId: string, skinKey: string) {
  openDropdown(itemId);

  const option = dropdownOptions(itemId).find(
    (candidate) =>
      candidate.dataset.testid === `equipment-${itemId}--${skinKey}`,
  );

  if (option === undefined) {
    throw new Error(`The ${itemId} dropdown does not have ${skinKey}.`);
  }

  fireEvent.click(option);
}

// Each test draws the whole menu in jsdom, and a search draws the long list
// of a tab again, so a test can take more than the 5 s default on a busy
// machine.
describe("<SideMenu />", { timeout: 10_000 }, () => {
  it("renders correctly", () => {
    const { container } = renderSideMenu();

    expect(container).toMatchSnapshot();
  });

  it("opens on the Crops tab", () => {
    renderSideMenu();

    expect(screen.getByTestId("crops-tab").classList).toContain("selected");
    expect(list("crops").classList).not.toContain("hidden");
  });

  it("has the Trees tab directly after the Crops tab", () => {
    renderSideMenu();

    expect(screen.getAllByRole("tab").map((tab) => tab.dataset.testid)).toEqual(
      tabIds.map((tabId) => `${tabId}-tab`),
    );
  });

  it("shows a whole full-grown oak, shrunk to fit, on the Trees tab", () => {
    renderSideMenu();

    const icon = screen
      .getByTestId("trees-tab")
      .querySelector<HTMLElement>(".FitSprite");
    const sprite = icon?.querySelector<HTMLElement>(".sprite")?.style;
    const oak = wildTree("oak_tree").sprites.seasons.spring?.mature;

    expect(icon?.style.width).toBe("16px");
    expect(oak).toBeDefined();
    expect([
      sprite?.backgroundImage,
      sprite?.backgroundPosition,
      sprite?.width,
      sprite?.height,
    ]).toEqual([
      'url("images/game/trees.png")',
      spritePosition(oak),
      ...(oak?.slice(2).map((size) => `${size}px`) ?? []),
    ]);
  });

  it.each([
    ["crops", "Crops"],
    ["trees", "Trees"],
    ["items", "Items"],
    ["decorations", "Decorations"],
    ["furniture", "Furniture"],
    ["buildings", "Buildings"],
  ])("shows the %s tab, with its name as the tooltip", (tabId, name) => {
    renderSideMenu();

    fireEvent.click(screen.getByTestId(`${tabId}-tab`));

    expect(screen.getByTestId(`${tabId}-tab`).classList).toContain("selected");
    expect(readTooltip(screen.getByTestId(`${tabId}-tab`))).toBe(name);
    expect(
      screen
        .getAllByRole("tabpanel", { hidden: true })
        .filter((panel) => !panel.classList.contains("hidden")),
    ).toEqual([list(tabId)]);
  });

  it("has no title on any tab or row, so that the browser shows no second tooltip", () => {
    const { container } = renderSideMenu();

    expect(container.querySelectorAll("[title]")).toHaveLength(0);
  });

  it("highlights only the open tab", () => {
    renderSideMenu();

    fireEvent.click(screen.getByTestId("decorations-tab"));
    fireEvent.click(screen.getByTestId("items-tab"));

    expect(screen.getByTestId("items-tab").classList).toContain("selected");
    expect(screen.getByTestId("decorations-tab").classList).not.toContain(
      "selected",
    );
  });

  it("has no title above the list", () => {
    renderSideMenu();

    expect(
      screen
        .queryAllByRole("heading", { hidden: true })
        .filter((heading) => heading.closest("[role='tabpanel']") === null),
    ).toEqual([]);
  });

  it.each(["crops", "trees", "items", "decorations", "furniture"])(
    "shows the %s tab as 1 list with no headings",
    (tabId) => {
      renderSideMenu();
      openTab(tabId);

      expect(headings(list(tabId))).toEqual([]);
      expect(list(tabId).children).toHaveLength(1);
    },
  );

  it("draws the rows of the Items and the Furniture tabs only when the user opens each tab for the first time, and keeps them after that", () => {
    renderSideMenu();

    expect(list("items").children).toHaveLength(0);
    expect(list("furniture").children).toHaveLength(0);
    expect(shownRows("decorations")).not.toEqual([]);

    openTab("furniture");

    expect(list("items").children).toHaveLength(0);

    openTab("items");
    openTab("crops");

    expect(shownItemIds("furniture")).toContain("oak_table");
    expect(shownItemIds("items")).toEqual(
      expect.arrayContaining(["keg", "wine"]),
    );
  });

  describe("furniture tab", () => {
    it("has the rugs, A-Z with the other pieces", () => {
      renderSideMenu();
      openTab("furniture");

      const shown = shownItemIds("furniture");
      const rugIds = Object.keys(items).filter(isRugItem);

      expect(rugIds).not.toEqual([]);
      expect(shown).toEqual(expect.arrayContaining(rugIds));
      expect(shown.indexOf("aluminum_can")).toBeLessThan(
        shown.indexOf("oak_chair"),
      );
      expect(shown.indexOf("wrapper")).toBeGreaterThan(
        shown.indexOf("oak_chair"),
      );
    });

    it("fits each icon in 16 px, as the building rows do", () => {
      renderSideMenu();
      openTab("furniture");

      const icons = shownRows("furniture").map(
        (row) =>
          row.querySelector<HTMLElement>(".sdv-list-item-icon > .PanelIcon")
            ?.style.width,
      );

      expect(icons).not.toEqual([]);
      expect(icons.filter((width) => width !== "16px")).toEqual([]);
    });

    it("selects a piece with its default look", () => {
      const selectEquipment = vitest.fn();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={vitest.fn()}
          selectCrop={vitest.fn()}
          selectEquipment={selectEquipment}
          selectItem={vitest.fn()}
          selectTree={vitest.fn()}
          turnEquipment={vitest.fn()}
        />
      ));
      openTab("furniture");
      fireEvent.click(screen.getByTestId("equipment-oak_table--oak_table"));

      expect(selectEquipment).toHaveBeenCalledExactlyOnceWith(
        "oak_table",
        "oak_table",
      );
    });

    it("has the Turn button only on the rows of the pieces that turn", () => {
      renderSideMenu();
      openTab("furniture");

      const turningRows = shownSkins("furniture")
        .filter(({ itemId, skinKey }) => getLookCount(itemId, skinKey) > 1)
        .map(({ itemId, skinKey }) => `equipment-${itemId}--${skinKey}`);

      expect(turnButtonRows("furniture")).toEqual(turningRows);
      expect(turningRows).toEqual(
        expect.arrayContaining([
          "equipment-oak_chair--oak_chair",
          "equipment-mahogany_dining_table--mahogany_dining_table",
        ]),
      );
      expect(turningRows).not.toContain("equipment-aluminum_can--aluminum_can");
      expect(turningRows).not.toContain("equipment-oak_table--oak_table");
      expect(turnButtonRows("items")).toEqual([]);
    });

    it("has the Turn button in the Decorations tab only on the rows of the 4 mannequins", () => {
      renderSideMenu();

      expect(turnButtonRows("decorations")).toEqual([
        "equipment-cursed_mannequin_f--cursed_mannequin_f",
        "equipment-cursed_mannequin_m--cursed_mannequin_m",
        "equipment-mannequin_f--mannequin_f",
        "equipment-mannequin_m--mannequin_m",
      ]);
    });

    it("has no title on a row or a Turn button, so that the browser shows no tooltip", () => {
      const { container } = renderSideMenu();

      openTab("furniture");

      expect(turnButtonRows("furniture")).not.toEqual([]);
      expect(container.querySelectorAll("[title]")).toHaveLength(0);
    });

    it("picks a row with its Turn button and turns it, and then turns the piece in hand", () => {
      const selectedItem = renderWithHand();
      const chair: ISelectedItem = {
        id: "oak_chair",
        skin: "oak_chair",
        type: "equipment",
      };

      openTab("furniture");
      clickTurn("oak_chair");

      expect(selectedItem()).toEqual({ ...chair, turn: 1 });
      expect(rowIcon("oak_chair")).toEqual(lookIcon("oak_chair", 1));

      clickTurn("oak_chair");
      clickTurn("oak_chair");

      expect(selectedItem()).toEqual({ ...chair, turn: 3 });
      expect(rowIcon("oak_chair")).toEqual(lookIcon("oak_chair", 3));
      expect(rowIcon("oak_chair").mirror).toBe("scaleX(-1)");
    });

    it("shows the look in hand only on the row in hand, and the front again on a row that is no longer in hand", () => {
      const selectedItem = renderWithHand();

      openTab("furniture");
      clickTurn("oak_chair");
      clickTurn("oak_bench");

      expect(selectedItem()).toEqual({
        id: "oak_bench",
        skin: "oak_bench",
        turn: 1,
        type: "equipment",
      });
      expect(rowIcon("oak_bench")).toEqual(lookIcon("oak_bench", 1));
      expect(rowIcon("oak_chair")).toEqual(frontIcon("oak_chair"));

      fireEvent.click(screen.getByTestId("equipment-oak_table--oak_table"));

      expect(rowIcon("oak_bench")).toEqual(frontIcon("oak_bench"));
      expect(rowIcon("oak_table")).toEqual(frontIcon("oak_table"));
    });
  });

  it("shows only the seeds in the Crops tab", () => {
    renderSideMenu();

    expect(
      Array.from(list("crops").children, (menu) => menu.className),
    ).toEqual(["SeedMenu"]);
    expect(
      list("crops").querySelectorAll("[data-testid^='tree--']"),
    ).toHaveLength(0);
  });

  it.each([
    ["spring", spring],
    ["summer", summer],
    ["winter", winter],
  ])(
    "shows the fruit trees, the tea bush and the wild trees A-Z by name in the Trees tab in %s",
    (_, date) => {
      renderSideMenu(date);

      expect(shownTreeIds()).toEqual([
        "apple",
        "apricot",
        "banana",
        "cherry",
        "green_rain_tree_bushy",
        "mahogany_tree",
        "mango",
        "maple_tree",
        "mushroom_tree",
        "mystic_tree",
        "oak_tree",
        "orange",
        "peach",
        "pine_tree",
        "pomegranate",
        "tea_bush",
      ]);
    },
  );

  describe("Green Rain Tree", () => {
    it("opens its 3 looks with the ▾, and puts the picked look in hand", () => {
      const selectTree = vitest.fn();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={vitest.fn()}
          selectCrop={vitest.fn()}
          selectEquipment={vitest.fn()}
          selectItem={vitest.fn()}
          selectTree={selectTree}
          turnEquipment={vitest.fn()}
        />
      ));
      openTab("trees");
      openTreeLooks();

      expect(treeLooks()).toEqual([
        "green_rain_tree_bushy",
        "green_rain_tree_leafy",
        "green_rain_tree_fern",
      ]);

      clickTreeLook("green_rain_tree_leafy");

      expect(selectTree).toHaveBeenCalledExactlyOnceWith(
        "green_rain_tree_leafy",
      );
      expect(treeLooks()).toEqual([]);
      expect(greenRainRow().dataset.testid).toBe("tree--green_rain_tree_leafy");
    });

    it("keeps the picked look when the tab changes and after a search hides the row", () => {
      renderSideMenu();
      openTab("trees");
      openTreeLooks();
      clickTreeLook("green_rain_tree_fern");

      openTab("crops");
      openTab("trees");

      expect(greenRainRow().dataset.testid).toBe("tree--green_rain_tree_fern");

      search("apple");

      expect(shownTreeIds()).toEqual(["apple"]);

      search("");

      expect(greenRainRow().dataset.testid).toBe("tree--green_rain_tree_fern");
    });

    it("opens only 1 dropdown at a time, with the item dropdowns", () => {
      renderSideMenu();
      openTab("items");
      openDropdown("fence");
      openTab("trees");
      openTreeLooks();

      expect(dropdownSkins("fence")).toEqual([]);
      expect(treeLooks()).toHaveLength(3);

      openTab("items");
      openDropdown("fence");

      expect(treeLooks()).toEqual([]);
    });
  });

  it("selects a tree, and marks the selected tree", () => {
    const selectTree = vitest.fn();
    const [selectedItem, setSelectedItem] = createSignal<ISelectedItem>();

    render(() => (
      <SideMenu
        date={spring}
        itemsImage={itemsImage}
        selectBuilding={vitest.fn()}
        selectCrop={vitest.fn()}
        selectEquipment={vitest.fn()}
        selectItem={vitest.fn()}
        selectTree={selectTree}
        selectedItem={selectedItem()}
        turnEquipment={vitest.fn()}
      />
    ));

    openTab("trees");
    fireEvent.click(screen.getByTestId("tree--tea_bush"));

    expect(selectTree).toHaveBeenCalledExactlyOnceWith("tea_bush");

    setSelectedItem({ id: "tea_bush", type: "tree" });

    expect(
      Array.from(
        list("trees").querySelectorAll<HTMLElement>(".selected"),
        (row) => row.dataset.testid,
      ),
    ).toEqual(["tree--tea_bush"]);
  });

  it.each(["items", "decorations", "furniture"])(
    "shows the %s A-Z by the name on the row, with the held-only objects and then the hats, shirts, pants, boots, rings, tools and weapons after the others",
    (tabId) => {
      renderSideMenu();
      openTab(tabId);

      const groups = shownItemIds(tabId).map(getTabGroup);
      const names = shownItemNames(tabId);
      const parts = tabGroups.map((group) =>
        names.filter((_, index) => groups[index] === group),
      );

      expect(groups).toEqual(
        tabGroups.flatMap((group) => groups.filter((shown) => shown === group)),
      );
      parts.forEach((part) => {
        const secretNames = part.filter(
          (name) => name?.startsWith("?") === true,
        );
        const otherNames = part.filter(
          (name) => name?.startsWith("?") !== true,
        );

        expect(part).not.toContain(undefined);
        expect(otherNames).toEqual(
          otherNames.toSorted((a = "", b = "") => a.localeCompare(b)),
        );
        expect(part).toEqual([...otherNames, ...secretNames]);
      });
    },
  );

  it("shows each item in 1 tab", () => {
    renderSideMenu();
    openTab("items");
    openTab("furniture");

    expect(
      [
        ...shownItemIds("items"),
        ...shownItemIds("decorations"),
        ...shownItemIds("furniture"),
      ].toSorted(),
    ).toEqual(Object.keys(items).toSorted());
  });

  it("shows only the crops in season, A-Z by name", () => {
    renderSideMenu(summer);

    const names = shownCropIds().map((cropId) => crops[cropId].name);

    expect(shownCropIds()).not.toContain("parsnip");
    expect(shownCropIds()).toContain("melon");
    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)));
  });

  it("changes the crops when the date changes season", () => {
    const [date, setDate] = createSignal(spring);

    render(() => (
      <SideMenu
        date={date()}
        itemsImage={itemsImage}
        selectBuilding={vitest.fn()}
        selectCrop={vitest.fn()}
        selectEquipment={vitest.fn()}
        selectItem={vitest.fn()}
        selectTree={vitest.fn()}
        turnEquipment={vitest.fn()}
      />
    ));

    expect(shownCropIds()).toContain("parsnip");

    setDate(summer);

    expect(shownCropIds()).not.toContain("parsnip");
    expect(shownCropIds()).toContain("melon");
  });

  describe("buildings tab", () => {
    it("shows the 23 buildings that the game can build A-Z, with each upgrade under the building that it upgrades", () => {
      renderSideMenu();

      expect(visibleBuildingIds()).toEqual([
        "barn",
        "big_barn",
        "deluxe_barn",
        "cabin",
        "coop",
        "big_coop",
        "deluxe_coop",
        "desert_obelisk",
        "earth_obelisk",
        "fish_pond",
        "gold_clock",
        "island_obelisk",
        "junimo_hut",
        "mill",
        "pet_bowl",
        "shed",
        "big_shed",
        "shipping_bin",
        "silo",
        "slime_hutch",
        "stable",
        "water_obelisk",
        "well",
      ]);
    });

    it("indents only the upgrades, and has no headings", () => {
      renderSideMenu();

      expect(
        buildingRows()
          .filter(
            (row) =>
              row.parentElement?.classList.contains("margin-left") === true,
          )
          .map((row) => row.dataset.testid),
      ).toEqual([
        "building--big_barn",
        "building--deluxe_barn",
        "building--big_coop",
        "building--deluxe_coop",
        "building--big_shed",
      ]);
      expect(headings(list("buildings"))).toEqual([]);
    });

    it("selects a building, and marks the selected building", () => {
      const selectBuilding = vitest.fn();
      const [selectedItem, setSelectedItem] = createSignal<ISelectedItem>();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={selectBuilding}
          selectCrop={vitest.fn()}
          selectEquipment={vitest.fn()}
          selectItem={vitest.fn()}
          selectTree={vitest.fn()}
          selectedItem={selectedItem()}
          turnEquipment={vitest.fn()}
        />
      ));

      fireEvent.click(screen.getByTestId("building--big_coop"));

      expect(selectBuilding).toHaveBeenCalledExactlyOnceWith("big_coop");

      setSelectedItem({ id: "big_coop", type: "building" });

      expect(
        Array.from(
          list("buildings").querySelectorAll<HTMLElement>(".selected"),
          (row) => row.dataset.testid,
        ),
      ).toEqual(["building--big_coop"]);
    });

    it("finds the buildings by name, and fades the tab when none matches", () => {
      renderSideMenu();

      search("BARN");

      expect(visibleBuildingIds()).toEqual(["barn", "big_barn", "deluxe_barn"]);

      search("obelisk");

      expect(visibleBuildingIds()).toEqual([
        "desert_obelisk",
        "earth_obelisk",
        "island_obelisk",
        "water_obelisk",
      ]);
      expect(fadedTabIds()).not.toContain("buildings");

      search("parsnip");

      expect(visibleBuildingIds()).toEqual([]);
      expect(fadedTabIds()).toContain("buildings");
    });

    it("puts the Farmhouse with its levels and the Greenhouse with its repair in A-Z order, with the levels and the repair indented", () => {
      renderSideMenu();

      const rows = visibleRowKeys();

      expect(
        rows.slice(
          rows.indexOf("building--earth_obelisk") + 1,
          rows.indexOf("building--fish_pond"),
        ),
      ).toEqual([
        "fixed-building--farmhouse",
        "house-upgrade--1",
        "house-upgrade--2",
        "house-upgrade--3",
      ]);
      expect(
        rows.slice(
          rows.indexOf("building--gold_clock") + 1,
          rows.indexOf("building--island_obelisk"),
        ),
      ).toEqual(["fixed-building--greenhouse", "greenhouse-repair"]);
      expect(indentedRowKeys()).toEqual(
        expect.arrayContaining([
          "house-upgrade--1",
          "house-upgrade--2",
          "house-upgrade--3",
          "greenhouse-repair",
        ]),
      );
      expect(indentedRowKeys()).not.toContain("fixed-building--farmhouse");
      expect(indentedRowKeys()).not.toContain("fixed-building--greenhouse");
    });

    it("selects a house level or the repair, and not the Farmhouse or the Greenhouse rows", () => {
      const selectItem = vitest.fn();
      const selectBuilding = vitest.fn();
      const [selectedItem, setSelectedItem] = createSignal<ISelectedItem>();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={selectBuilding}
          selectCrop={vitest.fn()}
          selectEquipment={vitest.fn()}
          selectItem={selectItem}
          selectTree={vitest.fn()}
          selectedItem={selectedItem()}
          turnEquipment={vitest.fn()}
        />
      ));

      fireEvent.click(screen.getByTestId("fixed-building--farmhouse"));
      fireEvent.click(screen.getByTestId("fixed-building--greenhouse"));

      expect(selectItem).not.toHaveBeenCalled();

      fireEvent.click(screen.getByTestId("house-upgrade--2"));
      fireEvent.click(screen.getByTestId("greenhouse-repair"));

      expect(selectItem.mock.calls).toEqual([
        [{ id: "2", type: "houseUpgrade" }],
        [{ id: "greenhouse", type: "greenhouseRepair" }],
      ]);
      expect(selectBuilding).not.toHaveBeenCalled();

      setSelectedItem({ id: "2", type: "houseUpgrade" });

      expect(
        Array.from(
          list("buildings").querySelectorAll<HTMLElement>(".selected"),
          (row) => row.dataset.testid,
        ),
      ).toEqual(["house-upgrade--2"]);
    });

    it("shows the Farmhouse above a level that the search finds, and all the levels when the search finds the Farmhouse", () => {
      renderSideMenu();

      search("nursery");

      expect(visibleRowKeys()).toEqual([
        "fixed-building--farmhouse",
        "house-upgrade--2",
      ]);

      search("farmhouse");

      expect(visibleRowKeys()).toEqual([
        "fixed-building--farmhouse",
        "house-upgrade--1",
        "house-upgrade--2",
        "house-upgrade--3",
      ]);

      search("repair");

      expect(visibleRowKeys()).toEqual([
        "fixed-building--greenhouse",
        "greenhouse-repair",
      ]);
    });

    it("has the Paint row first, which the search finds by its name, and which selects the paint item", () => {
      const selectItem = vitest.fn();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={vitest.fn()}
          selectCrop={vitest.fn()}
          selectEquipment={vitest.fn()}
          selectItem={selectItem}
          selectTree={vitest.fn()}
          turnEquipment={vitest.fn()}
        />
      ));

      expect(visibleRowKeys()[0]).toBe("paint");

      search("PAINT");

      expect(visibleRowKeys()).toEqual(["paint"]);
      expect(fadedTabIds()).not.toContain("buildings");

      search("barn");

      expect(visibleRowKeys()).not.toContain("paint");

      fireEvent.click(screen.getByTestId("paint"));

      expect(selectItem).toHaveBeenCalledExactlyOnceWith({
        colors: {},
        id: "paint",
        type: "paint",
      });
    });

    it("shows the base building above an upgrade that the search finds", () => {
      renderSideMenu();

      search("deluxe");

      expect(visibleBuildingIds()).toEqual([
        "barn",
        "deluxe_barn",
        "coop",
        "deluxe_coop",
      ]);

      search("big shed");

      expect(visibleBuildingIds()).toEqual(["shed", "big_shed"]);
    });

    describe("skin picker", () => {
      it("has the arrows only on the rows of the buildings that have skins, with the look with no skin first", () => {
        renderSideMenu();

        expect(
          Array.from(
            list("buildings").querySelectorAll<HTMLElement>(
              "[data-testid^='building-skin--']",
            ),
            (button) => [button.dataset.testid, button.ariaLabel],
          ),
        ).toEqual([
          ["building-skin--cabin--previous", "Previous look"],
          ["building-skin--cabin--next", "Next look"],
          ["building-skin--pet_bowl--previous", "Previous look"],
          ["building-skin--pet_bowl--next", "Next look"],
        ]);
        expect([shownSkin("cabin"), shownSkin("pet_bowl")]).toEqual([
          "cabin",
          "pet_bowl",
        ]);
        expect(shownSkin("barn")).toBeUndefined();
      });

      it("goes round the skins with the arrows, and selects the building with each skin", () => {
        const selectBuilding = renderWithBuildingSelect();

        stepSkin("pet_bowl", "next");

        expect(shownSkin("pet_bowl")).toBe("hay_pet_bowl");

        stepSkin("pet_bowl", "next");
        stepSkin("pet_bowl", "next");

        expect(shownSkin("pet_bowl")).toBe("pet_bowl");

        stepSkin("pet_bowl", "previous");

        expect(shownSkin("pet_bowl")).toBe("stone_pet_bowl");
        expect(selectBuilding.mock.calls).toEqual([
          ["pet_bowl", "hay_pet_bowl"],
          ["pet_bowl", "stone_pet_bowl"],
          ["pet_bowl", "pet_bowl"],
          ["pet_bowl", "stone_pet_bowl"],
        ]);
      });

      it("selects the row with the skin that it shows", () => {
        const selectBuilding = renderWithBuildingSelect();

        fireEvent.click(screen.getByTestId("building--cabin"));
        stepSkin("cabin", "previous");
        fireEvent.click(screen.getByTestId("building--pet_bowl"));
        fireEvent.click(screen.getByTestId("building--cabin"));

        expect(selectBuilding.mock.calls).toEqual([
          ["cabin", "cabin"],
          ["cabin", "trailer_cabin"],
          ["pet_bowl", "pet_bowl"],
          ["cabin", "trailer_cabin"],
        ]);
      });

      it("keeps the picked skin of a building when the tab changes", () => {
        renderSideMenu();

        stepSkin("cabin", "next");
        fireEvent.click(screen.getByTestId("crops-tab"));
        fireEvent.click(screen.getByTestId("buildings-tab"));

        expect(shownSkin("cabin")).toBe("beach_cabin");
      });

      it("finds a building by the name of a skin, and shows that skin until the text is cleared", () => {
        renderSideMenu();

        search("log cabin");

        expect(visibleBuildingIds()).toEqual(["cabin"]);
        expect(shownSkin("cabin")).toBe("log_cabin");

        search("hay");

        expect(visibleBuildingIds()).toEqual(["pet_bowl"]);
        expect(shownSkin("pet_bowl")).toBe("hay_pet_bowl");

        search("");

        expect(shownSkin("cabin")).toBe("cabin");
      });
    });
  });

  it("keeps the picked skin of an item when the tab changes", () => {
    renderSideMenu();
    openTab("items");

    pickSkin("scarecrow", "rarecrow_110");
    fireEvent.click(screen.getByTestId("decorations-tab"));
    fireEvent.click(screen.getByTestId("items-tab"));

    expect(shownRows("items").map((row) => row.dataset.testid)).toContain(
      "equipment-scarecrow--rarecrow_110",
    );
  });

  describe("skin dropdown", () => {
    it("opens only 1 dropdown at a time, also across tabs", () => {
      renderSideMenu();
      openTab("items");

      openDropdown("fence");
      openDropdown("scarecrow");

      expect(dropdownSkins("fence")).toEqual([]);
      expect(dropdownSkins("scarecrow")).toEqual(items.scarecrow.skinOrder);

      fireEvent.click(screen.getByTestId("decorations-tab"));
      openDropdown("wood_chair", "decorations");

      expect(dropdownSkins("scarecrow")).toEqual([]);
      expect(dropdownSkins("wood_chair", "decorations")).toEqual(
        items.wood_chair.skinOrder,
      );
    });

    it("closes the dropdown when the user picks a skin", () => {
      renderSideMenu();
      openTab("items");

      pickSkin("fence", "gate");

      expect(dropdownSkins("fence")).toEqual([]);
      expect(shownRow("fence").dataset.testid).toBe("equipment-fence--gate");
    });

    it("closes the dropdown when the user clicks away from it", () => {
      renderSideMenu();
      openTab("items");

      openDropdown("fence");
      clickAt(searchBox());

      expect(dropdownSkins("fence")).toEqual([]);

      openDropdown("fence");
      clickAt(screen.getByTestId("decorations-tab"));

      expect(dropdownSkins("fence")).toEqual([]);
    });

    it("opens the next dropdown when the user clicks its button while another is open", () => {
      renderSideMenu();
      openTab("items");

      openDropdown("fence");
      clickAt(
        within(shownRow("scarecrow")).getByTestId(
          "equipment-dropdown--trigger",
        ),
      );

      expect(dropdownSkins("fence")).toEqual([]);
      expect(dropdownSkins("scarecrow")).toEqual(items.scarecrow.skinOrder);
    });
  });

  describe("search", () => {
    it("has the search box at the top of the list frame, out of the rows that scroll", () => {
      renderSideMenu();

      const listFrame = searchBox().closest(".sdv-list");

      expect(searchBox().getAttribute("aria-label")).toBe("Search");
      expect(listFrame?.firstElementChild).toBe(
        searchBox().closest(".NameField"),
      );
      expect(searchBox().closest("[role='tabpanel']")).toBeNull();
      expect(
        ["crops", "items", "decorations"].map(
          (tabId) => list(tabId).parentElement,
        ),
      ).toEqual([listFrame, listFrame, listFrame]);
    });

    it("has no length limit", () => {
      renderSideMenu();

      expect(searchBox().hasAttribute("maxlength")).toBe(false);
    });

    it("filters the open tab", () => {
      renderSideMenu();

      fireEvent.click(screen.getByTestId("items-tab"));
      search("keg");

      expect(visibleItemIds("items")).toEqual(["keg"]);
    });

    it("keeps the text when the tab changes, and filters the new tab", () => {
      renderSideMenu();

      fireEvent.click(screen.getByTestId("items-tab"));
      search("wood");
      fireEvent.click(screen.getByTestId("decorations-tab"));

      expect(searchBox().value).toBe("wood");
      expect(visibleItemIds("decorations")).toContain("wood_chair");
      expect(visibleItemIds("decorations")).not.toContain("plush_bunny");
    });

    it("finds the text in the middle of a name, in any case", () => {
      renderSideMenu(summer);

      search("ELO");

      expect(shownCropIds()).toEqual(["melon"]);
    });

    it("finds an item by the name of a skin in its dropdown", () => {
      renderSideMenu();
      openTab("items");

      search("gate");

      expect(visibleItemIds("items")).toEqual(["fence"]);
    });

    it("shows the first skin that matches when the picked skin does not match", () => {
      renderSideMenu();
      openTab("items");

      search("IRON");

      expect(visibleRows("items")).toContain("equipment-fence--iron_fence");
    });

    it("shows the picked skin when its name matches", () => {
      renderSideMenu();
      openTab("items");

      pickSkin("fence", "hardwood_fence");
      search("fence");

      expect(visibleRows("items")).toContain("equipment-fence--hardwood_fence");
    });

    it("shows the picked skin again when the text is cleared", () => {
      renderSideMenu();
      openTab("items");

      pickSkin("fence", "hardwood_fence");
      search("gate");

      expect(visibleRows("items")).toEqual(["equipment-fence--gate"]);

      search("");

      expect(visibleRows("items")).toContain("equipment-fence--hardwood_fence");
    });

    it("shows only the skins whose name matches in the dropdown", () => {
      renderSideMenu();
      openTab("items");

      search("stone");
      openDropdown("fence");

      expect(dropdownSkins("fence")).toEqual(["stone_fence"]);

      search("fence");

      expect(dropdownSkins("fence")).toEqual([
        "wood_fence",
        "stone_fence",
        "iron_fence",
        "hardwood_fence",
      ]);

      search("");

      expect(dropdownSkins("fence")).toEqual(items.fence.skinOrder);
    });

    it("shows the skin picked in the dropdown during a search, and keeps it after the text is cleared", () => {
      const selectEquipment = vitest.fn();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={vitest.fn()}
          selectCrop={vitest.fn()}
          selectEquipment={selectEquipment}
          selectItem={vitest.fn()}
          selectTree={vitest.fn()}
          turnEquipment={vitest.fn()}
        />
      ));

      openTab("items");

      search("fence");
      pickSkin("fence", "iron_fence");

      expect(selectEquipment).toHaveBeenCalledExactlyOnceWith(
        "fence",
        "iron_fence",
      );
      expect(visibleRows("items")).toContain("equipment-fence--iron_fence");

      search("");

      expect(visibleRows("items")).toContain("equipment-fence--iron_fence");
    });

    it("picks the skin that a search shows when the user selects its row", () => {
      const selectEquipment = vitest.fn();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={vitest.fn()}
          selectCrop={vitest.fn()}
          selectEquipment={selectEquipment}
          selectItem={vitest.fn()}
          selectTree={vitest.fn()}
          turnEquipment={vitest.fn()}
        />
      ));

      openTab("items");

      search("gate");
      fireEvent.click(screen.getByTestId("equipment-fence--gate"));
      search("");

      expect(selectEquipment).toHaveBeenCalledExactlyOnceWith("fence", "gate");
      expect(visibleRows("items")).toContain("equipment-fence--gate");
    });

    it("makes the tab icons with no matches transparent", () => {
      renderSideMenu();

      expect(fadedTabIds()).toEqual([]);

      search("parsnip");

      expect(fadedTabIds()).toEqual([
        "trees",
        "decorations",
        "furniture",
        "buildings",
      ]);

      search("keg");

      expect(fadedTabIds()).toEqual([
        "crops",
        "trees",
        "decorations",
        "furniture",
        "buildings",
      ]);

      search("oak table");

      expect(fadedTabIds()).toEqual([
        "crops",
        "trees",
        "items",
        "decorations",
        "buildings",
      ]);

      search("");

      expect(fadedTabIds()).toEqual([]);
    });

    it("hides the matching crops that are not in season", () => {
      renderSideMenu(spring);

      search("melon");

      expect(shownCropIds()).toEqual([]);
      expect(fadedTabIds()).toContain("crops");
    });

    it("lets the user select a matching crop", () => {
      const selectCrop = vitest.fn();

      render(() => (
        <SideMenu
          date={spring}
          itemsImage={itemsImage}
          selectBuilding={vitest.fn()}
          selectCrop={selectCrop}
          selectEquipment={vitest.fn()}
          selectItem={vitest.fn()}
          selectTree={vitest.fn()}
          turnEquipment={vitest.fn()}
        />
      ));

      search("parsnip");
      fireEvent.click(screen.getByTestId("seed--parsnip"));

      expect(selectCrop).toHaveBeenCalledExactlyOnceWith("parsnip");
    });

    it("finds the trees by name in any season, and fades the Trees tab when no tree matches", () => {
      renderSideMenu(winter);

      search("AP");

      expect(shownTreeIds()).toEqual(["apple", "apricot", "maple_tree"]);
      expect(fadedTabIds()).not.toContain("trees");

      search("tree");

      expect(shownTreeIds()).toEqual([
        "green_rain_tree_bushy",
        "mahogany_tree",
        "maple_tree",
        "mushroom_tree",
        "mystic_tree",
        "oak_tree",
        "pine_tree",
      ]);

      search("parsnip");

      expect(shownTreeIds()).toEqual([]);
      expect(fadedTabIds()).toContain("trees");
    });

    it("finds the Green Rain Tree row by the name of a look, and shows only the looks that match", () => {
      renderSideMenu();
      openTab("trees");

      search("FERN");

      expect(shownTreeIds()).toEqual(["green_rain_tree_fern"]);
      expect(fadedTabIds()).not.toContain("trees");

      openTreeLooks();

      expect(treeLooks()).toEqual(["green_rain_tree_fern"]);
    });

    it("shows only the crops in season again when the text is cleared", () => {
      renderSideMenu(spring);

      search("melon");
      search("");

      expect(shownCropIds()).not.toContain("melon");
      expect(shownCropIds()).toContain("parsnip");
    });

    it("shows empty lists, with no other rows, when nothing matches", () => {
      renderSideMenu();
      openTab("items");

      search("zzz");

      expect(shownCropIds()).toEqual([]);
      expect(shownTreeIds()).toEqual([]);
      expect(visibleRows("items")).toEqual([]);
      expect(visibleRows("decorations")).toEqual([]);
      expect(
        ["crops", "trees", "items", "decorations"].map(
          (tabId) => list(tabId).children.length,
        ),
      ).toEqual([1, 1, 1, 1]);
    });

    it("keeps the picked skin of an item that a search hides", () => {
      renderSideMenu();
      openTab("items");

      pickSkin("scarecrow", "rarecrow_110");
      search("keg");
      search("");

      expect(shownRows("items").map((row) => row.dataset.testid)).toContain(
        "equipment-scarecrow--rarecrow_110",
      );
    });

    it("keeps the text when Esc is pressed in the search box", () => {
      renderSideMenu();
      openTab("items");

      search("keg");
      fireEvent.keyDown(searchBox(), { key: "Escape" });

      expect(searchBox().value).toBe("keg");
      expect(visibleItemIds("items")).toEqual(["keg"]);
    });
  });

  describe("the dye", () => {
    // jsdom has no 2D context.
    beforeEach(() => {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("is 1 dye for all the rows, which stays while the hand changes, so a shirt and pants take the same dye", () => {
      const selectedItem = renderWithHand();

      openTab("items");
      pick("backpack_shirt");
      fireEvent.input(screen.getByTestId("dye-slider--backpack_shirt--hue"), {
        target: { value: 50 },
      });

      const { dye } = selectedItem() ?? {};

      expect(dye).toEqual({ blue: 255, green: 255, red: 0 });

      pick("baggy_pants");

      expect(selectedItem()?.dye).toEqual(dye);
      expect(
        screen.getByTestId<HTMLInputElement>("dye-slider--baggy_pants--hue")
          .value,
      ).toBe("50");

      pick("cowboy_hat");

      expect(selectedItem()).not.toHaveProperty("dye");
      expect(screen.queryByTestId("dye-menu")).toBeNull();

      pick("backpack_shirt");

      expect(selectedItem()?.dye).toEqual(dye);
    });

    it('starts the sliders at the colour of each piece, and once the user moves them, keeps them for each row, also while "No dye" is ticked', () => {
      const selectedItem = renderWithHand();

      openTab("items");
      pick("backpack_shirt");

      expect(sliders("backpack_shirt")).toEqual(["0", "100", "100"]);

      pick("baggy_pants");

      expect(sliders("baggy_pants")).toEqual(["10", "20", "100"]);

      fireEvent.input(screen.getByTestId("dye-slider--baggy_pants--hue"), {
        target: { value: 50 },
      });
      fireEvent.click(noDyeBox("baggy_pants"));
      pick("backpack_shirt");

      expect(noDyeBox("backpack_shirt").checked).toBe(true);
      expect(sliders("backpack_shirt")).toEqual(["50", "20", "100"]);
      expect(selectedItem()).not.toHaveProperty("dye");

      pick("baggy_pants");

      expect(sliders("baggy_pants")).toEqual(["50", "20", "100"]);

      fireEvent.click(noDyeBox("baggy_pants"));

      expect(selectedItem()?.dye).toEqual({ blue: 255, green: 255, red: 204 });
      expect(sliders("baggy_pants")).toEqual(["50", "20", "100"]);
    });
  });
});
