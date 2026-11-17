import { items } from "../../data/game/items.json";
import {
  getItemName,
  getMatchingSkins,
  getShownBuildingSkin,
  getShownSkin,
  matchesSearch,
  searchItemIds,
} from "./sideMenuItems";

describe("matchesSearch", () => {
  it.each([
    ["Sweet Gem Berry", "gem"],
    ["Sweet Gem Berry", "GEM B"],
    ["Sweet Gem Berry", "  berry "],
    ["Sweet Gem Berry", ""],
  ])("finds %j with %j", (name, search) => {
    expect(matchesSearch(name, search)).toBe(true);
  });

  it("does not find a name that does not have the text", () => {
    expect(matchesSearch("Sweet Gem Berry", "gems")).toBe(false);
  });
});

describe("searchItemIds", () => {
  it("finds an item by the name of any of its skins", () => {
    expect(searchItemIds(["fence", "keg"], "iron fence")).toEqual(["fence"]);
  });

  it("keeps the order of the ids", () => {
    expect(searchItemIds(["loom", "keg", "cask", "fence"], "e")).toEqual([
      "keg",
      "fence",
    ]);
  });
});

describe("getMatchingSkins", () => {
  it("is all skins, in skin order, when there is no search", () => {
    expect(getMatchingSkins("fence", "")).toEqual(items.fence.skinOrder);
    expect(getMatchingSkins("fence", "  ")).toEqual(items.fence.skinOrder);
  });

  it("is only the skins whose name matches, in skin order", () => {
    expect(getMatchingSkins("fence", "stone")).toEqual(["stone_fence"]);
    expect(getMatchingSkins("fence", "FENCE")).toEqual([
      "wood_fence",
      "stone_fence",
      "iron_fence",
      "hardwood_fence",
    ]);
  });

  it("is empty when no skin matches", () => {
    expect(getMatchingSkins("fence", "keg")).toEqual([]);
  });
});

describe("getShownSkin", () => {
  it("is the picked skin when there is no search", () => {
    expect(getShownSkin("fence", "iron_fence", "")).toBe("iron_fence");
    expect(getShownSkin("fence", "iron_fence", "  ")).toBe("iron_fence");
  });

  it("is the picked skin when its name matches", () => {
    expect(getShownSkin("fence", "hardwood_fence", "fence")).toBe(
      "hardwood_fence",
    );
  });

  it("is the first skin in skin order that matches when the picked skin does not match", () => {
    expect(getShownSkin("fence", "gate", "fence")).toBe("wood_fence");
    expect(getShownSkin("fence", "wood_fence", "STONE")).toBe("stone_fence");
    expect(getShownSkin("scarecrow", "deluxe_scarecrow", "rarecrow")).toBe(
      "rarecrow_110",
    );
  });

  it("is the picked skin when no skin matches", () => {
    expect(getShownSkin("fence", "gate", "keg")).toBe("gate");
  });
});

describe("getShownBuildingSkin", () => {
  it("is the picked skin when there is no search or its name matches", () => {
    expect(getShownBuildingSkin("cabin", "log_cabin", "")).toBe("log_cabin");
    expect(getShownBuildingSkin("cabin", "log_cabin", "cabin")).toBe(
      "log_cabin",
    );
  });

  it("is the first skin that matches when the picked skin does not match, with the look with no skin first", () => {
    expect(getShownBuildingSkin("cabin", "log_cabin", "trailer")).toBe(
      "trailer_cabin",
    );
    expect(getShownBuildingSkin("pet_bowl", "hay_pet_bowl", "stone")).toBe(
      "stone_pet_bowl",
    );
  });
});

describe("getItemName", () => {
  it("is the name of the first skin, which the row shows", () => {
    expect(getItemName("fence")).toBe("Wood Fence");
    expect(getItemName("keg")).toBe("Keg");
  });
});
