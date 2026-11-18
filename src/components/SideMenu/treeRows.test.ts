import {
  bushRow,
  getMatchingTreeLooks,
  getShownTreeLook,
  getTreeLookName,
  getTreeLooks,
  getTreeRowKeys,
  searchTreeRowKeys,
  treeRowKeys,
} from "./treeRows";

const greenRainLooks = [
  "green_rain_tree_bushy",
  "green_rain_tree_leafy",
  "green_rain_tree_fern",
];

describe("treeRowKeys", () => {
  it("has the fruit trees, the tea bush and the wild trees A-Z, with the 3 green rain trees as 1 row", () => {
    expect(treeRowKeys).toEqual([
      "apple",
      "apricot",
      "banana",
      "cherry",
      "green_rain_tree",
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
  });
});

describe("getTreeRowKeys", () => {
  it("is the tree rows on a farm with no bush that the game can cut", () => {
    expect(getTreeRowKeys(false)).toBe(treeRowKeys);
  });

  it("has the Bush row A-Z with the trees on a farm with a bush that the game can cut", () => {
    const rowKeys = getTreeRowKeys(true);

    expect(rowKeys.slice(0, 5)).toEqual([
      "apple",
      "apricot",
      "banana",
      bushRow.key,
      "cherry",
    ]);
    expect(rowKeys.filter((rowKey) => rowKey !== bushRow.key)).toEqual(
      treeRowKeys,
    );
  });
});

describe("getTreeLooks", () => {
  it("is the 3 green rain trees in look order", () => {
    expect(getTreeLooks("green_rain_tree")).toEqual(greenRainLooks);
  });

  it("is only the tree of a row with 1 look", () => {
    expect(getTreeLooks("apple")).toEqual(["apple"]);
    expect(getTreeLooks("oak_tree")).toEqual(["oak_tree"]);
  });
});

describe("getTreeLookName", () => {
  it("is the name of the look, or the name of the tree when it has no look", () => {
    expect(greenRainLooks.map(getTreeLookName)).toEqual([
      "Bushy",
      "Leafy",
      "Fern",
    ]);
    expect(getTreeLookName("oak_tree")).toBe("Oak Tree");
  });
});

describe("getMatchingTreeLooks", () => {
  it("is all the looks when there is no search or the name of the row matches", () => {
    expect(getMatchingTreeLooks("green_rain_tree", " ")).toEqual(
      greenRainLooks,
    );
    expect(getMatchingTreeLooks("green_rain_tree", "RAIN")).toEqual(
      greenRainLooks,
    );
  });

  it("is only the looks whose name matches, in look order", () => {
    expect(getMatchingTreeLooks("green_rain_tree", "fern")).toEqual([
      "green_rain_tree_fern",
    ]);
    expect(getMatchingTreeLooks("green_rain_tree", "y")).toEqual([
      "green_rain_tree_bushy",
      "green_rain_tree_leafy",
    ]);
  });

  it("is empty when nothing matches", () => {
    expect(getMatchingTreeLooks("green_rain_tree", "oak")).toEqual([]);
    expect(getMatchingTreeLooks("apple", "oak")).toEqual([]);
  });
});

describe("searchTreeRowKeys", () => {
  it("finds the rows by name, A-Z", () => {
    expect(searchTreeRowKeys("AP")).toEqual(["apple", "apricot", "maple_tree"]);
    expect(searchTreeRowKeys("mushroom")).toEqual(["mushroom_tree"]);
  });

  it("finds the Green Rain Tree row by the name of a look", () => {
    expect(searchTreeRowKeys("leafy")).toEqual(["green_rain_tree"]);
  });

  it("finds every row with no search, and none when nothing matches", () => {
    expect(searchTreeRowKeys("")).toEqual(treeRowKeys);
    expect(searchTreeRowKeys("parsnip")).toEqual([]);
  });

  it("finds the Bush row by its name only on a farm that has it", () => {
    expect(searchTreeRowKeys("BUSH", true)).toEqual([
      bushRow.key,
      "green_rain_tree",
      "tea_bush",
    ]);
    expect(searchTreeRowKeys("BUSH")).toEqual(["green_rain_tree", "tea_bush"]);
    expect(searchTreeRowKeys("", true)).toEqual(getTreeRowKeys(true));
    expect(searchTreeRowKeys("oak", true)).toEqual(["oak_tree"]);
  });
});

describe("getShownTreeLook", () => {
  it("is the picked look when there is no search or its name matches", () => {
    expect(
      getShownTreeLook("green_rain_tree", "green_rain_tree_fern", ""),
    ).toBe("green_rain_tree_fern");
    expect(
      getShownTreeLook("green_rain_tree", "green_rain_tree_fern", "green"),
    ).toBe("green_rain_tree_fern");
  });

  it("is the first look that matches when the picked look does not match", () => {
    expect(
      getShownTreeLook("green_rain_tree", "green_rain_tree_bushy", "leafy"),
    ).toBe("green_rain_tree_leafy");
  });

  it("is the picked look when no look matches", () => {
    expect(
      getShownTreeLook("green_rain_tree", "green_rain_tree_fern", "oak"),
    ).toBe("green_rain_tree_fern");
  });
});
