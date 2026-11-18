import { parseFarmMap } from "../../helpers/farmMap";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { getEraseMarks, previewErase } from "../../helpers/renderErase";
import { getShownDays } from "../../helpers/shownDays";
import { getTooltipText } from "../../helpers/tooltip";
import { getTreeSchedule } from "../../helpers/treeGrowth";
import {
  buildings,
  crops,
  equipment,
  houseColorPaints,
  houseUpgrades,
  setBuildings,
  setCrops,
  setEquipment,
  setHouseColorPaints,
  setHouseUpgrades,
} from "../../state/farm";
import { newFarmDataFrom } from "../../state/plan";
import { pickAxe } from "./Farm.drag";
import { applyItem } from "./Farm.edit";
import { getPlanNotice } from "./Farm.notice";
import type { IRegion } from "./Farm.region";

const [standardFile] = Object.values(
  import.meta.glob<unknown>("../../../public/data/game/farms/standard.json", {
    eager: true,
    import: "default",
  }),
);
const farmMap = parseFarmMap("standard", standardFile);

// Day 1 and Day 2 of Spring in the day slider.
const day1 = 0;
const day2 = 1;

// The steps of the farmhouse are at x 63-65 and y 16. Row 17 stays empty, and
// each row of trees is the oak A under the left step, the maple B under the
// middle step and the oak C under the right step. The rows 18 and 20 are 2
// tiles apart, so each row grows by itself, and no tree of the map is near.
const rows = [18, 20];
const [xA, xB, xC] = [63, 64, 65];

const oak: ISelectedItem = { id: "oak_tree", type: "tree" };
const maple: ISelectedItem = { id: "maple_tree", type: "tree" };
const tapper: ISelectedItem = {
  id: "tapper",
  skin: "tapper",
  type: "equipment",
};

const cursorOn = (x: number, y: number): IRegion => ({
  x1: x,
  x2: x,
  y1: y,
  y2: y,
});

// A drag keeps the press tile in x2, y2 and the cursor tile in x1, y1.
const dragFromAToA: IRegion = { x1: xA, x2: xA, y1: rows[1], y2: rows[0] };

function currentItems(): ICurrentItems {
  return {
    currentBuildings: buildings(),
    currentCrops: crops(),
    currentEquipment: equipment(),
    currentHouseColorPaints: houseColorPaints(),
    currentHouseUpgrades: houseUpgrades(),
  };
}

function clickOn(item: ISelectedItem, x: number, y: number, date: number) {
  applyItem(item, cursorOn(x, y), { date, farmMap, pickRandom: () => 0 });
}

function noticeLines(highlightedRegion: IRegion, date = day1) {
  return getPlanNotice({
    currentItems: currentItems(),
    date,
    farmMap,
    highlightedRegion,
    selectedItem: pickAxe,
  })?.lines.map((line) => getTooltipText([line]));
}

function eraseMarks(highlightedRegion: IRegion, date = day1) {
  const preview = previewErase(
    currentItems(),
    farmMap,
    date,
    highlightedRegion,
    pickAxe,
  );

  return (preview === undefined ? [] : getEraseMarks(preview)).map(
    ({ colour, tile }) => `${colour} ${tile.x},${tile.y}`,
  );
}

const treeAt = (x: number, y: number) => {
  const [plantedTree] = crops()[y]?.[x] ?? [];

  return plantedTree?.type === "tree" ? plantedTree : undefined;
};

const plan = () => ({ ...currentItems(), currentCrops: crops(), farmMap });

// The clicks of the manual check, in their order: a tree grows or stays
// small by the trees that went down before it on its day.
beforeEach(() => {
  const start = newFarmDataFrom("standard", farmMap);

  setBuildings(start.buildings);
  setCrops(start.crops);
  setEquipment(start.equipment);
  setHouseColorPaints([]);
  setHouseUpgrades([]);

  rows.forEach((y) => {
    clickOn(oak, xA, y, day1);
  });
  rows.forEach((y) => {
    clickOn(maple, xB, y, day1);
  });
  rows.forEach((y) => {
    clickOn(oak, xC, y, day1);
  });
  rows.forEach((y) => {
    clickOn(tapper, xC, y, day2);
  });
});

describe("the manual check of the tappers on a new Standard Farm plan", () => {
  it("has a full-grown oak A, a small maple B and a full-grown oak C in each row on Day 1, and a tapper on each C from Day 2", () => {
    rows.forEach((y) => {
      const grownDays = [xA, xB, xC].map((x) => {
        const plantedTree = treeAt(x, y);

        return plantedTree === undefined
          ? "none"
          : getTreeSchedule(plan(), plantedTree).matureDate;
      });
      const [placedTapper] = equipment()[y]?.[xC] ?? [];

      expect(grownDays).toEqual([day1, undefined, day1]);
      expect(placedTapper).toMatchObject({
        dateInstalled: day2,
        slot: "tapper",
      });
      expect(
        placedTapper === undefined
          ? undefined
          : getShownDays(plan(), placedTapper),
      ).toEqual({ firstDay: day2 });
    });
  });

  it("check 1: warns on hover over A that the tapper on C is removed, with A red and C amber", () => {
    const onA = cursorOn(xA, rows[0]);

    expect(noticeLines(onA)).toEqual([
      "🗑️ A Tapper is removed",
      "🌳 Its tree stays small",
    ]);
    expect(eraseMarks(onA)).toEqual(["red 63,18", "amber 65,18"]);
  });

  it('check 2: counts the 2 tappers as "tappers" in a right-drag from A down to the A of the next row', () => {
    expect(noticeLines(dragFromAToA)).toEqual([
      "🗑️ 2 tappers are removed",
      "🌳 Their trees stay small · 2 Tapper",
    ]);
    expect(eraseMarks(dragFromAToA)).toEqual([
      "grey 63,19",
      "red 63,18",
      "red 63,20",
      "amber 65,18",
      "amber 65,20",
    ]);
  });

  it("check 3: warns on hover over C on Day 1 that its tapper is removed because its tree goes, with an amber tile on C", () => {
    const onC = cursorOn(xC, rows[0]);
    const preview = previewErase(currentItems(), farmMap, day1, onC, pickAxe);

    expect(noticeLines(onC)).toEqual([
      "🗑️ A Tapper is removed",
      "🌳 Its tree goes",
    ]);
    expect(eraseMarks(onC)).toEqual(["amber 65,18"]);
    expect(preview?.goneItems).toEqual([treeAt(xC, rows[0])]);
  });

  it("check 3: takes C and its tapper out of the plan with a click on Day 1, and keeps the other row", () => {
    clickOn(pickAxe, xC, rows[0], day1);

    expect(crops()[rows[0]][xC]).toEqual([]);
    expect(equipment()[rows[0]][xC]).toEqual([]);
    expect(equipment()[rows[1]][xC]).toHaveLength(1);
  });

  it("check 3: takes the tapper and not C on Day 2, with a red tile and no notice", () => {
    const onC = cursorOn(xC, rows[0]);

    expect(noticeLines(onC, day2)).toBeUndefined();
    expect(eraseMarks(onC, day2)).toEqual(["red 65,18"]);
  });
});
