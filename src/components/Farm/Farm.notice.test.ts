import { testFarmMap } from "../../__mocks__/testFarmMap";
import { byTile, thing } from "../../__mocks__/testHolders";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { getPlanNotice } from "./Farm.notice";

const tile = { x: 10, y: 20 };
const cursorOn = ({ x, y }: IFarmTile) => ({ x1: x, x2: x, y1: y, y2: y });

const textSign = (more: Partial<IInstalledEquipment> = {}) => ({
  dateInstalled: 0,
  equipmentId: "sign",
  skin: "text_sign",
  type: "equipment" as const,
  ...tile,
  ...more,
});

function planOf(...equipment: IInstalledEquipment[]): ICurrentItems {
  return {
    currentBuildings: [],
    currentCrops: {},
    currentEquipment: { [tile.y]: { [tile.x]: equipment } },
  };
}

function noticeOn(
  currentItems: ICurrentItems,
  date: number,
  selectedItem?: ISelectedItem,
) {
  return getPlanNotice({
    currentItems,
    date,
    farmMap: testFarmMap,
    highlightedRegion: cursorOn(tile),
    selectedItem,
  });
}

describe("the notice of a Text Sign under the cursor", () => {
  it("shows the text of the sign, with nothing in hand", () => {
    expect(noticeOn(planOf(textSign({ text: "Melons" })), 5)).toEqual({
      lines: [{ icon: "🪧", text: "Melons" }],
      tile,
    });
  });

  it("shows the text before the lines of the thing in hand", () => {
    const notice = noticeOn(planOf(textSign({ text: "Melons" })), 5, {
      id: "keg",
      type: "equipment",
    });

    expect(notice?.lines[0]).toEqual({ icon: "🪧", text: "Melons" });
  });

  it("shows no notice for a sign with no text, or on a day that the sign does not show", () => {
    expect(noticeOn(planOf(textSign()), 5)).toBeUndefined();
    expect(
      noticeOn(planOf(textSign({ dateDestroyed: 4, text: "Melons" })), 5),
    ).toBeUndefined();
  });
});

const treeOn = (
  treeId: string,
  datePlanted: number,
  more: Partial<IPlantedTree> = {},
): IPlantedTree => ({ datePlanted, treeId, type: "tree", ...tile, ...more });

const tapperOn = (date: number) =>
  thing("tapper", tile, date, { slot: "tapper" });

describe("the ⏳ notice of a tapper in hand", () => {
  // The maple keeps the oak small until the maple goes on day 15, so the
  // tapper of day 12 ends on its start day.
  it("puts the tapper on the grown tree where a tapper ended on the small tree, and ends it at the later tapper", () => {
    const currentItems: ICurrentItems = {
      currentBuildings: [],
      currentCrops: byTile([
        treeOn("maple_tree", 5, { dateDestroyed: 15, x: tile.x + 1 }),
        treeOn("oak_tree", 10),
      ]),
      currentEquipment: byTile([tapperOn(12), tapperOn(25)]),
    };
    const notice = noticeOn(currentItems, 20, {
      id: "tapper",
      type: "equipment",
    });

    expect(notice?.lines.map(({ text }) => text)).toEqual([
      "Ends on Sp 26",
      "A Tapper is here",
    ]);
  });
});
