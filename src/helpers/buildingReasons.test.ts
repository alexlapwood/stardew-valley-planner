import { describeRefusal } from "./buildingReasons";
import type { TBuildingRefusal } from "./buildingRules";

const lineOf = (refusal: TBuildingRefusal) => {
  const line = describeRefusal(refusal);

  return line === undefined ? undefined : `${line.icon} ${line.text}`;
};

describe("describeRefusal", () => {
  it("gives the reasons of the house and the greenhouse", () => {
    expect(lineOf({ level: 2, type: "houseBuilt" })).toBe(
      "❌ The Farmhouse has a Nursery already",
    );
    expect(lineOf({ type: "repaired" })).toBe(
      "🌿 The Greenhouse is repaired already",
    );
  });

  it("gives the reason of a paint on a building that has the look already", () => {
    expect(lineOf({ buildingId: "cabin", type: "painted" })).toBe(
      "🎨 The Cabin has this look already",
    );
    expect(lineOf({ buildingId: "pet_bowl", type: "painted" })).toBe(
      "🎨 The Pet Bowl has this look already",
    );
  });

  it.each<[TBuildingRefusal, string]>([
    [
      {
        block: { level: 2, type: "level" },
        buildingId: "farmhouse",
        type: "unpaintable",
      },
      "🍼 Paint needs the Nursery",
    ],
    [
      {
        block: { level: 2, type: "level" },
        buildingId: "cabin",
        type: "unpaintable",
      },
      "🏠 Paint needs a Cabin upgrade (not in the planner)",
    ],
    [
      {
        block: { type: "none", upgradeId: "deluxe_barn" },
        buildingId: "big_barn",
        type: "unpaintable",
      },
      "🎨 Paint needs the Deluxe Barn upgrade",
    ],
    [
      { block: { type: "none" }, buildingId: "silo", type: "unpaintable" },
      "🎨 The Silo cannot take paint",
    ],
    [
      { buildingId: "stable", hasPaint: true, type: "colored" },
      "🎨 The Stable has these colours already",
    ],
    [
      { buildingId: "farmhouse", hasPaint: false, type: "colored" },
      "🎨 The Farmhouse has no paint already",
    ],
  ])("gives the paint refusal %#", (refusal, line) => {
    expect(lineOf(refusal)).toBe(line);
  });

  it("gives the count limits", () => {
    expect(
      lineOf({ buildingId: "cabin", limit: "cabins", type: "limit" }),
    ).toBe("🏠 You can have only 7 cabins");
    expect(
      lineOf({ buildingId: "stable", limit: "perCabin", type: "limit" }),
    ).toBe("🐴 Each Stable after the first needs a cabin");
  });

  it.each<TBuildingRefusal>([
    { blocker: { type: "thing" }, type: "tile" },
    { blocker: { type: "building" }, type: "tile" },
    { blocker: { type: "door" }, type: "tile" },
    { blocker: { type: "water" }, type: "tile" },
  ])(
    "gives no line for the tile refusal %#, because its red tiles show it",
    (refusal) => {
      expect(lineOf(refusal)).toBeUndefined();
    },
  );

  it.each<[TBuildingRefusal, string]>([
    [
      { fromId: "barn", type: "upgrade", upgradeId: "big_coop" },
      "❌ You cannot upgrade a Barn to a Big Coop",
    ],
    [
      { fromId: "big_coop", type: "upgrade", upgradeId: "big_coop" },
      "❌ You cannot upgrade a Big Coop to a Big Coop",
    ],
  ])("gives the upgrade refusal %#", (refusal, line) => {
    expect(lineOf(refusal)).toBe(line);
  });
});
