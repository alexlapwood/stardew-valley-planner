import { testFarmMap } from "../../__mocks__/testFarmMap";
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
