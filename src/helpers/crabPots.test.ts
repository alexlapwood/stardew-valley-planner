import {
  makeTestFarmMapFile,
  testFarmMap,
  testRuleFlags,
} from "../__mocks__/testFarmMap";
import { planOf, thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import { getItemTabId } from "../data/itemTabs";
import { isCrabPot } from "./crabPots";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { decodeFarmMap, parseFarmMap } from "./farmMap";
import { canHold, isHeldOnlyItem } from "./holders";
import { getItemGap } from "./itemGap";
import type { ICurrentItems } from "./itemPlacement";
import { canInstallAt } from "./placementRules";

const exportedFarms = import.meta.glob<unknown>(
  "../../public/data/game/farms/*.json",
  { eager: true, import: "default" },
);

const crabPot = { equipmentId: "crab_pot", skin: "crab_pot" };

// Plane 0: z land (tillable, buildable, floorable), k water (water, blocked).
// Plane 1: 1 noFurniture, 3 noFurniture and crabPot. The game takes a crab
// pot only on the water tiles with water on both sides, across or down, so
// not on the shore tiles at x 1 and 5, nor in the inlet at 3, 2.
const lakeMap = (() => {
  const file = makeTestFarmMapFile(7, 4);
  file.farm.rules = {
    flags: testRuleFlags,
    planes: [
      ["zkkkkkz", "zkkkkkz", "zzzkzzz", "zzzzzzz"],
      ["0133310", "0133310", "0001000", "0000000"],
    ],
  };

  return decodeFarmMap("lake", file);
})();

function dragCrabPots(
  region: { x1: number; x2: number; y1: number; y2: number },
  plan: ICurrentItems = planOf(),
  map = lakeMap,
) {
  return checkEquipmentDrag(
    equipmentForRegion({ id: "crab_pot", type: "equipment" }, region, 5),
    plan,
    map,
  );
}

describe("the Crab Pot of the game data", () => {
  it("is the only skin that goes on water, an item of the ground and not held-only, in the Items tab", () => {
    const crabPotSkins = Object.entries(items).flatMap(([itemId, item]) =>
      item.skinOrder
        .filter((skin) => isCrabPot({ equipmentId: itemId, skin }))
        .map((skin) => `${itemId}/${skin}`),
    );

    expect(crabPotSkins).toEqual(["crab_pot/crab_pot"]);
    expect(isHeldOnlyItem("crab_pot")).toBe(false);
    expect(getItemTabId("crab_pot")).toBe("items");
  });

  it("goes 1 on each tile of a drag, with no gap", () => {
    expect(getItemGap(crabPot)).toBeUndefined();
  });
});

describe("canInstallAt for a crab pot", () => {
  it.each([
    ["open water with water across", 3, 0, true],
    ["open water with water across, next to the shore below", 2, 1, true],
    ["a shore tile with land on 1 side and no water above", 1, 0, false],
    ["a shore tile with water above and land below", 1, 1, false],
    ["a 1 tile wide inlet with land below", 3, 2, false],
    ["land", 0, 0, false],
    ["land beside the inlet", 2, 2, false],
    ["a tile off the map", -1, 0, false],
    ["a tile below the map", 3, 4, false],
  ] as const)("on %s (%i, %i), is %j", (_, x, y, isAllowed) => {
    expect(canInstallAt(lakeMap, crabPot, x, y)).toBe(isAllowed);
  });

  it.each([
    ["a chest", { equipmentId: "chest", skin: "chest" }],
    ["a torch", { equipmentId: "torch", skin: "torch" }],
    ["a sprinkler", { equipmentId: "sprinkler", skin: "sprinkler" }],
    ["a fence", { equipmentId: "fence", skin: "wood_fence" }],
    ["a floor", { equipmentId: "flooring", skin: "wood_floor" }],
    ["a piece of furniture", { equipmentId: "oak_chair", skin: "oak_chair" }],
    ["a rug", { equipmentId: "wrapper", skin: "wrapper" }],
    ["a held-only object", { equipmentId: "wine", skin: "wine" }],
  ])("still refuses %s on a tile that takes a crab pot", (_, equipment) => {
    expect(canInstallAt(lakeMap, equipment, 3, 0)).toBe(false);
  });
});

describe("a drag of crab pots", () => {
  it("puts 1 crab pot on each tile that takes it, and refuses the land, the shore and the inlet", () => {
    const check = dragCrabPots({ x1: 0, x2: 6, y1: 1, y2: 2 });

    expect(
      check.installableEquipment
        .map(({ slot, x, y }) => ({ slot, x, y }))
        .toSorted((a, b) => a.x - b.x),
    ).toEqual([2, 3, 4].map((x) => ({ slot: undefined, x, y: 1 })));
    expect(check.gapTiles).toEqual([]);
    expect(check.blockedTiles).toHaveLength(11);
  });

  it("refuses a crab pot on a tile that has a crab pot on the day of the click (🚫)", () => {
    const old = thing("crab_pot", { x: 3, y: 0 }, 0);
    const check = dragCrabPots({ x1: 2, x2: 4, y1: 0, y2: 0 }, planOf(old));

    expect(
      check.installableEquipment.map(({ x }) => x).toSorted((a, b) => a - b),
    ).toEqual([2, 4]);
    expect(check.blockedTiles).toEqual([{ x: 3, y: 0 }]);
  });

  it("goes in a table, as the held-only objects do, because the land under a table never takes it", () => {
    const table = thing("oak_table", { x: 10, y: 20 }, 0);
    const pot = thing("crab_pot", { x: 10, y: 20 }, 5, { slot: "held" });
    const check = dragCrabPots(
      { x1: 11, x2: 11, y1: 21, y2: 21 },
      planOf(table),
      testFarmMap,
    );

    expect(canHold(table, pot)).toBe(true);
    expect(check.installableEquipment).toEqual([pot]);
  });
});

describe("the crab pot tiles of the exported farms", () => {
  const farms = Object.entries(exportedFarms).map(([path, data]) => {
    const id = /([^/]+)\.json$/u.exec(path)?.[1] ?? path;

    return [id, parseFarmMap(id, data)] as const;
  });

  it.each(farms)(
    "%s takes a crab pot only on water with water on both sides, across or down, with no water off the map",
    (_, map) => {
      const { crabPot: crabPotFlag, water } = map.ruleFlags;
      const isWater = (x: number, y: number) =>
        x >= 0 &&
        y >= 0 &&
        x < map.width &&
        y < map.height &&
        (map.flags[y * map.width + x] & water) !== 0;
      const potTiles = Array.from(map.flags.keys()).filter(
        (cell) => (map.flags[cell] & crabPotFlag) !== 0,
      );
      const offRule = potTiles.filter((cell) => {
        const x = cell % map.width;
        const y = Math.floor(cell / map.width);

        return !(
          isWater(x, y) &&
          ((isWater(x - 1, y) && isWater(x + 1, y)) ||
            (isWater(x, y - 1) && isWater(x, y + 1)))
        );
      });

      expect(potTiles.length).toBeGreaterThan(100);
      expect(offRule).toEqual([]);
    },
  );

  it.each(farms)(
    "%s allows a crab pot on exactly its crab pot tiles",
    (_, map) => {
      const mismatches = Array.from(map.flags.keys()).filter((cell) => {
        const x = cell % map.width;
        const y = Math.floor(cell / map.width);
        const hasFlag = (map.flags[cell] & map.ruleFlags.crabPot) !== 0;

        return canInstallAt(map, crabPot, x, y) !== hasFlag;
      });

      expect(mismatches).toEqual([]);
    },
  );
});
