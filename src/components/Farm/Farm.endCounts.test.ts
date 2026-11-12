import { testFarmMap } from "../../__mocks__/testFarmMap";
import { planOf, thing } from "../../__mocks__/testHolders";
import { getTooltipText } from "../../helpers/tooltip";
import { getPlanNotice } from "./Farm.notice";
import type { IRegion } from "./Farm.region";

// 3 Wood Signs in a row from 10, 20, which go on day 10 (Sp 11).
const row = 20;
const signs = [10, 11, 12].map((x) =>
  thing("sign", { x, y: row }, 0, { dateDestroyed: 10 }),
);
const signRow: IRegion = { x1: 12, x2: 10, y1: row, y2: row };
const onFirstSign: IRegion = { x1: 10, x2: 10, y1: row, y2: row };

function noticeLines(region: IRegion, id: string) {
  return getPlanNotice({
    currentItems: planOf(...signs),
    date: 5,
    farmMap: testFarmMap,
    highlightedRegion: region,
    selectedItem: { id, type: "equipment" },
  })?.lines.map((line) => getTooltipText([line]));
}

describe("the ⏳ notice of the things that go in holders", () => {
  it("counts the held things of a drag by the name of the thing, not in tiles", () => {
    expect(noticeLines(signRow, "wine")).toEqual([
      "⏳ 3 of 3 items end early",
      "📦 Its sign goes · Sp 11 · 3 Wine",
    ]);
  });

  it("counts a big piece in the signs of a drag by its name", () => {
    expect(noticeLines(signRow, "oak_table")).toEqual([
      "⏳ 3 of 3 pieces of furniture end early",
      "📦 Its sign goes · Sp 11 · 3 Oak Table",
    ]);
  });

  it("gives the end and its cause for a click, with no count", () => {
    expect(noticeLines(onFirstSign, "wine")).toEqual([
      "📦 Ends on Sp 11",
      "📦 Its sign goes",
    ]);
  });
});
